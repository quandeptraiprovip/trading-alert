/**
 * test-chart-bot-trades.ts — Lệnh của bot trên chart phải đúng bằng lệnh bot làm.
 *
 * Chạy chính code hai bot live qua sàn giả để có nhật ký thật, rồi so với lệnh chart vẽ.
 * KHÔNG import load-env, KHÔNG gọi mạng. Chạy: npm run test:chart-bot-trades
 */

import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import type { Candle } from "./types";
import { BotTradeView, eventKeyTrades, realBotTrades, trendC7Trades } from "./chart-bot-trades";
import { buildMegaEventCalendar, detectEventKeyAtLatest } from "./fxdream-event-key";
import { FakeVenue } from "./fxdream-fake-venue";
import { FxDreamLive } from "./fxdream-live";
import { M15_BAR_MS, aggregateM15ToH1, runMtfC7 } from "./h4-trend";
import { H4TrendLive } from "./h4-trend-live";

const SILENT_TG = { botToken: "", chatId: "", enabled: false };
const realLog = console.log;
const realWarn = console.warn;
const ok = (name: string): void => realLog(`  [OK] ${name}`);

function bar(openTime: number, open: number, high: number, low: number, close: number, volume = 100): Candle {
  return { openTime, open, high, low, close, volume, quoteVolume: volume * close, takerBuyVolume: volume / 2 };
}

/** Giá đi ngẫu nhiên nhưng cố định theo hạt giống, có đoạn trôi để sinh sóng H1 cả hai chiều. */
function randomWalk(days: number, seed: number): Candle[] {
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const t0 = Date.UTC(2026, 5, 1);
  const out: Candle[] = [];
  let price = 1000;
  for (let i = 0; i < days * 96; i++) {
    const open = price;
    const drift = Math.sin(i / 700) * 0.0004;
    price = Math.round(open * (1 + drift + (rnd() - 0.5) * 0.006) * 100) / 100;
    const wick = open * 0.0012 * rnd();
    out.push(bar(t0 + i * M15_BAR_MS, open, Math.max(open, price) + wick, Math.min(open, price) - wick, price));
  }
  return out;
}

/** Hướng, nến vào/ra, kết cục phải trùng hẳn; giá và R chỉ được lệch phần sàn làm tròn giá. */
function assertSameTrades(got: BotTradeView[], want: BotTradeView[]): void {
  const barOf = (t: number) => Math.floor(t / M15_BAR_MS);
  const core = (t: BotTradeView) => [t.dir, barOf(t.entryTime), barOf(t.exitTime), t.status, t.exitReasonLabel];
  assert.deepStrictEqual(got.map(core), want.map(core));
  got.forEach((g, i) => {
    const w = want[i];
    for (const k of ["entryPrice", "initialSL", "exitPrice"] as const) assert(Math.abs(g[k] - w[k]) < 0.011, `lệnh #${i} lệch ${k}: ${g[k]} và ${w[k]}`);
    assert(Math.abs(g.resultR - w.resultR) <= 0.005 * Math.max(1, Math.abs(w.resultR)), `lệnh #${i} lệch R: ${g.resultR} và ${w.resultR}`);
  });
}
const byTime = (a: BotTradeView, b: BotTradeView) => a.entryTime - b.entryTime;

/** Lệnh chart vẽ = lệnh engine; giờ vào/ra là lúc nến ĐÓNG; không bịa ra TP. */
function testTrendMatchesEngine(m15: Candle[]): void {
  const { trades, openTrade } = runMtfC7("btcusdt", m15);
  const all = openTrade ? [...trades, openTrade] : trades;
  assert(trades.some((t) => t.grossR > 0) && trades.some((t) => t.exitReason === "stop") && openTrade, "dữ liệu mẫu phải có lệnh lãi, lệnh dính SL và lệnh đang mở");
  const views = trendC7Trades("btcusdt", m15, 0);
  assert.strictEqual(views.length, all.length);
  views.forEach((v, i) => {
    const t = all[i];
    assert.deepStrictEqual(
      [v.dir, v.entryTime, v.entryPrice, v.initialSL, v.exitTime, v.exitPrice, v.holdBars, v.target, v.real],
      [t.dir, t.entryTime + M15_BAR_MS, t.entryPrice, t.initialStop, t.exitTime + M15_BAR_MS, t.exitPrice, t.holdBars, null, false],
    );
    assert(Math.abs(v.resultR - t.grossR) < 0.001, "R trên chart là R chưa trừ phí");
    assert.strictEqual(v.status, t.exitReason === "open" ? "open" : "closed");
    assert.strictEqual(v.stages.length, 4);
    // Lệnh lỗ phải hiện chặng cuối màu đỏ, lệnh đang mở thì không khen không chê.
    assert.strictEqual(v.stages[3].items[0].state, v.status === "open" ? "info" : t.grossR >= 0 ? "pass" : "fail");
  });
  const cut = all[2].entryTime;
  assert.strictEqual(trendC7Trades("btcusdt", m15, cut).length, all.length - 2, "chỉ trả lệnh vào từ đầu khung hiển thị");
  ok(`Trend C7: ${views.length}/${all.length} lệnh trên chart đúng bằng engine`);
}

