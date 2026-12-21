/**
 * test-h4-trend.ts — Bộ kiểm thử đầy đủ cho cả 3 cấu hình Trend Donchian:
 *   - H4 T90/180 (`h4`)
 *   - A2 — H1 7d/14d (`h1`)
 *   - C7 — Đa khung H1 7d/14d → M15 Brk 6h (`c7`)
 *
 * Kiểm chứng 4 nhóm:
 *   1. Engine core unit tests (ATR14, mid-ratchet, Chandelier, time-stop, C7 compass causal boundary)
 *   2. Live ↔ Backtest PARITY 100% trên 5 chuỗi dữ liệu thật Binance (BTC 4h, BTC 1h, XAU 1h, BTC C7 M15, XAU C7 M15)
 *   3. C7 Strict Zero-Lookahead Cutoff Invariance Test (cắt dữ liệu tại 5 mốc trung gian)
 *   4. An toàn thực chiến & UX cho cả H4, A2, C7 (PNG render, sửa SL, hết hạn 30p/1h/4h, đóng khẩn cấp, khoá vị thế lạ, SL-first swap)
 */

import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import type { Candle } from "./types";
import { FakeVenue } from "./fxdream-fake-venue";
import { goldClosedNy } from "./market-hours";
import {
  aggregateM15ToH1,
  barMsOf,
  C7_MTF_CONFIG,
  closeChannel,
  computeAtrH4,
  computeHtfCompass,
  evaluateC7Entry,
  evaluateC7PositionBar,
  evaluateH4Entry,
  evaluateH4PositionBar,
  H1_BAR_MS,
  H1_TREND_CONFIG,
  H4_BAR_MS,
  H4_TREND_CONFIG,
  H4TrendConfig,
  lookupCompassAt,
  M15_BAR_MS,
  minBarsRequired,
  runH4Trend,
  runMtfC7,
} from "./h4-trend";
import { buildH4ChartSvg, renderPng } from "./h4-trend-image";
import { H4TrendLive } from "./h4-trend-live";
import { isNightVn, pickLeverage } from "./fxdream-live";

const SILENT_TG = { botToken: "", chatId: "", enabled: false };

function mkBar(
  idx: number,
  o: number,
  h: number,
  l: number,
  c: number,
  stepMs = H4_BAR_MS,
  baseMs = Date.UTC(2026, 0, 1),
): Candle {
  return { openTime: baseMs + idx * stepMs, open: o, high: h, low: l, close: c, volume: 100, quoteVolume: 100 * c, takerBuyVolume: 50 };
}

function mkFlatBars(count: number, price = 100, spread = 2, stepMs = H4_BAR_MS): Candle[] {
  const out: Candle[] = [];
  for (let i = 0; i < count; i++) {
    out.push(mkBar(i, price, price + spread / 2, price - spread / 2, price, stepMs));
  }
  return out;
}

function tmpDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "trend-test-"));
}

function configureHighPrecisionVenue(venue: FakeVenue, sym: string): void {
  venue.roundQty = (_s, q) => Math.round(q * 1e6) / 1e6;
  venue.roundPrice = (_s, p) => p;
  venue.getFilters = () => ({
    symbol: sym, stepSize: 1e-6, qtyPrecision: 6, tickSize: 1e-6, pricePrecision: 6, minQty: 1e-6, minNotional: 1,
  });
  venue.getEquity = async () => ({ walletBalance: 100_000, available: 100_000 });
}

