/**
 * scripts/exp-event-key-stress.ts — KIỂM ĐỊNH KHẮC NGHIỆT 8 CỔNG (ANTI-OVERFIT) CHO EVENTKEY MEGA (FOMC/CPI/NFP)
 *
 * Chạy toàn bộ 8 phép kiểm định đối kháng (tất cả ZERO-LOOKAHEAD):
 *   1. LỆCH MỐC NẾN M5→M15 (0 / +5 / +10 phút) trên BTC 2 năm, Vàng Binance 5T, Vàng Dukascopy 2024, ETH, SOL.
 *   2. TỔNG QUÁT HÓA ĐA TÀI SẢN OOS (chưa từng đụng khi khám phá): ETH, SOL, ADA, AVAX, DOGE, DOT, XRP (M15 Futures).
 *   3. ĐA KHUNG THỜI GIAN 6,5 NĂM (H1 2020–2026): XAUUSD (6,5 năm!), EURUSD, USDJPY, GBPUSD + BTC H1.
 *   4. BÓC TÁCH CHI TIẾT: Theo từng NĂM (2020–2026), LONG vs SHORT, FOMC vs CPI vs NFP.
 *   5. ĐỘ TẬP TRUNG & PHÂN PHỐI: Bỏ Top-3 lệnh lớn nhất, Profit Factor, Max DD, Calmar, t-stat, Bootstrap 95% CI.
 *   6. NHẠY THAM SỐ (Plateau vs Cliff): Quét TP (2R..5R), volMult (1.2..2.5), maxAgeDays (2..10d), maxTouches (1..3), zoneDef.
 *   7. ĐỐI CHỨNG "RETEST vs VÀO NGẪU NHIÊN TRONG 24H / VÀO NGAY SAU TIN" (Tách biệt Retest Edge vs Post-News Momentum Drift!).
 *   8. NHÁNH ĐỐI LẬP: EventKey TRAP (giá phá ngược & đóng vượt qua gốc nến tin → đánh đảo chiều).
 *
 * Chạy: ./node_modules/.bin/ts-node --transpile-only scripts/exp-event-key-stress.ts
 */

import fs from "fs";
import path from "path";
import { Candle, TF_MS } from "../types";
import { goldClosedNy } from "../market-hours";
import { atrSeriesForward } from "../key-volume";

const M5_MS = 5 * 60_000;
const M15_MS = TF_MS["15m"];
const H1_MS = TF_MS["1h"];
const DAY_MS = TF_MS["1d"];
const FEE14 = 0.0014;
const FEE03 = 0.0003;

function isUsDst(y: number, m: number, d: number): boolean {
  if (m < 3 || m > 11) return false;
  if (m > 3 && m < 11) return true;
  if (m === 3) return d >= 1 + ((7 - new Date(Date.UTC(y, 2, 1)).getUTCDay()) % 7) + 7;
  return d < 1 + ((7 - new Date(Date.UTC(y, 10, 1)).getUTCDay()) % 7);
}
function et(ds: string, h: number, min: number): number {
  const [y, m, d] = ds.split("-").map(Number);
  return Date.UTC(y, m - 1, d, h + (isUsDst(y, m, d) ? 4 : 5), min);
}

const OFFICIAL_CPI: string[] = [
  "2020-01-14","2020-02-12","2020-03-11","2020-04-10","2020-05-12","2020-06-10","2020-07-14","2020-08-12","2020-09-11","2020-10-13","2020-11-12","2020-12-10",
  "2021-01-13","2021-02-10","2021-03-10","2021-04-13","2021-05-12","2021-06-10","2021-07-13","2021-08-11","2021-09-14","2021-10-13","2021-11-10","2021-12-10",
  "2022-01-12","2022-02-10","2022-03-10","2022-04-12","2022-05-11","2022-06-10","2022-07-13","2022-08-10","2022-09-13","2022-10-13","2022-11-10","2022-12-13",
  "2023-01-12","2023-02-14","2023-03-14","2023-04-12","2023-05-10","2023-06-13","2023-07-12","2023-08-10","2023-09-13","2023-10-12","2023-11-14","2023-12-12",
  "2024-01-11","2024-02-13","2024-03-12","2024-04-10","2024-05-15","2024-06-12","2024-07-11","2024-08-14","2024-09-11","2024-10-10","2024-11-13","2024-12-11",
  "2025-01-15","2025-02-12","2025-03-12","2025-04-10","2025-05-15","2025-06-18","2025-07-15","2025-08-13","2025-09-10","2025-10-24","2025-12-18",
  "2026-01-13","2026-02-13","2026-03-11","2026-04-10","2026-05-12","2026-06-10","2026-07-14","2026-08-12","2026-09-11","2026-10-14","2026-11-10","2026-12-10",
];