/** Chạy bot Trend thật qua sàn giả, bấm ✅ mọi kèo → nhật ký bot ghi ra phải vẽ thành đúng các lệnh chart tính lại. */
async function testTrendJournal(m15: Candle[], dir: string): Promise<void> {
  const h1 = aggregateM15ToH1(m15);
  // Bật bot đúng lúc engine đang không giữ lệnh, để hai bên cùng xuất phát.
  const replay = trendC7Trades("btcusdt", m15, 0);
  const start = m15.findIndex((c) => c.openTime >= replay[2].exitTime);
  let i = start;
  let h = 0;
  const venue = new FakeVenue();
  const live = new H4TrendLive({
    symbol: "btcusdt", preset: "c7", venue, telegram: SILENT_TG, riskUsd: 50, dataDir: dir, isTradingReady: () => true,
    now: () => m15[i].openTime + M15_BAR_MS + 5000,
    fetchCandles: async () => m15.slice(Math.max(0, i - 299), i + 1),
    fetchHtfCandles: async () => {
      while (h < h1.length && h1[h].openTime + 4 * M15_BAR_MS <= m15[i].openTime + M15_BAR_MS) h++;
      return h1.slice(Math.max(0, h - 1000), h);
    },
  });
  venue.cur = m15[i];
  await live.start();
  for (i = start + 1; i < m15.length; i++) {
    venue.step(m15[i]);
    await live.tick();
    const p = live.getState().proposal;
    if (p?.status === "pending") await live.decide(p.id, true);
  }
  const real = realBotTrades("btcusdt", m15[m15.length - 1], 0).sort(byTime);
  const expected = replay.filter((t) => t.entryTime > m15[start].openTime + M15_BAR_MS);
  assert(real.length >= 5 && real.every((t) => t.real && t.bot === "c7"));
  assertSameTrades(real, expected);
  assert.strictEqual(real[real.length - 1].status, "open", "lệnh chưa có dòng đóng là lệnh đang mở");
  ok(`Trend C7: ${real.length}/${expected.length} lệnh trong nhật ký bot trùng lệnh chart tính lại`);
}

/** Nến tin FOMC 09/12/2026 → rời vùng → hồi về bật ra → tuỳ `after` mà chạm TP, chạm SL hay còn mở. */
function eventBars(after: [number, number, number, number][]): Candle[] {
  const at = Date.UTC(2026, 11, 9, 19, 0);
  assert(buildMegaEventCalendar().some((e) => e.time === at && e.type === "FOMC"));
  const rows: [number, number, number, number, number?][] = [
    ...Array.from({ length: 45 }, () => [100, 100.2, 99.8, 100] as [number, number, number, number]),
    [100, 101.1, 99.95, 101, 500], [101, 101.25, 100.9, 101.15], [101.15, 101.5, 101.1, 101.4], [101.4, 101.45, 101, 101.1],
    [100.4, 100.85, 100.2, 100.8], ...after,
  ];
  return rows.map(([o, h, l, c, v], i) => bar(at + (i - 45) * M15_BAR_MS, o, h, l, c, v));
}

function testEventKey(): void {
  const cases = [
    { name: "chạm TP", bars: eventBars([[100.8, 101.7, 100.75, 101.6], [101.6, 104.2, 101.5, 104]]), r: 3, status: "closed", label: "Chạm TP" },
    { name: "chạm SL", bars: eventBars([[100.8, 101, 99.2, 99.4]]), r: -1, status: "closed", label: "Chạm SL" },
    { name: "một nến chạm cả hai thì tính SL", bars: eventBars([[100.8, 104.5, 99.2, 104]]), r: -1, status: "closed", label: "Chạm SL" },
    { name: "còn mở", bars: eventBars([[100.8, 101.7, 100.75, 101.6]]), r: 0.85, status: "open", label: "Đang mở · R tạm tính theo giá hiện tại" },
  ];
  for (const c of cases) {
    const views = eventKeyTrades(c.bars, 0);
    assert.strictEqual(views.length, 1, c.name);
    const v = views[0];
    assert.deepStrictEqual([v.branch, v.dir, v.entryPrice, v.status, v.exitReasonLabel], ["event-key", "long", 100.8, c.status, c.label], c.name);
    assert(Math.abs(v.resultR - c.r) < 0.01, `${c.name}: R ${v.resultR}`);
    // Bot hỏi "nến vừa đóng có tín hiệu không" từng nến một; gộp lại phải đúng bằng danh sách chart dùng.
    const cal = buildMegaEventCalendar();
    const oneByOne = c.bars.map((_, i) => detectEventKeyAtLatest(c.bars.slice(0, i + 1), cal).signal).filter((s) => s != null);
    assert.deepStrictEqual(oneByOne, detectEventKeyAtLatest(c.bars, cal).signals, c.name);
  }
  assert.strictEqual(eventKeyTrades(cases[0].bars, cases[0].bars[50].openTime).length, 0, "lệnh trước khung hiển thị không được trả");
  ok("Nhánh tin: chạm TP, chạm SL, chạm cả hai, còn mở đều đúng");
}