async function testEngineCore() {
  // 1. ATR14 & closeChannel
  const flat = mkFlatBars(200, 100, 2);
  const atr = computeAtrH4(flat, 14);
  assert(Math.abs(atr[14] - 2.0) < 1e-9, `ATR14 flat bar phải = 2, nhận ${atr[14]}`);
  assert(Math.abs(atr[199] - 2.0) < 1e-9);
  const ch = closeChannel(flat, 199, 90)!;
  assert.strictEqual(ch.high, 100);
  assert.strictEqual(ch.low, 100);
  assert.strictEqual(ch.mid, 100);

  // 2. H4 LONG breakout (90 bars) + mid-channel ratchet exit (120 bars)
  const bars = mkFlatBars(190, 100, 2);
  bars.push(mkBar(190, 100, 106, 100, 105));
  const sig = evaluateH4Entry(bars, 190, H4_TREND_CONFIG);
  assert(sig && sig.dir === "long", "Phải báo LONG khi đóng vượt đỉnh 90 nến");
  assert.strictEqual(sig.breakLevel, 100);
  assert(sig.stop < sig.entry && sig.stop > 95);

  bars.push(mkBar(191, 105, 121, 105, 120));
  bars.push(mkBar(192, 120, 120, 107, 108));
  const btLong = runH4Trend("TEST", bars, H4_TREND_CONFIG);
  assert.strictEqual(btLong.trades.length, 1);
  assert.strictEqual(btLong.trades[0].dir, "long");
  assert.strictEqual(btLong.trades[0].exitReason, "mid-exit");
  assert(btLong.trades[0].grossR > 0);

  // 3. SHORT breakdown (180 bars) + Chandelier tighten
  const sbars = mkFlatBars(190, 100, 2);
  sbars.push(mkBar(190, 100, 100, 94, 95));
  const ssig = evaluateH4Entry(sbars, 190, H4_TREND_CONFIG);
  assert(ssig && ssig.dir === "short");
  sbars.push(mkBar(191, 95, 95, 80, 82));
  const upd = evaluateH4PositionBar(sbars, 191, {
    dir: "short", entryBarTime: ssig.openTime, stopNow: ssig.stop, peak: 94, ratchetMid: ssig.midLevel, barsHeld: 0,
  }, H4_TREND_CONFIG);
  assert.strictEqual(upd.slUpdated, true);
  assert(upd.stopNow < ssig.stop && upd.stopNow > 82);

  // 4. Time-stop 360 bars
  const tbars = mkFlatBars(190, 100, 2);
  tbars.push(mkBar(190, 100, 106, 100, 105));
  for (let i = 191; i <= 560; i++) tbars.push(mkBar(i, 105, 106, 104, 105));
  const btTime = runH4Trend("TEST", tbars, H4_TREND_CONFIG);
  assert.strictEqual(btTime.trades.length, 1);
  assert.strictEqual(btTime.trades[0].exitReason, "time-stop");
  assert.strictEqual(btTime.trades[0].holdBars, 360);

  // 5. A2 (H1 7d/14d) breakout + C7 compass causal boundary
  const h1Flat = mkFlatBars(340, 100, 2, H1_BAR_MS);
  h1Flat.push(mkBar(340, 100, 107, 100, 106, H1_BAR_MS)); // breaks 168-bar H1 high at bar 340
  const sigA2 = evaluateH4Entry(h1Flat, 340, H1_TREND_CONFIG);
  assert(sigA2 && sigA2.dir === "long", "A2 (H1) phải báo LONG khi vượt đỉnh 168 nến H1");

  const compass = computeHtfCompass(h1Flat, C7_MTF_CONFIG.htf);
  assert.strictEqual(compass[339].bias, 0, "Trước nến 340 la bàn H1 phải = 0");
  assert.strictEqual(compass[340].bias, 1, "Sau khi nến H1 340 đóng la bàn phải = +1");
  // Ranh giới causal: M15 đóng lúc openTime(340) + 45m (< closeTime 340) CHỈ được thấy nến H1 339 (bias=0)!
  const beforeClose = lookupCompassAt(compass, h1Flat[340].openTime + 45 * 60_000)!;
  assert.strictEqual(beforeClose.bias, 0, "Không được lookahead nến H1 chưa đóng!");
  // M15 đóng đúng lúc H1 340 đóng (openTime(340) + 60m) mới được thấy bias=+1!
  const atClose = lookupCompassAt(compass, h1Flat[340].openTime + H1_BAR_MS)!;
  assert.strictEqual(atClose.bias, 1, "Khi nến H1 đóng xong phải thấy ngay bias=+1");

  // 6. C7 entry + htf-exit
  const m15Bars = mkFlatBars(30, 106, 0.5, M15_BAR_MS);
  m15Bars.push(mkBar(30, 106, 108, 106, 107.5, M15_BAR_MS)); // breaks 24-bar M15 high 106
  const c7Sig = evaluateC7Entry(m15Bars, 30, atClose, C7_MTF_CONFIG);
  assert(c7Sig && c7Sig.dir === "long", "C7 phải báo LONG khi H1=+1 và M15 phá đỉnh 24 nến");
  const c7Hold = evaluateC7PositionBar(atClose, {
    dir: "long", entryBarTime: c7Sig.openTime, stopNow: c7Sig.stop, peak: 108, ratchetMid: c7Sig.midLevel, barsHeld: 0,
  }, C7_MTF_CONFIG);
  assert.strictEqual(c7Hold.closeSignal, null);
  const c7Exit = evaluateC7PositionBar({ ...atClose, bias: 0 }, {
    dir: "long", entryBarTime: c7Sig.openTime, stopNow: c7Sig.stop, peak: 108, ratchetMid: c7Sig.midLevel, barsHeld: 1,
  }, C7_MTF_CONFIG);
  assert.strictEqual(c7Exit.closeSignal, "htf-exit", "C7 phải thoát ngay khi la bàn H1 về 0/đổi chiều");

  console.log("  [OK] Engine core (H4, A2 H1, C7 causal compass & htf-exit)");
}

