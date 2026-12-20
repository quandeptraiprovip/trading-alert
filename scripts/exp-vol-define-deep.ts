/**
 * scripts/exp-vol-define-deep.ts — Kiểm định sâu nhánh thắng vòng 1 (`vol-define-retest`):
 *   1. Placebo Volume: Phá vỡ CÓ volume đột biến (>=2.4x) vs Phá vỡ volume thường (0.7-1.3x).
 *   2. Đuôi lãi thuận trend: TP 3R vs 4R vs 5R vs Trail thuần (không trần TP).
 *   3. Phân tầng cảm giác ngay trên `vol-define-retest` (Daily chain, phiên, không sệ).
 *   4. Kiểm định chéo sang mã CHƯA TỪNG CHẠM (ETHUSDT, SOLUSDT) để loại bỏ ăn may/overfit.
 *   5. So sánh phí thật: Taker 0.14% · Maker vào / Taker ra 0.09% · FX/Gold 0.02%.
 *
 * Chạy: npx tsx scripts/exp-vol-define-deep.ts
 */

import fs from "fs";
import path from "path";
import { Candle, CONFIG } from "../types";
import { goldClosedNy } from "../market-hours";
import {
  computeAtr14,
  FeelTrade,
  feelParamsFor,
  findInsideBarSwings,
  runFeelBacktest,
} from "../fxdream-feel";