/** Bot FX Dream thật khớp nhánh tin → nhật ký vẽ ra đúng lệnh đó. */
async function testFxDreamJournal(dir: string): Promise<void> {
  const bars = eventBars([[100.8, 101.7, 100.75, 101.6], [101.6, 104.2, 101.5, 104], [104, 104.1, 103.9, 104]]);
  let i = 48;
  const venue = new FakeVenue();
  venue.cur = bars[i];
  const fx = new FxDreamLive({
    symbol: "xauusdt", stateName: "fxdream-xauusdt", venue, telegram: SILENT_TG, riskUsd: 5, maxLeverage: 20, dataDir: dir, isTradingReady: () => true,
    now: () => bars[i].openTime + M15_BAR_MS + 5000, enableEventKeyBranch: true, fetchClosed: async (n) => bars.slice(Math.max(0, i + 1 - n), i + 1),
  });
  await fx.start();
  for (i = 49; i < bars.length; i++) {
    venue.step(bars[i]);
    await fx.tick();
    for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await fx.decide(p.id, true);
  }
  const [real, ...rest] = realBotTrades("xauusdt", bars[bars.length - 1], 0);
  assert.strictEqual(rest.length, 0, "nhật ký BTC không được lẫn sang vàng");
  const [replay] = eventKeyTrades(bars, 0);
  assert.deepStrictEqual([real.bot, real.real, real.branch, real.dir, real.entryPrice, real.status, real.exitReasonLabel], ["fxdream", true, "event-key", "long", replay.entryPrice, "closed", "Chạm TP"]);
  assert(Math.abs(real.resultR - 3) < 0.05 && Math.abs(real.target! - replay.target!) < 0.01 && Math.abs(real.initialSL - replay.initialSL) < 0.01);
  ok("FX Dream: lệnh trong nhật ký bot trùng lệnh chart tính lại");
}

/** Nhật ký có chỗ khó: lệnh bạn tự đóng, dòng ghi dở, lệnh giữa chừng thiếu dòng đóng, không có file. */
function testBadJournal(last: Candle): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chart-bad-"));
  process.env.TRADING_DATA_DIR = dir;
  const at = last.openTime - 10 * M15_BAR_MS;
  const open = (id: string, ts: number) => JSON.stringify({ ts, event: "opened", id, dir: "short", entry: 100, stop: 102, target: null });
  const close = (id: string, exit: number, reason: string) => JSON.stringify({ ts: at, event: "closed", proposalId: id, exit, reason });
  fs.writeFileSync(path.join(dir, "trend-c7-ethusdt-journal.jsonl"), [
    open("dinh-sl", at), close("dinh-sl", 102.05, "stop"),
    open("tu-dong-lo", at), close("tu-dong-lo", 100.5, "stop"),
    open("tu-dong-lai", at), close("tu-dong-lai", 97, "chandelier-profit-sl"),
    open("mat-dong-dong", at), open("dang-mo", at + 1), '{"ts":1,"event":"clo',
  ].join("\n"));
  const warned: string[] = [];
  console.warn = (...a: unknown[]) => { warned.push(a.join(" ")); };
  const got = realBotTrades("ethusdt", { ...last, close: 99 }, 0);
  console.warn = realWarn;
  assert.deepStrictEqual(got.map((t) => [t.id, t.resultR, t.exitReasonLabel]), [
    ["real-dinh-sl", -1.025, "Chạm SL"],
    ["real-tu-dong-lo", -0.25, "Đóng trước khi chạm SL gốc"],
    ["real-tu-dong-lai", 1.5, "Đóng trước khi chạm SL gốc"],
    ["real-dang-mo", 0.5, "Đang mở · R tạm tính theo giá hiện tại"],
  ]);
  assert(warned.length === 1 && warned[0].includes("mat-dong-dong"), "bỏ lệnh nào phải báo lệnh đó");
  assert.deepStrictEqual(realBotTrades("solusdt", last, 0), [], "chưa có nhật ký thì không có lệnh thật");
  assert.deepStrictEqual(realBotTrades("ethusdt", last, last.openTime), [], "lệnh trước khung hiển thị không được trả");
  fs.rmSync(dir, { recursive: true, force: true });
  ok("Nhật ký: lệnh tự đóng không bị ghi là dính SL; bỏ dòng ghi dở; báo lệnh thiếu dòng đóng; không có file thì trả rỗng");
}

async function main(): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chart-bot-"));
  process.env.TRADING_DATA_DIR = dir;
  console.log = () => {}; // bot tắt Telegram thì in tin nhắn ra console
  const m15 = randomWalk(60, 142); // hạt giống có các lệnh cuối nằm gần nhau, đỡ phải cho bot chạy qua nhiều nến
  testTrendMatchesEngine(m15);
  await testTrendJournal(m15, dir);
  testEventKey();
  await testFxDreamJournal(dir);
  testBadJournal(m15[m15.length - 1]);
  fs.rmSync(dir, { recursive: true, force: true });
  realLog("\nOK — lệnh của bot trên chart đúng.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