async function verifySingleTfParity(opts: {
  name: string;
  symbol: string;
  preset: "h4" | "h1";
  cfg: H4TrendConfig;
  slice: Candle[];
  minTrades: number;
  marketClosed?: (ms: number) => boolean;
}): Promise<void> {
  const { name, symbol, preset, cfg, slice, minTrades, marketClosed } = opts;
  const cleanSlice = marketClosed ? slice.filter((c) => !marketClosed(c.openTime)) : slice;
  const bt = runH4Trend(symbol.toUpperCase(), cleanSlice, cfg);
  assert(bt.trades.length >= minTrades, `${name}: cần >=${minTrades} lệnh để kiểm parity, chỉ có ${bt.trades.length}`);

  const dir = tmpDir();
  const venue = new FakeVenue();
  const startIdx = minBarsRequired(cfg) - 1;
  const barMs = barMsOf(cfg.tf);
  venue.cur = cleanSlice[startIdx - 1];
  configureHighPrecisionVenue(venue, symbol.toUpperCase());

  let cursor = startIdx;
  let nowMs = cleanSlice[startIdx - 1].openTime + barMs;
  const stateName = `parity-${preset}-${symbol}`;
  const live = new H4TrendLive({
    symbol,
    preset,
    cfg,
    stateName,
    venue,
    telegram: SILENT_TG,
    riskUsd: 100,
    dataDir: dir,
    isTradingReady: () => true,
    marketClosed,
    fetchCandles: async () => cleanSlice.slice(0, cursor + 1),
    now: () => nowMs,
  });

  await live.start();

  const liveClosed: { dir: string; entryTime: number; exitTime: number; reason: string }[] = [];
  for (let i = startIdx; i < cleanSlice.length; i++) {
    cursor = i;
    nowMs = cleanSlice[i].openTime + barMs;
    venue.step(cleanSlice[i]);
    const prevPos = live.getState().position ? { ...live.getState().position! } : null;
    await live.tick();

    if (prevPos && !live.getState().position) {
      const jLines = fs.readFileSync(path.join(dir, `${stateName}-journal.jsonl`), "utf8").trim().split("\n");
      const lastEv = JSON.parse(jLines[jLines.length - 1]);
      liveClosed.push({
        dir: prevPos.dir,
        entryTime: prevPos.entryBarTime,
        exitTime: cleanSlice[i].openTime,
        reason: lastEv.reason === "chandelier-profit-sl" ? "stop" : lastEv.reason,
      });
    }

    const prop = live.getState().proposal;
    if (prop && prop.status === "pending" && i < cleanSlice.length - 1) {
      const res = await live.decide(prop.id, true);
      assert(res.startsWith("Đã vào"), `${name}: duyệt lệnh thất bại ở nến ${i}: ${res}`);
    }
  }

  assert.strictEqual(liveClosed.length, bt.trades.length, `${name}: lệch số lệnh live (${liveClosed.length}) vs backtest (${bt.trades.length})`);
  for (let k = 0; k < bt.trades.length; k++) {
    const a = liveClosed[k], b = bt.trades[k];
    assert.strictEqual(a.dir, b.dir, `${name} lệnh #${k}: lệch hướng`);
    assert.strictEqual(a.entryTime, b.entryTime, `${name} lệnh #${k}: lệch thời điểm vào`);
    assert.strictEqual(a.exitTime, b.exitTime, `${name} lệnh #${k}: lệch thời điểm ra`);
    assert.strictEqual(a.reason, b.exitReason, `${name} lệnh #${k}: lệch lý do ra (${a.reason} vs ${b.exitReason})`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`  [OK] Parity 100% ${name}: ${bt.trades.length}/${bt.trades.length} lệnh khớp từng nến!`);
}

async function verifyC7Parity(opts: {
  name: string;
  symbol: string;
  m15Slice: Candle[];
  h1All: Candle[];
  minTrades: number;
  marketClosed?: (ms: number) => boolean;
}): Promise<void> {
  const { name, symbol, m15Slice, h1All, minTrades, marketClosed } = opts;
  const cleanM15 = marketClosed ? m15Slice.filter((c) => !marketClosed(c.openTime)) : m15Slice;
  const cleanH1 = marketClosed ? h1All.filter((c) => !marketClosed(c.openTime)) : h1All;

  const bt = runMtfC7(symbol.toUpperCase(), cleanM15, cleanH1, C7_MTF_CONFIG);
  assert(bt.trades.length >= minTrades, `${name}: cần >=${minTrades} lệnh để kiểm parity, chỉ có ${bt.trades.length}`);

  const dir = tmpDir();
  const venue = new FakeVenue();
  const startIdx = C7_MTF_CONFIG.m15BreakBars;
  venue.cur = cleanM15[startIdx - 1];
  configureHighPrecisionVenue(venue, symbol.toUpperCase());

  let m15Cursor = startIdx;
  let nowMs = cleanM15[startIdx - 1].openTime + M15_BAR_MS;
  // Con trỏ causal cho H1: chỉ trả về các nến H1 ĐÃ ĐÓNG (openTime + 1h <= nowMs), giống hệt API Binance thật!
  let h1End = 0;
  const advanceH1 = (t: number) => {
    while (h1End < cleanH1.length && cleanH1[h1End].openTime + H1_BAR_MS <= t) h1End++;
  };
  advanceH1(nowMs);

  const stateName = `parity-c7-${symbol}`;
  const live = new H4TrendLive({
    symbol,
    preset: "c7",
    c7Cfg: C7_MTF_CONFIG,
    stateName,
    venue,
    telegram: SILENT_TG,
    riskUsd: 100,
    dataDir: dir,
    isTradingReady: () => true,
    marketClosed,
    fetchCandles: async () => cleanM15.slice(0, m15Cursor + 1),
    fetchHtfCandles: async () => cleanH1.slice(0, h1End),
    now: () => nowMs,
  });

  await live.start();

  const liveClosed: { dir: string; entryTime: number; exitTime: number; reason: string }[] = [];
  for (let i = startIdx; i < cleanM15.length; i++) {
    m15Cursor = i;
    nowMs = cleanM15[i].openTime + M15_BAR_MS;
    advanceH1(nowMs);
    venue.step(cleanM15[i]);
    const prevPos = live.getState().position ? { ...live.getState().position! } : null;
    await live.tick();

    if (prevPos && !live.getState().position) {
      const jLines = fs.readFileSync(path.join(dir, `${stateName}-journal.jsonl`), "utf8").trim().split("\n");
      const lastEv = JSON.parse(jLines[jLines.length - 1]);
      liveClosed.push({
        dir: prevPos.dir,
        entryTime: prevPos.entryBarTime,
        exitTime: cleanM15[i].openTime,
        reason: lastEv.reason,
      });
    }

    const prop = live.getState().proposal;
    if (prop && prop.status === "pending" && i < cleanM15.length - 1) {
      const res = await live.decide(prop.id, true);
      assert(res.startsWith("Đã vào"), `${name}: duyệt lệnh thất bại ở nến ${i}: ${res}`);
    }
  }

  assert.strictEqual(liveClosed.length, bt.trades.length, `${name}: lệch số lệnh live (${liveClosed.length}) vs backtest (${bt.trades.length})`);
  for (let k = 0; k < bt.trades.length; k++) {
    const a = liveClosed[k], b = bt.trades[k];
    assert.strictEqual(a.dir, b.dir, `${name} lệnh #${k}: lệch hướng`);
    assert.strictEqual(a.entryTime, b.entryTime, `${name} lệnh #${k}: lệch thời điểm vào`);
    assert.strictEqual(a.exitTime, b.exitTime, `${name} lệnh #${k}: lệch thời điểm ra`);
    assert.strictEqual(a.reason, b.exitReason, `${name} lệnh #${k}: lệch lý do ra (${a.reason} vs ${b.exitReason})`);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`  [OK] Parity 100% ${name}: ${bt.trades.length}/${bt.trades.length} lệnh khớp từng nến (causal H1 + M15)!`);
}

async function testAllRealDataParities() {
  const cacheDir = path.join(process.cwd(), ".cache", "klines", "futures");
  const load = (f: string): Candle[] => {
    const p = path.join(cacheDir, f);
    assert(fs.existsSync(p), `Thiếu dữ liệu cache ${p}`);
    return (JSON.parse(fs.readFileSync(p, "utf8")) as Candle[]).sort((a, b) => a.openTime - b.openTime);
  };

  // 1. H4 T90/180 trên BTCUSDT 4h thật
  await verifySingleTfParity({
    name: "H4 T90/180 BTCUSDT",
    symbol: "btcusdt",
    preset: "h4",
    cfg: H4_TREND_CONFIG,
    slice: load("btcusdt_4h.json").slice(-900),
    minTrades: 6,
  });

  // 2. A2 (H1 7d/14d) trên BTCUSDT 1h thật
  await verifySingleTfParity({
    name: "A2 (H1 7d/14d) BTCUSDT",
    symbol: "btcusdt",
    preset: "h1",
    cfg: H1_TREND_CONFIG,
    slice: load("btcusdt_1h.json").slice(-1500),
    minTrades: 5,
  });

  // 3. A2 (H1 7d/14d) trên XAUUSDT 1h thật (gộp từ M15, CÓ bỏ nến cuối tuần Vàng!)
  const xauM15All = load("xauusdt_15m.json");
  const xauH1All = aggregateM15ToH1(xauM15All.filter((c) => !goldClosedNy(c.openTime)));
  await verifySingleTfParity({
    name: "A2 (H1 7d/14d) XAUUSDT (goldClosedNy)",
    symbol: "xauusdt",
    preset: "h1",
    cfg: H1_TREND_CONFIG,
    slice: xauH1All.slice(-1500),
    minTrades: 4,
    marketClosed: goldClosedNy,
  });

  // 4. C7 (H1→M15) trên BTCUSDT thật (dùng 2 luồng Binance ĐỘC LẬP 1h + 15m trong vùng giao nhau)
  const btcH1All = load("btcusdt_1h.json");
  const btcH1MaxMs = btcH1All[btcH1All.length - 1].openTime;
  const btcM15 = load("btcusdt_15m.json").filter((c) => c.openTime <= btcH1MaxMs).slice(-4000);
  const btcH1Start = btcM15[0].openTime - 600 * H1_BAR_MS;
  const btcH1Window = btcH1All.filter((c) => c.openTime >= btcH1Start && c.openTime <= btcM15[btcM15.length - 1].openTime);
  await verifyC7Parity({
    name: "C7 (H1->M15) BTCUSDT",
    symbol: "btcusdt",
    m15Slice: btcM15,
    h1All: btcH1Window,
    minTrades: 5,
  });

  // 5. C7 (H1→M15) trên XAUUSDT thật (4.000 nến M15 cuối + H1 tiền sử, CÓ bỏ cuối tuần Vàng!)
  const xauM15Clean = xauM15All.filter((c) => !goldClosedNy(c.openTime));
  const xauM15Slice = xauM15Clean.slice(-4000);
  const xauH1Start = xauM15Slice[0].openTime - 800 * H1_BAR_MS;
  const xauH1Window = xauH1All.filter((c) => c.openTime >= xauH1Start && c.openTime <= xauM15Slice[xauM15Slice.length - 1].openTime);
  await verifyC7Parity({
    name: "C7 (H1->M15) XAUUSDT (goldClosedNy)",
    symbol: "xauusdt",
    m15Slice: xauM15Slice,
    h1All: xauH1Window,
    minTrades: 4,
    marketClosed: goldClosedNy,
  });
}

async function testC7ZeroLookaheadCutoff() {
  const cacheDir = path.join(process.cwd(), ".cache", "klines", "futures");
  const h1All = (JSON.parse(fs.readFileSync(path.join(cacheDir, "btcusdt_1h.json"), "utf8")) as Candle[])
    .sort((a, b) => a.openTime - b.openTime);
  const h1MaxMs = h1All[h1All.length - 1].openTime;
  const m15 = (JSON.parse(fs.readFileSync(path.join(cacheDir, "btcusdt_15m.json"), "utf8")) as Candle[])
    .sort((a, b) => a.openTime - b.openTime)
    .filter((c) => c.openTime <= h1MaxMs)
    .slice(-5000);
  const h1Start = m15[0].openTime - 600 * H1_BAR_MS;
  const h1Full = h1All.filter((c) => c.openTime >= h1Start && c.openTime <= m15[m15.length - 1].openTime);

  const full = runMtfC7("BTCUSDT", m15, h1Full, C7_MTF_CONFIG);
  assert(full.trades.length >= 6, `Cần >=6 lệnh BTC C7 cho cutoff test, nhận ${full.trades.length}`);

  for (const cutoff of [1500, 2200, 3000, 3800, 4400]) {
    const m15Cut = m15.slice(0, cutoff);
    const cutEndMs = m15Cut[m15Cut.length - 1].openTime + M15_BAR_MS;
    const h1Cut = h1Full.filter((c) => c.openTime + H1_BAR_MS <= cutEndMs);
    const partial = runMtfC7("BTCUSDT", m15Cut, h1Cut, C7_MTF_CONFIG);
    const expected = full.trades.filter((t) => t.exitIndex < cutoff);
    assert.strictEqual(
      partial.trades.length, expected.length,
      `Lookahead ở cutoff=${cutoff}: partial=${partial.trades.length} vs expected=${expected.length}`,
    );
    for (let k = 0; k < expected.length; k++) {
      assert.strictEqual(partial.trades[k].entryTime, expected[k].entryTime);
      assert.strictEqual(partial.trades[k].exitTime, expected[k].exitTime);
      assert.strictEqual(partial.trades[k].exitReason, expected[k].exitReason);
      assert.strictEqual(partial.trades[k].dir, expected[k].dir);
      assert(Math.abs(partial.trades[k].netR - expected[k].netR) < 1e-9);
    }
  }
  console.log(`  [OK] C7 Strict Zero-Lookahead Cutoff Invariance (5 mốc cắt khớp 100%, ${full.trades.length} lệnh)`);
}

async function testSafetyAndUx() {
  const bars = mkFlatBars(190, 100, 2);
  bars.push(mkBar(190, 100, 106, 100, 105));

  // 1. Render ảnh PNG thật cho cả 3 preset (H4, A2 H1, C7 M15)
  const checkPng = (svg: string, tag: string) => {
    const png = renderPng(svg);
    assert(png && png.length > 5_000 && png[0] === 0x89 && png[1] === 0x50, `${tag}: phải render ra file PNG hợp lệ`);
  };
  const sig = evaluateH4Entry(bars, 190, H4_TREND_CONFIG)!;
  checkPng(buildH4ChartSvg({
    allCandles: bars, dir: sig.dir, title: "LONG BTC/USDT · H4", subtitle: "Test H4",
    entry: sig.entry, stop: sig.stop, breakLevel: sig.breakLevel, midLevel: sig.midLevel,
    longChannelBars: 90, shortChannelBars: 180, midChannelBars: 120, midLabel: "MID 20d", volLabel: "Volume H4",
    signalTime: sig.openTime, footer: ["Footer 1", "Footer 2"],
  }), "H4");

  const h1Bars = mkFlatBars(340, 100, 2, H1_BAR_MS);
  h1Bars.push(mkBar(340, 100, 107, 100, 106, H1_BAR_MS));
  const sigA2 = evaluateH4Entry(h1Bars, 340, H1_TREND_CONFIG)!;
  checkPng(buildH4ChartSvg({
    allCandles: h1Bars, viewBars: 140, dir: sigA2.dir, title: "LONG BTC/USDT · A2 H1", subtitle: "Test A2",
    entry: sigA2.entry, stop: sigA2.stop, breakLevel: sigA2.breakLevel, midLevel: sigA2.midLevel,
    longChannelBars: 168, shortChannelBars: 336, midChannelBars: 224, midLabel: "MID 9.3d", volLabel: "Volume H1",
    showHourOnAxis: true, signalTime: sigA2.openTime, footer: ["Footer A2"],
  }), "A2");

  const m15Bars = mkFlatBars(60, 106, 0.6, M15_BAR_MS);
  m15Bars.push(mkBar(60, 106, 108, 106, 107.5, M15_BAR_MS));
  checkPng(buildH4ChartSvg({
    allCandles: m15Bars, viewBars: 60, dir: "long", title: "LONG BTC/USDT · C7", subtitle: "Test C7",
    entry: 107.5, stop: 103.5, breakLevel: 106, midLevel: 102,
    longChannelBars: 24, shortChannelBars: 24, midChannelBars: 0, midLabel: "H1 EXIT", volLabel: "Volume M15",
    showHourOnAxis: true, signalTime: m15Bars[60].openTime, footer: ["Footer C7"],
  }), "C7");

  // 2. Edit SL + Expire trên A2 (hạn 1h)
  {
    const dir = tmpDir();
    const venue = new FakeVenue();
    venue.cur = h1Bars[340];
    let nowMs = h1Bars[339].openTime + H1_BAR_MS;
    const live = new H4TrendLive({
      symbol: "btcusdt", preset: "h1", venue, telegram: SILENT_TG, riskUsd: 10, dataDir: dir,
      isTradingReady: () => true, fetchCandles: async () => h1Bars, now: () => nowMs,
    });
    await live.start();
    nowMs = h1Bars[340].openTime + H1_BAR_MS;
    await live.tick();
    const p = live.getState().proposal!;
    assert(p && p.status === "pending");
    assert.strictEqual(p.expiresAt - p.createdAt, H1_BAR_MS, "A2 phải có hạn duyệt 1h");

    await live.startEdit(p.id);
    await live.handleText("120"); // sai phía cho LONG
    assert.strictEqual(live.getState().proposal!.stop, p.stop);
    await live.handleText("98");
    assert.strictEqual(live.getState().proposal!.stop, 98);
    assert.strictEqual(live.getState().proposal!.editedStop, true);

    nowMs = p.expiresAt + 1;
    await live.tick();
    assert.strictEqual(live.getState().proposal!.status, "expired");
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 3. Emergency close khi đặt SL lỗi trên C7 + hạn duyệt 30p
  {
    const dir = tmpDir();
    const venue = new FakeVenue();
    const h1Base = h1Bars.slice();
    const h1Close = h1Base[340].openTime + H1_BAR_MS;
    const m15 = mkFlatBars(30, 106, 0.5, M15_BAR_MS).map((b, i) => ({
      ...b, openTime: h1Close + i * M15_BAR_MS,
    }));
    m15.push({ ...mkBar(30, 106, 108, 106, 107.5, M15_BAR_MS), openTime: h1Close + 30 * M15_BAR_MS });

    venue.cur = m15[30];
    venue.stopMarketClose = async () => { throw new Error("ALGO_REJECTED"); };
    let nowMs = m15[29].openTime + M15_BAR_MS;
    const live = new H4TrendLive({
      symbol: "btcusdt", preset: "c7", venue, telegram: SILENT_TG, riskUsd: 10, dataDir: dir,
      isTradingReady: () => true,
      fetchCandles: async () => m15,
      fetchHtfCandles: async () => h1Base,
      now: () => nowMs,
    });
    await live.start();
    nowMs = m15[30].openTime + M15_BAR_MS;
    await live.tick();
    const p = live.getState().proposal!;
    assert(p && p.status === "pending", "C7 phải phát đề nghị LONG");
    assert.strictEqual(p.expiresAt - p.createdAt, 2 * M15_BAR_MS, "C7 phải có hạn duyệt 30 phút");
    await live.decide(p.id, true);
    assert.strictEqual(venue.pos, 0, "C7 phải đóng khẩn cấp về 0 khi đặt SL lỗi!");
    assert.strictEqual(live.getState().position, null);
    assert.strictEqual(live.getState().proposal!.status, "failed");
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 4. Vị thế lạ trên sàn -> khoá, từ chối mở đè
  {
    const dir = tmpDir();
    const venue = new FakeVenue();
    venue.cur = bars[190];
    venue.pos = 0.5;
    venue.entry = 101;
    let nowMs = bars[189].openTime + H4_BAR_MS;
    const live = new H4TrendLive({
      symbol: "btcusdt", preset: "h4", venue, telegram: SILENT_TG, riskUsd: 10, dataDir: dir,
      isTradingReady: () => true, fetchCandles: async () => bars, now: () => nowMs,
    });
    await live.start();
    assert.strictEqual(live.getState().foreignLocked, true);
    nowMs = bars[190].openTime + H4_BAR_MS;
    await live.tick();
    assert.strictEqual(live.getState().proposal, null);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 5. SHORT Chandelier SL swap: đặt SL mới TRƯỚC, huỷ SL cũ SAU; lỗi đặt SL mới thì giữ nguyên SL cũ
  {
    const sbars = mkFlatBars(340, 100, 2, H1_BAR_MS);
    sbars.push(mkBar(340, 100, 100, 94, 95, H1_BAR_MS));
    const dir = tmpDir();
    const venue = new FakeVenue();
    venue.cur = sbars[340];
    let curLen = 341;
    let nowMs = sbars[339].openTime + H1_BAR_MS;
    const live = new H4TrendLive({
      symbol: "btcusdt", preset: "h1", venue, telegram: SILENT_TG, riskUsd: 10, dataDir: dir,
      isTradingReady: () => true, fetchCandles: async () => sbars.slice(0, curLen), now: () => nowMs,
    });
    await live.start();
    nowMs = sbars[340].openTime + H1_BAR_MS;
    await live.tick();
    const p = live.getState().proposal!;
    await live.decide(p.id, true);
    const oldAlgoId = live.getState().position!.stopAlgoId;
    const oldStop = live.getState().position!.stopNow;
    assert.strictEqual(venue.algos.length, 1);

    sbars.push(mkBar(341, 95, 95, 80, 82, H1_BAR_MS));
    curLen = 342;
    nowMs = sbars[341].openTime + H1_BAR_MS;
    venue.cur = sbars[341];
    const origStopFn = venue.stopMarketClose.bind(venue);
    venue.stopMarketClose = async () => { throw new Error("TEMP_ERR"); };
    await live.tick();
    assert.strictEqual(venue.algos.length, 1);
    assert.strictEqual(venue.algos[0].algoId, oldAlgoId);
    assert.strictEqual(live.getState().position!.stopNow, oldStop);

    const callOrder: string[] = [];
    venue.stopMarketClose = async (...args) => { callOrder.push("place"); return origStopFn(...args); };
    const origCancel = venue.cancelAlgoOrder.bind(venue);
    venue.cancelAlgoOrder = async (id) => { callOrder.push("cancel"); return origCancel(id); };
    sbars.push(mkBar(342, 82, 82, 76, 78, H1_BAR_MS));
    curLen = 343;
    nowMs = sbars[342].openTime + H1_BAR_MS;
    venue.cur = sbars[342];
    await live.tick();
    assert.deepStrictEqual(callOrder, ["place", "cancel"]);
    assert.strictEqual(venue.algos.length, 1);
    assert(live.getState().position!.stopNow < oldStop);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  // 6. C7 Đêm khuya (00:00–06:00 VN): TỰ VÀO với đúng 1/2 volume (trừ giờ đầu Vàng vừa mở lại -> hỏi tay)
  {
    const dir1 = tmpDir();
    const venue1 = new FakeVenue();
    // 2026-01-15T18:00:00Z = 01:00 VN ngày 16/01 (giờ đêm khuya)
    const h1Night = mkFlatBars(340, 100, 2, H1_BAR_MS).map((b, i) => ({
      ...b, openTime: Date.UTC(2026, 0, 1, 13, 0) + i * H1_BAR_MS,
    }));
    h1Night.push(mkBar(340, 100, 107, 100, 106, H1_BAR_MS, Date.UTC(2026, 0, 1, 13, 0)));
    const h1Close = h1Night[340].openTime + H1_BAR_MS; // 2026-01-15T18:00Z = 01:00 VN
    // Nến 30 mở lúc 19:00Z, đóng lúc 19:15Z = 02:15 VN (đêm khuya 00:00–06:00 VN)
    const shiftedM15 = [
      ...mkFlatBars(30, 106, 0.5, M15_BAR_MS),
      mkBar(30, 106, 108, 106, 107.5, M15_BAR_MS),
    ].map((b, i) => ({ ...b, openTime: h1Close + (i - 26) * M15_BAR_MS }));
    const lastNightClose = shiftedM15[30].openTime + M15_BAR_MS;
    assert.strictEqual(isNightVn(lastNightClose), true, "fixture đêm phải đóng trong 00:00–06:00 VN");

    venue1.cur = shiftedM15[30];
    let nowMs = shiftedM15[29].openTime + M15_BAR_MS;
    const liveNight = new H4TrendLive({
      symbol: "btcusdt", preset: "c7", venue: venue1, telegram: SILENT_TG, riskUsd: 10, maxLeverage: 20, dataDir: dir1,
      isTradingReady: () => true,
      fetchCandles: async () => shiftedM15,
      fetchHtfCandles: async () => h1Night,
      now: () => nowMs,
    });
    await liveNight.start();
    nowMs = lastNightClose;
    await liveNight.tick();

    const pNight = liveNight.getState().proposal!;
    const posNight = liveNight.getState().position!;
    assert(pNight && pNight.auto === true && pNight.status === "approved", "Đêm khuya 00:00–06:00 VN phải TỰ VÀO ngay không chờ bấm nút");
    assert(posNight && posNight.autoNight === true, "vị thế đêm khuya phải đánh dấu autoNight");
    const expectedHalfQty = venue1.roundQty("BTCUSDT", 5 / Math.abs(posNight.entry - posNight.initialStop));
    assert.strictEqual(posNight.qty, expectedHalfQty, `Volume đêm khuya phải bằng 1/2 ($5 risk): ${posNight.qty} vs ${expectedHalfQty}`);
    assert(posNight.riskUsd! > 4.5 && posNight.riskUsd! <= 5.2, `Rủi ro thật ban đêm phải ~$5, nhận ${posNight.riskUsd}`);
    fs.rmSync(dir1, { recursive: true, force: true });

    // Giờ đầu thị trường Vàng vừa mở lại sau cuối tuần trong khung 00:00–06:00 VN -> KHÔNG tự vào, hỏi tay!
    const dir2 = tmpDir();
    const venue2 = new FakeVenue();
    venue2.cur = shiftedM15[30];
    let now2 = shiftedM15[29].openTime + M15_BAR_MS;
    const liveReopen = new H4TrendLive({
      symbol: "xauusdt", preset: "c7", venue: venue2, telegram: SILENT_TG, riskUsd: 10, maxLeverage: 20, dataDir: dir2,
      isTradingReady: () => true,
      marketClosed: (ms) => ms >= h1Close && ms < h1Close + 30 * 60_000,
      fetchCandles: async () => shiftedM15,
      fetchHtfCandles: async () => h1Night,
      now: () => now2,
    });
    await liveReopen.start();
    now2 = lastNightClose;
    await liveReopen.tick();
    assert.strictEqual(liveReopen.getState().position, null, "Giờ đầu Vàng mở lại không được tự vào");
    assert.strictEqual(liveReopen.getState().proposal?.status, "pending", "Giờ đầu Vàng mở lại phải chuyển sang hỏi duyệt tay");
    fs.rmSync(dir2, { recursive: true, force: true });
  }

  // 7. C7 Duyệt tay + Sửa SL & TP -> tính lại đòn bẩy an toàn + volume + đặt TP lên sàn + chạm TP đóng sạch
  {
    const dir = tmpDir();
    const venue = new FakeVenue();
    const h1Base = h1Bars.slice();
    const h1Close = h1Base[340].openTime + H1_BAR_MS;
    const m15 = mkFlatBars(30, 106, 0.5, M15_BAR_MS).map((b, i) => ({
      ...b, openTime: h1Close + i * M15_BAR_MS,
    }));
    m15.push({ ...mkBar(30, 106, 108, 106, 107.5, M15_BAR_MS), openTime: h1Close + 30 * M15_BAR_MS });
    assert.strictEqual(isNightVn(m15[30].openTime + M15_BAR_MS), false, "fixture sửa SL/TP phải ở ban ngày VN");

    let curLen = 31;
    let nowMs = m15[29].openTime + M15_BAR_MS;
    venue.cur = m15[30];
    const live = new H4TrendLive({
      symbol: "btcusdt", preset: "c7", venue, telegram: SILENT_TG, riskUsd: 10, maxLeverage: 20, dataDir: dir,
      isTradingReady: () => true,
      fetchCandles: async () => m15.slice(0, curLen),
      fetchHtfCandles: async () => h1Base,
      now: () => nowMs,
    });
    await live.start();
    nowMs = m15[30].openTime + M15_BAR_MS;
    await live.tick();

    const p = live.getState().proposal!;
    assert(p && p.status === "pending" && p.auto === false, "Ban ngày bắt buộc hỏi duyệt tay");
    const origStop = p.stop;
    const origLev = pickLeverage(Math.abs(p.entry - origStop) / p.entry, 20);

    // Sửa đồng thời SL rộng hơn (99 -> ~7.9% SL) và TP cố định (125)
    await live.startEdit(p.id);
    await live.handleText("sl 99 tp 100"); // TP <= entry -> bị từ chối, không đổi proposal
    assert.strictEqual(live.getState().proposal!.stop, origStop);
    assert.strictEqual(live.getState().proposal!.target, null);

    await live.handleText("sl 99 tp 125");
    assert.strictEqual(live.getState().proposal!.stop, 99);
    assert.strictEqual(live.getState().proposal!.target, 125);
    assert.strictEqual(live.getState().proposal!.editedStop, true);
    assert.strictEqual(live.getState().proposal!.editedTarget, true);

    // Thử xoá TP rồi đặt lại TP = 120
    await live.startEdit(p.id);
    await live.handleText("tp 0");
    assert.strictEqual(live.getState().proposal!.target, null);
    await live.startEdit(p.id);
    await live.handleText("tp 120");
    assert.strictEqual(live.getState().proposal!.target, 120);

    // Kiểm tra ảnh SVG vẽ TP cố định hợp lệ
    const tpSvg = buildH4ChartSvg({
      allCandles: m15, viewBars: 31, dir: "long", title: "LONG C7 TP", subtitle: "test",
      entry: 107.5, stop: 99, target: 120, breakLevel: 106, midLevel: 102,
      longChannelBars: 24, shortChannelBars: 24, midChannelBars: 0, signalTime: m15[30].openTime, footer: ["a"],
    });
    assert(tpSvg.includes("TP 120.00"), "Ảnh chart phải vẽ nhãn TP cố định");
    checkPng(tpSvg, "C7-Custom-TP");

    // Duyệt lệnh -> phải tính lại volume theo SL mới (99) và hạ đòn bẩy an toàn từ origLev xuống 7x!
    const res = await live.decide(p.id, true);
    assert(res.startsWith("Đã vào"), `Duyệt sau sửa SL/TP thất bại: ${res}`);
    const newStopPct = (107.5 - 99) / 107.5;
    const expectedLev = pickLeverage(newStopPct, 20);
    const expectedQty = venue.roundQty("BTCUSDT", 10 / (107.5 - 99));
    assert(expectedLev < origLev, `Nới SL phải hạ đòn bẩy an toàn (${origLev}x -> ${expectedLev}x)`);
    assert.strictEqual(venue.leverage, expectedLev, `Sàn phải được đặt đúng đòn bẩy tính lại ${expectedLev}x, nhận ${venue.leverage}x`);
    assert.strictEqual(live.getState().position!.qty, expectedQty, `Khối lượng phải tính lại đúng ${expectedQty}, nhận ${live.getState().position!.qty}`);
    assert.strictEqual(live.getState().position!.initialStop, 99);
    assert.strictEqual(live.getState().position!.target, 120);
    assert(venue.algos.some((a) => a.orderType === "STOP_MARKET" && Number(a.triggerPrice) === 99), "Phải đặt SL cứng @ 99");
    assert(venue.algos.some((a) => a.orderType === "TAKE_PROFIT_MARKET" && Number(a.triggerPrice) === 120), "Phải đặt TP cố định @ 120");

    // Nến kế tiếp vọt chạm TP 120 -> đóng sạch & journal ghi nhận reason = "tp"
    const tpBar = { ...mkBar(31, 107.5, 121, 107, 120.5, M15_BAR_MS), openTime: m15[30].openTime + M15_BAR_MS };
    m15.push(tpBar);
    curLen = 32;
    nowMs = tpBar.openTime + M15_BAR_MS;
    venue.step(tpBar);
    await live.tick();

    assert.strictEqual(venue.pos, 0, "Chạm TP 120 phải đóng vị thế");
    assert.strictEqual(live.getState().position, null);
    assert.strictEqual(venue.algos.length, 0, "Đóng TP xong phải sạch lệnh algo");
    const jLines = fs.readFileSync(path.join(dir, "trend-c7-btcusdt-journal.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const closedEv = jLines.find((e) => e.event === "closed");
    assert(closedEv && closedEv.reason === "tp" && closedEv.estR > 1.4, `Journal phải ghi reason="tp" dương R, nhận ${JSON.stringify(closedEv)}`);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  console.log("  [OK] Safety & UX (PNG H4/A2/C7, edit SL/TP + resize lev/vol, night 1/2 vol auto, reopen ask, expire, emergency close, foreign lock, SL-first swap)");
}

async function main() {
  console.log("Running Trend Bot (H4 / A2 H1 / C7 H1->M15) verification suite...");
  await testEngineCore();
  await testAllRealDataParities();
  await testC7ZeroLookaheadCutoff();
  await testSafetyAndUx();
  console.log("Trend Bot verification suite: ALL OK");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