function loadCached(symbol: string): Candle[] {
  const p = path.join(process.cwd(), ".cache", "klines", "futures", `${symbol.toLowerCase()}_15m.json`);
  return JSON.parse(fs.readFileSync(p, "utf8")) as Candle[];
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

function bootstrapCi(xs: number[], seed = 20261221): [number, number] {
  if (!xs.length) return [NaN, NaN];
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const totals: number[] = [];
  for (let b = 0; b < 3000; b++) {
    let t = 0;
    for (let i = 0; i < xs.length; i++) t += xs[Math.floor(rnd() * xs.length)];
    totals.push(t);
  }
  totals.sort((a, b) => a - b);
  return [totals[Math.floor(0.025 * totals.length)], totals[Math.floor(0.975 * totals.length)]];
}

function fmt(label: string, ts: FeelTrade[], splitTime: number): string {
  const n = ts.length;
  if (!n) return `${label.padEnd(36)}    0 lệnh`;
  const wins = ts.filter((t) => t.grossR > 0).length;
  const g = sum(ts.map((t) => t.grossR));
  const n14 = sum(ts.map((t) => t.netR));
  const n04 = sum(ts.map((t) => t.netMakerR));
  const n02 = sum(ts.map((t) => t.netLowFeeR));
  const isG = sum(ts.filter((t) => t.entryTime < splitTime).map((t) => t.grossR));
  const oosG = sum(ts.filter((t) => t.entryTime >= splitTime).map((t) => t.grossR));
  const [lo, hi] = bootstrapCi(ts.map((t) => t.grossR));
  const medSl = [...ts.map((t) => (Math.abs(t.entry - t.initialSL) / t.entry) * 100)].sort((a, b) => a - b)[n >> 1];
  return `${label.padEnd(36)} ${String(n).padStart(4)}L | WR ${((100 * wins) / n).toFixed(0).padStart(2)}%`
    + ` | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(6)}R (${g / n >= 0 ? "+" : ""}${(g / n).toFixed(3)}/L, CI ${lo.toFixed(1)}..${hi.toFixed(1)})`
    + ` | IS ${isG >= 0 ? "+" : ""}${isG.toFixed(1).padStart(5)} / OOS ${oosG >= 0 ? "+" : ""}${oosG.toFixed(1).padStart(5)}`
    + ` | Net14 ${n14 >= 0 ? "+" : ""}${n14.toFixed(1).padStart(6)} | Maker04 ${n04 >= 0 ? "+" : ""}${n04.toFixed(1).padStart(6)} | FX02 ${n02 >= 0 ? "+" : ""}${n02.toFixed(1).padStart(6)} | SL ${medSl.toFixed(2)}%`;
}

/**
 * Placebo: y hệt `vol-define-retest`, nhưng CHỈ lấy cây phá vỡ có volume BÌNH THƯỜNG (0.7..1.3x)
 * và retest volume thường (không đòi spike) để tách xem Volume đột biến có thật sự tạo khác biệt không.
 */
function runVolPlacebo(symbol: string, candles: Candle[], targetR = 3): FeelTrade[] {
  const n = candles.length;
  const atr = computeAtr14(candles, 14);
  const trades: FeelTrade[] = [];
  const med = (i: number, w: number) => {
    const arr = candles.slice(Math.max(0, i - w), i).map((c) => c.volume).sort((a, b) => a - b);
    return arr[arr.length >> 1] || 1;
  };
  type Z = { dir: "long" | "short"; exp: number; inv: number; near: number; dep: boolean; touched: boolean; ext: number; ci: number };
  const zones: Z[] = [];
  let inPosUntil = -1;

  for (let i = 36; i < n - 2; i++) {
    const bar = candles[i];
    const a = atr[i];
    if (!(a > 0)) continue;
    const rng = bar.high - bar.low;
    const body = Math.abs(bar.close - bar.open);
    const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
    const vr = bar.volume / med(i, 20);
    // PLACEBO: volume bình thường 0.7..1.3x (KHÔNG phải volume đột biến!)
    if (vr >= 0.7 && vr <= 1.3 && body >= 1.1 * a) {
      let hi = -Infinity, lo = Infinity;
      for (let k = i - 32; k < i; k++) { if (candles[k].high > hi) hi = candles[k].high; if (candles[k].low < lo) lo = candles[k].low; }
      if (bar.close > hi && bar.close > bar.open && clv >= 0.7) {
        zones.push({ dir: "long", exp: i + 24, inv: bar.low, near: (bar.open + bar.close) / 2, dep: false, touched: false, ext: Infinity, ci: i });
      }
      if (bar.close < lo && bar.close < bar.open && clv <= 0.3) {
        zones.push({ dir: "short", exp: i + 24, inv: bar.high, near: (bar.open + bar.close) / 2, dep: false, touched: false, ext: -Infinity, ci: i });
      }
    }
    for (let k = zones.length - 1; k >= 0; k--) {
      const z = zones[k];
      if (i > z.exp) { zones.splice(k, 1); continue; }
      if (i <= z.ci) continue;
      if (z.dir === "long") {
        if (bar.close < z.inv) { zones.splice(k, 1); continue; }
        if (!z.dep) { if (bar.low > z.near || (i - z.ci >= 2 && bar.close > z.near)) z.dep = true; continue; }
        if (bar.low <= z.near) { z.touched = true; z.ext = Math.min(z.ext, bar.low); }
        if (z.touched && bar.close > bar.open && bar.close > z.near && clv >= 0.6 && i + 1 > inPosUntil) {
          const entry = candles[i + 1].open;
          const sl = Math.min(z.inv, z.ext) - 0.15 * a;
          const risk = entry - sl;
          const stopPct = risk / entry;
          const minSl = /^XAU/i.test(symbol) ? 0.0008 : 0.002;
          if (risk > 0 && stopPct >= minSl && stopPct <= 0.035) {
            const tp = entry + targetR * risk;
            let exIdx = n - 1, exP = candles[n - 1].close, reason: FeelTrade["reason"] = "eod";
            for (let j = i + 1; j < n; j++) {
              if (candles[j].low <= sl) { exIdx = j; exP = sl; reason = "stop"; break; }
              if (candles[j].high >= tp) { exIdx = j; exP = tp; reason = "target"; break; }
            }
            const gR = (exP - entry) / risk;
            const holdMs = Math.max(0, candles[exIdx].openTime - candles[i + 1].openTime);
            const fund = (CONFIG.costs.fundingPer8hPct / 100) * (holdMs / (8 * 3_600_000));
            const costR = (0.0014 + fund) / stopPct;
            trades.push({
              symbol, branch: "vol-define-retest", dir: "long", entryIndex: i + 1, entryTime: candles[i + 1].openTime,
              entry, initialSL: sl, target: tp, exitIndex: exIdx, exitTime: candles[exIdx].openTime, exitPrice: exP, reason,
              grossR: gR, costR, netR: gR - costR, netLowFeeR: gR - 0.0002 / stopPct, netMakerR: gR - (0.0004 + fund) / stopPct,
              mfeR: 0, maeR: 0, holdBars: exIdx - i - 1, partialTaken: false, tags: {} as any,
            });
            inPosUntil = exIdx + 4;
          }
          zones.splice(k, 1);
        }
      } else {
        if (bar.close > z.inv) { zones.splice(k, 1); continue; }
        if (!z.dep) { if (bar.high < z.near || (i - z.ci >= 2 && bar.close < z.near)) z.dep = true; continue; }
        if (bar.high >= z.near) { z.touched = true; z.ext = Math.max(z.ext, bar.high); }
        if (z.touched && bar.close < bar.open && bar.close < z.near && clv <= 0.4 && i + 1 > inPosUntil) {
          const entry = candles[i + 1].open;
          const sl = Math.max(z.inv, z.ext) + 0.15 * a;
          const risk = sl - entry;
          const stopPct = risk / entry;
          const minSl = /^XAU/i.test(symbol) ? 0.0008 : 0.002;
          if (risk > 0 && stopPct >= minSl && stopPct <= 0.035) {
            const tp = entry - targetR * risk;
            let exIdx = n - 1, exP = candles[n - 1].close, reason: FeelTrade["reason"] = "eod";
            for (let j = i + 1; j < n; j++) {
              if (candles[j].high >= sl) { exIdx = j; exP = sl; reason = "stop"; break; }
              if (candles[j].low <= tp) { exIdx = j; exP = tp; reason = "target"; break; }
            }
            const gR = (entry - exP) / risk;
            const holdMs = Math.max(0, candles[exIdx].openTime - candles[i + 1].openTime);
            const fund = (CONFIG.costs.fundingPer8hPct / 100) * (holdMs / (8 * 3_600_000));
            const costR = (0.0014 + fund) / stopPct;
            trades.push({
              symbol, branch: "vol-define-retest", dir: "short", entryIndex: i + 1, entryTime: candles[i + 1].openTime,
              entry, initialSL: sl, target: tp, exitIndex: exIdx, exitTime: candles[exIdx].openTime, exitPrice: exP, reason,
              grossR: gR, costR, netR: gR - costR, netLowFeeR: gR - 0.0002 / stopPct, netMakerR: gR - (0.0004 + fund) / stopPct,
              mfeR: 0, maeR: 0, holdBars: exIdx - i - 1, partialTaken: false, tags: {} as any,
            });
            inPosUntil = exIdx + 4;
          }
          zones.splice(k, 1);
        }
      }
    }
  }
  return trades;
}

/**
 * Thử nghiệm LIMIT entry ngay tại `zoneNear` (mép giữa cây vol định hình) sau khi giá rời đi:
 * SL giữ nguyên ở gốc cây vol (nên khoảng SL hẹp hơn, không phải chờ nến đóng mới vào),
 * khớp bảo thủ: nếu nến chạm cả limit lẫn SL → tính SL luôn!
 */
function runVolDefineLimit(symbol: string, candles: Candle[], targetR = 3): FeelTrade[] {
  const n = candles.length;
  const atr = computeAtr14(candles, 14);
  const trades: FeelTrade[] = [];
  const med = (i: number, w: number) => {
    const arr = candles.slice(Math.max(0, i - w), i).map((c) => c.volume).sort((a, b) => a - b);
    return arr[arr.length >> 1] || 1;
  };
  type Z = { dir: "long" | "short"; exp: number; inv: number; edge: number; dep: boolean; ci: number };
  const zones: Z[] = [];
  let inPosUntil = -1;
  const minSl = /^XAU/i.test(symbol) ? 0.0008 : 0.002;

  for (let i = 36; i < n - 2; i++) {
    const bar = candles[i];
    const a = atr[i];
    if (!(a > 0)) continue;
    const rng = bar.high - bar.low;
    const body = Math.abs(bar.close - bar.open);
    const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
    if (bar.volume >= 2.4 * med(i, 20) && body >= 1.1 * a) {
      let hi = -Infinity, lo = Infinity;
      for (let k = i - 32; k < i; k++) { if (candles[k].high > hi) hi = candles[k].high; if (candles[k].low < lo) lo = candles[k].low; }
      if (bar.close > hi && bar.close > bar.open && clv >= 0.7) {
        zones.push({ dir: "long", exp: i + 24, inv: bar.low, edge: (bar.open + bar.close) / 2, dep: false, ci: i });
      }
      if (bar.close < lo && bar.close < bar.open && clv <= 0.3) {
        zones.push({ dir: "short", exp: i + 24, inv: bar.high, edge: (bar.open + bar.close) / 2, dep: false, ci: i });
      }
    }
    for (let k = zones.length - 1; k >= 0; k--) {
      const z = zones[k];
      if (i > z.exp) { zones.splice(k, 1); continue; }
      if (i <= z.ci) continue;
      if (z.dir === "long") {
        if (!z.dep) {
          if (bar.close < z.inv) { zones.splice(k, 1); continue; }
          if (bar.low > z.edge) z.dep = true;
          continue;
        }
        // Đã rời đi → đặt LIMIT tại `z.edge`; nếu nến `i` chạm xuống `z.edge` thì khớp
        if (bar.low <= z.edge && i > inPosUntil) {
          const entry = Math.min(bar.open, z.edge);
          const sl = z.inv - 0.15 * a;
          const risk = entry - sl;
          const stopPct = risk / entry;
          if (risk > 0 && stopPct >= minSl && stopPct <= 0.035) {
            const tp = entry + targetR * risk;
            let exIdx = n - 1, exP = candles[n - 1].close, reason: FeelTrade["reason"] = "eod";
            // Bảo thủ ngay chính nến khớp `i`: nếu low chạm SL → SL thắng!
            for (let j = i; j < n; j++) {
              if (candles[j].low <= sl) { exIdx = j; exP = sl; reason = "stop"; break; }
              if (j > i && candles[j].high >= tp) { exIdx = j; exP = tp; reason = "target"; break; }
            }
            const gR = (exP - entry) / risk;
            const holdMs = Math.max(0, candles[exIdx].openTime - candles[i].openTime);
            const fund = (CONFIG.costs.fundingPer8hPct / 100) * (holdMs / (8 * 3_600_000));
            // Limit vào = maker 0.02%, SL ra = taker+slip 0.07% (~0.09% RT), TP ra = limit 0.02% (~0.04% RT)
            const rtMakerOut = reason === "target" ? 0.0004 : 0.0009;
            trades.push({
              symbol, branch: "vol-define-retest", dir: "long", entryIndex: i, entryTime: candles[i].openTime,
              entry, initialSL: sl, target: tp, exitIndex: exIdx, exitTime: candles[exIdx].openTime, exitPrice: exP, reason,
              grossR: gR, costR: (0.0014 + fund) / stopPct, netR: gR - (0.0014 + fund) / stopPct,
              netLowFeeR: gR - 0.0002 / stopPct, netMakerR: gR - (rtMakerOut + fund) / stopPct,
              mfeR: 0, maeR: 0, holdBars: exIdx - i, partialTaken: false, tags: {} as any,
            });
            inPosUntil = exIdx + 4;
          }
          zones.splice(k, 1);
        }
      } else {
        if (!z.dep) {
          if (bar.close > z.inv) { zones.splice(k, 1); continue; }
          if (bar.high < z.edge) z.dep = true;
          continue;
        }
        if (bar.high >= z.edge && i > inPosUntil) {
          const entry = Math.max(bar.open, z.edge);
          const sl = z.inv + 0.15 * a;
          const risk = sl - entry;
          const stopPct = risk / entry;
          if (risk > 0 && stopPct >= minSl && stopPct <= 0.035) {
            const tp = entry - targetR * risk;
            let exIdx = n - 1, exP = candles[n - 1].close, reason: FeelTrade["reason"] = "eod";
            for (let j = i; j < n; j++) {
              if (candles[j].high >= sl) { exIdx = j; exP = sl; reason = "stop"; break; }
              if (j > i && candles[j].low <= tp) { exIdx = j; exP = tp; reason = "target"; break; }
            }
            const gR = (entry - exP) / risk;
            const holdMs = Math.max(0, candles[exIdx].openTime - candles[i].openTime);
            const fund = (CONFIG.costs.fundingPer8hPct / 100) * (holdMs / (8 * 3_600_000));
            const rtMakerOut = reason === "target" ? 0.0004 : 0.0009;
            trades.push({
              symbol, branch: "vol-define-retest", dir: "short", entryIndex: i, entryTime: candles[i].openTime,
              entry, initialSL: sl, target: tp, exitIndex: exIdx, exitTime: candles[exIdx].openTime, exitPrice: exP, reason,
              grossR: gR, costR: (0.0014 + fund) / stopPct, netR: gR - (0.0014 + fund) / stopPct,
              netLowFeeR: gR - 0.0002 / stopPct, netMakerR: gR - (rtMakerOut + fund) / stopPct,
              mfeR: 0, maeR: 0, holdBars: exIdx - i, partialTaken: false, tags: {} as any,
            });
            inPosUntil = exIdx + 4;
          }
          zones.splice(k, 1);
        }
      }
    }
  }
  return trades;
}

function testAsset(label: string, symbol: string, candles: Candle[], splitTime: number): void {
  console.log(`\n${"─".repeat(130)}`);
  console.log(`🔬 ${label} (${candles.length} nến · ${new Date(candles[0].openTime).toISOString().slice(0, 10)} → ${new Date(candles[candles.length - 1].openTime).toISOString().slice(0, 10)})`);
  console.log(`${"─".repeat(130)}`);

  const p3 = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { enabledBranches: ["vol-define-retest"], exitMode: "fixed", volDefTargetR: 3 }));
  const p4 = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { enabledBranches: ["vol-define-retest"], exitMode: "fixed", volDefTargetR: 4 }));
  const p5 = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { enabledBranches: ["vol-define-retest"], exitMode: "fixed", volDefTargetR: 5 }));
  const p6 = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { enabledBranches: ["vol-define-retest"], exitMode: "fixed", volDefTargetR: 6 }));
  const placebo3 = runVolPlacebo(symbol, candles, 3);
  const limit3 = runVolDefineLimit(symbol, candles, 3);
  const limit5 = runVolDefineLimit(symbol, candles, 5);

  console.log("  " + fmt("vol-define (Market, TP 3R)", p3.trades, splitTime));
  console.log("  " + fmt("vol-define (Market, TP 4R)", p4.trades, splitTime));
  console.log("  " + fmt("vol-define (Market, TP 5R)", p5.trades, splitTime));
  console.log("  " + fmt("vol-define (Market, TP 6R)", p6.trades, splitTime));
  console.log("  " + fmt("PLACEBO vol thường (0.7-1.3x, 3R)", placebo3, splitTime));
  console.log("  " + fmt("vol-define (LIMIT mép, TP 3R)", limit3, splitTime));
  console.log("  " + fmt("vol-define (LIMIT mép, TP 5R)", limit5, splitTime));

  // Thử lọc cảm giác nhẹ trên `vol-define TP 5R`: không lấy lúc sệ/dồn, và xem theo Daily & Phiên
  console.log("  ── Phân tầng trên vol-define TP 5R ──");
  console.log("  " + fmt("  ↳ Daily Thuận chuỗi", p5.trades.filter((t) => t.tags.alignedDaily === true), splitTime));
  console.log("  " + fmt("  ↳ Daily Ngược chuỗi", p5.trades.filter((t) => t.tags.alignedDaily === false), splitTime));
  console.log("  " + fmt("  ↳ Daily Inside/Chop", p5.trades.filter((t) => t.tags.alignedDaily === null), splitTime));
  console.log("  " + fmt("  ↳ Phiên Âu + Mỹ (07-21 UTC)", p5.trades.filter((t) => t.tags.session === "london" || t.tags.session === "ny"), splitTime));
  console.log("  " + fmt("  ↳ Phiên Á (00-07 UTC)", p5.trades.filter((t) => t.tags.session === "asia"), splitTime));
}

function main(): void {
  const xau = loadCached("xauusdt").filter((c) => !goldClosedNy(c.openTime));
  testAsset("XAUUSDT — VÀNG (12 tháng, bỏ cuối tuần)", "XAUUSDT", xau, xau[xau.length >> 1].openTime);

  const btc = loadCached("btcusdt");
  testAsset("BTCUSDT — 6,3 NĂM (IS 2020-23 vs OOS 2024-26)", "BTCUSDT", btc, Date.UTC(2024, 0, 1));

  // Kiểm định chéo sang 2 mã CHƯA TỪNG ĐỤNG TỚI (Out-of-Universe validation!)
  for (const sym of ["ethusdt", "solusdt"]) {
    const cs = loadCached(sym);
    testAsset(`${sym.toUpperCase()} — OUT-OF-UNIVERSE (kiểm định chéo)`, sym.toUpperCase(), cs, cs[cs.length >> 1].openTime);
  }
}

main();