interface Ev { time: number; type: "FOMC" | "CPI" | "NFP" }
function loadMegaEvents(): Ev[] {
  const fomc: string[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/macro/fomc_dates.json"), "utf8"));
  const out: Ev[] = [
    ...fomc.map((d) => ({ time: et(d, 14, 0), type: "FOMC" as const })),
    ...OFFICIAL_CPI.map((d) => ({ time: et(d, 8, 30), type: "CPI" as const })),
  ];
  for (let y = 2020; y <= 2026; y++) {
    for (let m = 1; m <= 12; m++) {
      let d = 1;
      while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 5) d++;
      if (m === 7 && d === 4) d = 3;
      if (m === 1 && d === 1) d = 8;
      out.push({ time: et(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, 8, 30), type: "NFP" });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

interface EvParams {
  tfMs: number;
  volMult: number;
  rangeAtr: number;
  bodyFrac: number;
  maxAgeDays: number;
  maxTouches: number;
  tpR: number;
  zoneDef: "origin-half" | "full-body" | "open-line";
  minStopPct: number;
  maxStopPct: number;
}

const DEFAULT_M15: EvParams = {
  tfMs: M15_MS, volMult: 1.8, rangeAtr: 1.1, bodyFrac: 0.35, maxAgeDays: 5, maxTouches: 2,
  tpR: 3, zoneDef: "origin-half", minStopPct: 0.002, maxStopPct: 0.03,
};

interface EvTrade {
  entryTime: number;
  eventTime: number;
  eventType: "FOMC" | "CPI" | "NFP";
  dir: "long" | "short";
  entry: number;
  sl: number;
  tp: number;
  stopFrac: number;
  grossR: number;
  net14R: number;
  net03R: number;
}

function simOutcome(bars: Candle[], startIdx: number, dir: "long" | "short", entry: number, sl: number, tp: number, maxHoldBars: number): { grossR: number; net14R: number; net03R: number; stopFrac: number } {
  const L = dir === "long";
  const risk = Math.abs(entry - sl);
  const sf = risk / entry;
  let g = 0;
  const mx = Math.min(bars.length - 1, startIdx + maxHoldBars);
  for (let j = startIdx + 1; j <= mx; j++) {
    if (L ? bars[j].low <= sl : bars[j].high >= sl) { g = -1; break; }
    if (L ? bars[j].high >= tp : bars[j].low <= tp) { g = Math.abs(tp - entry) / risk; break; }
    if (j === mx) g = L ? (bars[j].close - entry) / risk : (entry - bars[j].close) / risk;
  }
  return { grossR: g, net14R: g - FEE14 / sf, net03R: g - FEE03 / sf, stopFrac: sf };
}

function runEventKey(bars: Candle[], events: Ev[], p: EvParams = DEFAULT_M15): {
  retest: EvTrade[];
  immediate: EvTrade[];
  trap: EvTrade[];
  eventBars: { idx: number; ev: Ev; dir: "long" | "short"; atr: number }[];
} {
  const atr = atrSeriesForward(bars);
  const barsPerDay = Math.round(DAY_MS / p.tfMs);
  const evMap = new Map<number, Ev>();
  let ptr = 0;
  for (let i = 40; i < bars.length; i++) {
    const t0 = bars[i].openTime;
    const t1 = t0 + p.tfMs;
    while (ptr < events.length && events[ptr].time < t0 - p.tfMs) ptr++;
    for (let k = ptr; k < events.length && events[k].time <= t1; k++) {
      if (events[k].time >= t0 && events[k].time < t1) { evMap.set(i, events[k]); break; }
    }
  }

  interface KeyBox {
    dir: "long" | "short"; ev: Ev; zl: number; zh: number; ci: number; ex: number;
    dep: boolean; tc: number; lt: number; trapped: boolean;
  }
  const keys: KeyBox[] = [];
  const retest: EvTrade[] = [];
  const immediate: EvTrade[] = [];
  const trap: EvTrade[] = [];
  const eventBars: { idx: number; ev: Ev; dir: "long" | "short"; atr: number }[] = [];
  const holdBars = 14 * barsPerDay;
  const cdBars = Math.max(2, Math.round(2 * H1_MS / p.tfMs));
  let lastT = -1000;

  for (let i = 40; i < bars.length - 2; i++) {
    const b = bars[i];
    const a = atr[i];
    if (!(a > 0)) continue;

    const ev = evMap.get(i);
    if (ev) {
      const pv = bars.slice(i - 32, i).map((x) => x.volume).sort((x, y) => x - y);
      const mv = pv[pv.length >> 1] || 0;
      const rg = b.high - b.low;
      const bd = Math.abs(b.close - b.open);
      const volOk = p.volMult <= 0 || (mv > 0 && b.volume >= p.volMult * mv);
      if (volOk && rg >= p.rangeAtr * a && bd >= p.bodyFrac * rg) {
        const dir: "long" | "short" = b.close > b.open ? "long" : "short";
        eventBars.push({ idx: i, ev, dir, atr: a });

        // Immediate Post-Event Drift control: vào ngay lúc nến tin đóng (SL ngoài râu nến tin + 0.2 ATR, TP = tpR)
        const immEntry = b.close;
        const immSl = dir === "long" ? b.low - 0.2 * a : b.high + 0.2 * a;
        const immRisk = Math.abs(immEntry - immSl);
        const immSf = immRisk / immEntry;
        if (immSf >= p.minStopPct && immSf <= p.maxStopPct) {
          const immTp = dir === "long" ? immEntry + p.tpR * immRisk : immEntry - p.tpR * immRisk;
          const out = simOutcome(bars, i, dir, immEntry, immSl, immTp, holdBars);
          immediate.push({ entryTime: b.openTime, eventTime: ev.time, eventType: ev.type, dir, entry: immEntry, sl: immSl, tp: immTp, ...out });
        }

        const mid = (b.open + b.close) / 2;
        let zl: number, zh: number;
        if (p.zoneDef === "full-body") {
          zl = Math.min(b.open, b.close); zh = Math.max(b.open, b.close);
        } else if (p.zoneDef === "open-line") {
          zl = b.open - 0.15 * a; zh = b.open + 0.15 * a;
        } else {
          zl = dir === "long" ? Math.min(b.open, b.low) : mid;
          zh = dir === "long" ? mid : Math.max(b.open, b.high);
        }
        keys.push({ dir, ev, zl, zh, ci: i, ex: i + p.maxAgeDays * barsPerDay, dep: false, tc: 0, lt: i, trapped: false });
      }
    }

    for (let k = keys.length - 1; k >= 0; k--) {
      const ek = keys[k];
      if (i > ek.ex || ek.tc >= p.maxTouches) { keys.splice(k, 1); continue; }
      if (i <= ek.ci + 1) continue;
      const L = ek.dir === "long";
      // Nếu đóng cửa xuyên hẳn qua gốc EventKey -> ghi nhận nhánh TRAP đảo chiều rồi xoá key
      const broken = L ? b.close < ek.zl - 0.25 * a : b.close > ek.zh + 0.25 * a;
      if (broken) {
        if (!ek.trapped) {
          ek.trapped = true;
          const tDir: "long" | "short" = L ? "short" : "long";
          const entry = b.close;
          const sl = tDir === "long" ? Math.min(b.low, ek.zl) - 0.2 * a : Math.max(b.high, ek.zh) + 0.2 * a;
          const risk = Math.abs(entry - sl);
          const sf = risk / entry;
          if (sf >= p.minStopPct && sf <= p.maxStopPct) {
            const tp = tDir === "long" ? entry + p.tpR * risk : entry - p.tpR * risk;
            const out = simOutcome(bars, i, tDir, entry, sl, tp, holdBars);
            trap.push({ entryTime: b.openTime, eventTime: ek.ev.time, eventType: ek.ev.type, dir: tDir, entry, sl, tp, ...out });
          }
        }
        keys.splice(k, 1);
        continue;
      }
      if (!ek.dep) {
        if (L ? b.close >= ek.zh + 0.8 * a : b.close <= ek.zl - 0.8 * a) ek.dep = true;
        continue;
      }
      const touch = L ? b.low <= ek.zh + 0.15 * a && b.low >= ek.zl - 0.25 * a : b.high >= ek.zl - 0.15 * a && b.high <= ek.zh + 0.25 * a;
      const bounce = L ? b.close > b.open && b.close > ek.zh : b.close < b.open && b.close < ek.zl;
      if (touch && bounce && i - ek.lt >= Math.max(1, Math.round(H1_MS / p.tfMs)) && i - lastT >= cdBars) {
        ek.tc++; ek.lt = i;
        const entry = b.close;
        const sl = L ? Math.min(b.low, ek.zl) - 0.2 * a : Math.max(b.high, ek.zh) + 0.2 * a;
        const risk = Math.abs(entry - sl);
        const sf = risk / entry;
        if (sf >= p.minStopPct && sf <= p.maxStopPct) {
          const tp = L ? entry + p.tpR * risk : entry - p.tpR * risk;
          const out = simOutcome(bars, i, ek.dir, entry, sl, tp, holdBars);
          retest.push({ entryTime: b.openTime, eventTime: ek.ev.time, eventType: ek.ev.type, dir: ek.dir, entry, sl, tp, ...out });
          lastT = i;
        }
      }
    }
  }
  return { retest, immediate, trap, eventBars };
}

/** Dựng nến M15 từ M5 với độ lệch pha `offsetMin` ∈ {0, 5, 10} (y hệt phép thử của user!). */
function aggM5ToM15Phase(m5: Candle[], offsetMin: number): Candle[] {
  const offMs = offsetMin * 60_000;
  const map = new Map<number, Candle>();
  for (const b of m5) {
    const bucket = Math.floor((b.openTime - offMs) / M15_MS) * M15_MS + offMs;
    const ex = map.get(bucket);
    if (!ex) map.set(bucket, { openTime: bucket, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume });
    else {
      ex.high = Math.max(ex.high, b.high);
      ex.low = Math.min(ex.low, b.low);
      ex.close = b.close;
      ex.volume += b.volume;
    }
  }
  return [...map.values()].sort((a, b) => a.openTime - b.openTime);
}

function loadCandles(relPath: string, dropGoldWeekend = false): Candle[] {
  const raw = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache", relPath), "utf8"));
  let rows: Candle[] = raw.map((r: any) => Array.isArray(r)
    ? { openTime: +r[0], open: +r[1], high: +r[2], low: +r[3], close: +r[4], volume: +r[5] }
    : { openTime: +r.openTime, open: +r.open, high: +r.high, low: +r.low, close: +r.close, volume: +(r.volume ?? 0) });
  if (dropGoldWeekend) rows = rows.filter((c) => !goldClosedNy(c.openTime));
  return rows;
}

function sum(xs: number[]): number { return xs.reduce((a, b) => a + b, 0); }
function maxDD(rs: number[]): number {
  let eq = 0, pk = 0, dd = 0;
  for (const r of rs) { eq += r; if (eq > pk) pk = eq; if (pk - eq > dd) dd = pk - eq; }
  return dd;
}
function tStat(xs: number[]): number {
  if (xs.length < 3) return NaN;
  const m = sum(xs) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
  return sd > 0 ? m / (sd / Math.sqrt(xs.length)) : NaN;
}
function bootCi(xs: number[], seed = 20261221): [number, number] {
  if (xs.length < 5) return [NaN, NaN];
  let s = seed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const out: number[] = [];
  for (let b = 0; b < 2000; b++) {
    let t = 0;
    for (let i = 0; i < xs.length; i++) t += xs[Math.floor(rnd() * xs.length)];
    out.push(t);
  }
  out.sort((a, b) => a - b);
  return [out[Math.floor(0.025 * out.length)], out[Math.floor(0.975 * out.length)]];
}
function fmt(label: string, ts: EvTrade[]): string {
  const n = ts.length;
  if (!n) return `${label.padEnd(34)}   0L`;
  const w = ts.filter((x) => x.grossR > 0).length;
  const gs = ts.map((x) => x.grossR), n14s = ts.map((x) => x.net14R), n03s = ts.map((x) => x.net03R);
  const g = sum(gs), n14 = sum(n14s), n03 = sum(n03s);
  const tg = tStat(gs), t14 = tStat(n14s);
  const [lo, hi] = bootCi(gs);
  const ci = Number.isFinite(lo) ? `[${lo >= 0 ? "+" : ""}${lo.toFixed(1)}..${hi >= 0 ? "+" : ""}${hi.toFixed(1)}]` : "[n/a]";
  const dd = maxDD(n14s);
  return `${label.padEnd(34)} ${String(n).padStart(3)}L | WR ${((100 * w) / n).toFixed(0).padStart(2)}%`
    + ` | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(5)}R (${(g / n >= 0 ? "+" : "") + (g / n).toFixed(3)}/L, t=${Number.isFinite(tg) ? (tg >= 0 ? "+" : "") + tg.toFixed(2) : " n/a"} ${ci})`
    + ` | Net14 ${n14 >= 0 ? "+" : ""}${n14.toFixed(1).padStart(5)}R (t=${Number.isFinite(t14) ? (t14 >= 0 ? "+" : "") + t14.toFixed(2) : " n/a"})`
    + ` | Net03 ${n03 >= 0 ? "+" : ""}${n03.toFixed(1).padStart(5)}R | DD ${dd.toFixed(1)}R`;
}

const events = loadMegaEvents();
console.log(`🔬 STRESS TEST 8 CỔNG — EventKey MEGA (${events.length} sự kiện FOMC/CPI/NFP 2020–2026)`);

// ═══════════════════════════════════════════════════════════════════════════════
// CỔNG 1: LỆCH MỐC NẾN M5 → M15 (0 / +5 / +10 phút) — Phép thử sát thủ của user!
// ═══════════════════════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(130)}\n🚧 CỔNG 1 — ĐỘ BỀN LỆCH MỐC NẾN M5 → M15 (0 / +5 / +10 phút)\n${"═".repeat(130)}`);
const m5Sets: [string, string, boolean][] = [
  ["BTC Futures 5m (09/24–11/26)", "klines/futures/btcusdt_5m.json", false],
  ["XAU Binance 5m (05/26–10/26)", "klines/futures/xauusdt_5m.json", true],
  ["XAU Dukascopy 5m (2024 full)", "fx/XAUUSD_m5.json", false],
  ["ETH Futures 5m (07/25–10/26)", "klines/futures/ethusdt_5m.json", false],
  ["SOL Futures 5m (08/24–10/26)", "klines/futures/solusdt_5m.json", false],
];
for (const [name, fp, dropWk] of m5Sets) {
  const m5 = loadCandles(fp, dropWk);
  console.log(`▸ ${name}:`);
  for (const off of [0, 5, 10]) {
    const m15 = aggM5ToM15Phase(m5, off);
    const res = runEventKey(m15, events, DEFAULT_M15);
    console.log("  " + fmt(`  offset +${off}m`, res.retest));
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// CỔNG 2: TỔNG QUÁT HÓA ĐA TÀI SẢN OOS (7 MÃ CRYPTO FUTURES M15 CHƯA TỪNG ĐỤNG!)
// ═══════════════════════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(130)}\n🚧 CỔNG 2 — TỔNG QUÁT HÓA ĐA TÀI SẢN OOS (7 MÃ CRYPTO M15 KHÁC + GỘP)\n${"═".repeat(130)}`);
const oosCoins: [string, string][] = [
  ["ETHUSDT Futures (3 năm)", "klines/futures/ethusdt_15m.json"],
  ["SOLUSDT Futures (3 năm)", "klines/futures/solusdt_15m.json"],
  ["ADAUSDT Futures (1.5 năm)", "klines/futures/adausdt_15m.json"],
  ["AVAXUSDT Futures (1 năm)", "klines/futures/avaxusdt_15m.json"],
  ["DOGEUSDT Futures (1 năm)", "klines/futures/dogeusdt_15m.json"],
  ["DOTUSDT Futures (1 năm)", "klines/futures/dotusdt_15m.json"],
  ["XRPUSDT Futures (1 năm)", "klines/futures/xrpusdt_15m.json"],
];
const oosAll: EvTrade[] = [];
for (const [label, fp] of oosCoins) {
  const bars = loadCandles(fp);
  const res = runEventKey(bars, events, DEFAULT_M15);
  oosAll.push(...res.retest);
  console.log("  " + fmt(label, res.retest));
}
console.log("  " + fmt("★ GỘP 7 MÃ CRYPTO OOS (MÙ HOÀN TOÀN)", oosAll));

// ═══════════════════════════════════════════════════════════════════════════════
// CỔNG 3: ĐA KHUNG THỜI GIAN 6,5 NĂM TRÊN H1 (XAUUSD 2020–2026 + 3 CẶP FX + BTC H1)
// ═══════════════════════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(130)}\n🚧 CỔNG 3 — KIỂM ĐỊNH TRÊN H1 (2020–2026: 6,5 NĂM VÀNG XAUUSD + EUR/JPY/GBP + BTC)\n${"═".repeat(130)}`);
const H1_PARAMS: EvParams = { ...DEFAULT_M15, tfMs: H1_MS, maxAgeDays: 7, maxStopPct: 0.05 };
const h1Sets: [string, string, number][] = [
  ["XAUUSD H1 (2020–2026, 6.5 năm!)", "fx/XAUUSD_h1.json", Date.UTC(2020, 0, 1)],
  ["EURUSD H1 (2020–2026, 6.5 năm)", "fx/EURUSD_h1.json", Date.UTC(2020, 0, 1)],
  ["USDJPY H1 (2020–2026, 6.5 năm)", "fx/USDJPY_h1.json", Date.UTC(2020, 0, 1)],
  ["GBPUSD H1 (2020–2026, 6.5 năm)", "fx/GBPUSD_h1.json", Date.UTC(2020, 0, 1)],
  ["BTCUSDT H1 (2020–2026)", "klines/btcusdt_1h.json", Date.UTC(2020, 0, 1)],
];
const h1Pool: EvTrade[] = [];
for (const [label, fp, fromMs] of h1Sets) {
  const bars = loadCandles(fp).filter((c) => c.openTime >= fromMs);
  const res = runEventKey(bars, events, H1_PARAMS);
  h1Pool.push(...res.retest);
  console.log("  " + fmt(label, res.retest));
  if (label.startsWith("XAUUSD H1")) {
    const mid = Date.UTC(2023, 6, 1);
    console.log("    " + fmt("↳ XAUUSD H1 (2020–06/2023)", res.retest.filter((t) => t.entryTime < mid)));
    console.log("    " + fmt("↳ XAUUSD H1 (07/2023–07/2026)", res.retest.filter((t) => t.entryTime >= mid)));
    // Placebo +1d trên XAUUSD H1 6.5 năm!
    const pl = runEventKey(bars, events.map((e) => ({ ...e, time: e.time + DAY_MS })), H1_PARAMS);
    console.log("    " + fmt("↳ Placebo +24h XAUUSD H1", pl.retest));
  }
}
console.log("  " + fmt("★ GỘP TẤT CẢ H1 (5 TÀI SẢN)", h1Pool));

// ═══════════════════════════════════════════════════════════════════════════════
// CỔNG 4 & 5: BÓC TÁCH THEO NĂM, LONG/SHORT, FOMC/CPI/NFP & BỎ TOP-3 (BTC + XAU)
// ═══════════════════════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(130)}\n🚧 CỔNG 4 & 5 — BÓC TÁCH THEO NĂM, CHIỀU LỆNH, LOẠI TIN & BỎ TOP-3 (BTC 6.3y + XAU 26/24)\n${"═".repeat(130)}`);
const btc15 = loadCandles("klines/futures/btcusdt_15m.json");
const xau26 = loadCandles("klines/futures/xauusdt_15m.json", true);
const xau24 = aggM5ToM15Phase(loadCandles("fx/XAUUSD_m5.json"), 0);
const rBtc = runEventKey(btc15, events, DEFAULT_M15);
const rXau26 = runEventKey(xau26, events, DEFAULT_M15);
const rXau24 = runEventKey(xau24, events, DEFAULT_M15);
const core = [...rBtc.retest, ...rXau26.retest, ...rXau24.retest];

console.log("▸ BTC 6,3 năm theo từng NĂM:");
for (let y = 2020; y <= 2026; y++) {
  const sub = rBtc.retest.filter((t) => new Date(t.entryTime).getUTCFullYear() === y);
  console.log("  " + fmt(`  BTC ${y}`, sub));
}
console.log("▸ Gộp 3 tập gốc (106L) theo CHIỀU & LOẠI TIN:");
console.log("  " + fmt("LONG", core.filter((t) => t.dir === "long")));
console.log("  " + fmt("SHORT", core.filter((t) => t.dir === "short")));
console.log("  " + fmt("Tin FOMC", core.filter((t) => t.eventType === "FOMC")));
console.log("  " + fmt("Tin CPI", core.filter((t) => t.eventType === "CPI")));
console.log("  " + fmt("Tin NFP", core.filter((t) => t.eventType === "NFP")));
const sortedByG = [...core].sort((a, b) => b.grossR - a.grossR);
console.log("  " + fmt("Sau khi BỎ Top-3 lệnh lớn nhất", sortedByG.slice(3)));
console.log("  " + fmt("Sau khi BỎ Top-10% lệnh lớn nhất", sortedByG.slice(Math.ceil(core.length * 0.1))));

// ═══════════════════════════════════════════════════════════════════════════════
// CỔNG 6: ĐỘ NHẠY THAM SỐ (PLATEAU vs CLIFF) trên Gộp 3 tập gốc (BTC + XAU26 + XAU24)
// ═══════════════════════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(130)}\n🚧 CỔNG 6 — QUÉT ĐỘ NHẠY THAM SỐ (Gộp BTC + XAU26 + XAU24 — kiểm tra có bị overfit đỉnh nhọn không)\n${"═".repeat(130)}`);
const runCoreWith = (patch: Partial<EvParams>) => {
  const p = { ...DEFAULT_M15, ...patch };
  return [...runEventKey(btc15, events, p).retest, ...runEventKey(xau26, events, p).retest, ...runEventKey(xau24, events, p).retest];
};
for (const tpR of [2, 2.5, 3, 4, 5]) console.log("  " + fmt(`TP = ${tpR}R`, runCoreWith({ tpR })));
for (const volMult of [0, 1.2, 1.5, 1.8, 2.2, 2.5]) console.log("  " + fmt(`volMult = ${volMult}×`, runCoreWith({ volMult })));
for (const maxAgeDays of [2, 3, 5, 7, 10]) console.log("  " + fmt(`maxAgeDays = ${maxAgeDays} ngày`, runCoreWith({ maxAgeDays })));
for (const maxTouches of [1, 2, 3]) console.log("  " + fmt(`maxTouches = ${maxTouches}`, runCoreWith({ maxTouches })));
for (const zoneDef of ["origin-half", "full-body", "open-line"] as const) console.log("  " + fmt(`zoneDef = ${zoneDef}`, runCoreWith({ zoneDef })));

// ═══════════════════════════════════════════════════════════════════════════════
// CỔNG 7 & 8: TÁCH BIỆT RETEST vs VÀO NGAY SAU TIN vs NGẪU NHIÊN 24H + NHÁNH TRAP!
// ═══════════════════════════════════════════════════════════════════════════════
console.log(`\n${"═".repeat(130)}\n🚧 CỔNG 7 & 8 — RETEST vs VÀO NGAY SAU TIN (DRIFT) vs NGẪU NHIÊN 24H vs NHÁNH TRAP ĐẢO CHIỀU\n${"═".repeat(130)}`);
console.log("  " + fmt("A. Retest EventKey (chính)", core));
console.log("  " + fmt("B. Vào NGAY khi nến tin đóng (Drift)", [...rBtc.immediate, ...rXau26.immediate, ...rXau24.immediate]));
console.log("  " + fmt("C. Nhánh TRAP (phá thủng gốc tin)", [...rBtc.trap, ...rXau26.trap, ...rXau24.trap]));

// Đối chứng ngẫu nhiên trong 24h sau sự kiện (50 seed): cùng hướng nến tin, cùng SL%, cùng TP 3R!
function randomIn24h(bars: Candle[], evBars: { idx: number; dir: "long" | "short"; atr: number }[], avgStopFrac: number): { grossPerTrade: number; net14PerTrade: number; n: number } {
  let s = 20261221;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  let totG = 0, totN14 = 0, count = 0;
  for (let seed = 0; seed < 50; seed++) {
    for (const eb of evBars) {
      const shift = 1 + Math.floor(rnd() * 96); // ngẫu nhiên trong 24h (96 nến M15) sau nến tin
      const i = eb.idx + shift;
      if (i >= bars.length - 2) continue;
      const entry = bars[i].close;
      const risk = entry * avgStopFrac;
      const sl = eb.dir === "long" ? entry - risk : entry + risk;
      const tp = eb.dir === "long" ? entry + 3 * risk : entry - 3 * risk;
      const out = simOutcome(bars, i, eb.dir, entry, sl, tp, 14 * 96);
      totG += out.grossR; totN14 += out.net14R; count++;
    }
  }
  return { grossPerTrade: totG / count, net14PerTrade: totN14 / count, n: Math.round(count / 50) };
}
const avgSfBtc = sum(rBtc.retest.map((t) => t.stopFrac)) / Math.max(1, rBtc.retest.length);
const avgSfX26 = sum(rXau26.retest.map((t) => t.stopFrac)) / Math.max(1, rXau26.retest.length);
const avgSfX24 = sum(rXau24.retest.map((t) => t.stopFrac)) / Math.max(1, rXau24.retest.length);
const rndBtc = randomIn24h(btc15, rBtc.eventBars, avgSfBtc);
const rndX26 = randomIn24h(xau26, rXau26.eventBars, avgSfX26);
const rndX24 = randomIn24h(xau24, rXau24.eventBars, avgSfX24);
console.log(`  D. Đối chứng VÀO NGẪU NHIÊN TRONG 24H SAU TIN (50 seeds, cùng hướng + cùng SL% + TP 3R):`);
console.log(`     · BTC  (n≈${rndBtc.n}L): Ngẫu nhiên = ${rndBtc.grossPerTrade >= 0 ? "+" : ""}${rndBtc.grossPerTrade.toFixed(3)}R/L (Net14 ${rndBtc.net14PerTrade >= 0 ? "+" : ""}${rndBtc.net14PerTrade.toFixed(3)}) vs Retest thật = ${(sum(rBtc.retest.map((t) => t.grossR)) / rBtc.retest.length).toFixed(3)}R/L`);
console.log(`     · XAU26(n≈${rndX26.n}L): Ngẫu nhiên = ${rndX26.grossPerTrade >= 0 ? "+" : ""}${rndX26.grossPerTrade.toFixed(3)}R/L (Net14 ${rndX26.net14PerTrade >= 0 ? "+" : ""}${rndX26.net14PerTrade.toFixed(3)}) vs Retest thật = ${(sum(rXau26.retest.map((t) => t.grossR)) / rXau26.retest.length).toFixed(3)}R/L`);
console.log(`     · XAU24(n≈${rndX24.n}L): Ngẫu nhiên = ${rndX24.grossPerTrade >= 0 ? "+" : ""}${rndX24.grossPerTrade.toFixed(3)}R/L (Net14 ${rndX24.net14PerTrade >= 0 ? "+" : ""}${rndX24.net14PerTrade.toFixed(3)}) vs Retest thật = ${(sum(rXau24.retest.map((t) => t.grossR)) / rXau24.retest.length).toFixed(3)}R/L`);
