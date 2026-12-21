/**
 * scripts/exp-fxdream-macro-events.ts — Kiểm chứng ZERO-LOOKAHEAD giả thuyết "Bản Full KeyVolume"
 * từ #25 (e0wlpP4cwhI), #44 (d6gIr1hAj5I) và #48 (l04S1j0ATd0) trên dữ liệu thật 2020–2026:
 *
 *   Dữ liệu khách quan đã nạp (.cache/macro/, .cache/fx/, .cache/funding8h/):
 *     1. Lịch công bố dữ liệu kinh tế Mỹ Tier-1 chính thức 2020–2026 (giờ UTC chuẩn, tính đúng DST Mỹ):
 *        - FOMC (62 kỳ họp chính thức từ federalreserve.gov, 14:00 ET)
 *        - US CPI (83 kỳ công bố chính thức từ BLS 2020–2026, 08:30 ET)
 *        - US NFP (Thứ 6 đầu tháng, 08:30 ET, xử lý ngày lễ Jul 4 / Jan 1)
 *        - Weekly Initial Jobless Claims (mỗi Thứ 5, 08:30 ET) & ISM PMI (ngày làm việc đầu tháng, 10:00 ET)
 *     2. Rổ DXY chính thức hàng ngày (ECB/Frankfurter 2019–2026, đúng công thức ICE 6 đồng tiền: EUR 57.6%, JPY 13.6%, GBP 11.9%, CAD 9.1%, SEK 4.2%, CHF 3.6%).
 *     3. Đường cong lợi suất Trái phiếu Mỹ hàng ngày chính thức từ home.treasury.gov (2020–2026: US3M, US2Y, US10Y).
 *     4. Lãi suất liên ngân hàng hàng tháng các NHTW lớn (.cache/fx/rates.json: USD, EUR, JPY, GBP — trễ 1 tháng).
 *     5. Funding 8h thực tế của BTCUSDT (.cache/funding8h/btcusdt.json).
 *
 *   4 Thí nghiệm kiểm định (trên BTCUSDT 6,3 năm, XAUUSDT Binance 2026, XAUUSD Dukascopy 2024):
 *     A. Event-Anchored KeyVolume (#44/#25) vs Key Volume ngẫu nhiên 24/7 (trên cả lệnh gốc lẫn engine thuần Event-Key).
 *     B. Tác động của Macro Regime (#25/#48: DXY + US2Y + Độ dốc chênh lệch lãi suất NHTW) lên cả `key-volume.ts` lẫn `h4-trend.ts`.
 *     C. "Bản Full 5 lớp" (#25): Macro thuận + Chuỗi Daily #39 thuận + Key tươi (Phát 1–2 #35) + SL Dương LL1 (#37).
 *     D. Chi phí vốn Funding 8h (#48) trên BTC.
 *
 * Chạy: ./node_modules/.bin/ts-node --transpile-only scripts/exp-fxdream-macro-events.ts
 */

import fs from "fs";
import path from "path";
import { Candle, TF_MS } from "../types";
import { goldClosedNy } from "../market-hours";
import { atrSeriesForward, keyVolumeParamsFor, runKeyVolume, KeyVolumeTrade } from "../key-volume";
import { analyzeDailyOhlcState, buildCompletedDailyCandles, countKeyTouches, positiveStopPrice } from "../fxdream-context";
import { H4_TREND_CONFIG, runH4Trend } from "../h4-trend";

const M15_MS = TF_MS["15m"];
const DAY_MS = TF_MS["1d"];
const FEE_RT_BINANCE = 0.0014;
const FEE_RT_FXRAW = 0.0003;

// ── 1. Xử lý DST Mỹ (America/New_York) để đổi 08:30 ET / 10:00 ET / 14:00 ET sang UTC chính xác ──
function isUsDst(year: number, month: number, day: number): boolean {
  // US DST: 2nd Sunday of March to 1st Sunday of November
  if (month < 3 || month > 11) return false;
  if (month > 3 && month < 11) return true;
  if (month === 3) {
    const firstDow = new Date(Date.UTC(year, 2, 1)).getUTCDay();
    const secondSun = 1 + ((7 - firstDow) % 7) + 7;
    return day >= secondSun;
  }
  const firstDow = new Date(Date.UTC(year, 10, 1)).getUTCDay();
  const firstSun = 1 + ((7 - firstDow) % 7);
  return day < firstSun;
}

function etToUtcMs(dateStr: string, hourEt: number, minEt: number): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  const offsetHours = isUsDst(y, m, d) ? 4 : 5;
  return Date.UTC(y, m - 1, d, hourEt + offsetHours, minEt, 0, 0);
}

// 83 ngày công bố US CPI chính thức của BLS (2020–2026), 08:30 ET
const OFFICIAL_CPI_DATES: string[] = [
  // 2020
  "2020-01-14","2020-02-12","2020-03-11","2020-04-10","2020-05-12","2020-06-10",
  "2020-07-14","2020-08-12","2020-09-11","2020-10-13","2020-11-12","2020-12-10",
  // 2021
  "2021-01-13","2021-02-10","2021-03-10","2021-04-13","2021-05-12","2021-06-10",
  "2021-07-13","2021-08-11","2021-09-14","2021-10-13","2021-11-10","2021-12-10",
  // 2022
  "2022-01-12","2022-02-10","2022-03-10","2022-04-12","2022-05-11","2022-06-10",
  "2022-07-13","2022-08-10","2022-09-13","2022-10-13","2022-11-10","2022-12-13",
  // 2023
  "2023-01-12","2023-02-14","2023-03-14","2023-04-12","2023-05-10","2023-06-13",
  "2023-07-12","2023-08-10","2023-09-13","2023-10-12","2023-11-14","2023-12-12",
  // 2024
  "2024-01-11","2024-02-13","2024-03-12","2024-04-10","2024-05-15","2024-06-12",
  "2024-07-11","2024-08-14","2024-09-11","2024-10-10","2024-11-13","2024-12-11",
  // 2025 (Oct 2025 shutdown -> Sep CPI dời sang Oct 24, Nov CPI Dec 18)
  "2025-01-15","2025-02-12","2025-03-12","2025-04-10","2025-05-15","2025-06-18",
  "2025-07-15","2025-08-13","2025-09-10","2025-10-24","2025-12-18",
  // 2026
  "2026-01-13","2026-02-13","2026-03-11","2026-04-10","2026-05-12","2026-06-10",
  "2026-07-14","2026-08-12","2026-09-11","2026-10-14","2026-11-10","2026-12-10",
];

interface MacroEvent {
  time: number;
  type: "FOMC" | "CPI" | "NFP" | "CLAIMS" | "ISM";
  tier: "mega" | "tier1";
}

function buildUsEventCalendar(): MacroEvent[] {
  const events: MacroEvent[] = [];
  const fomcDates: string[] = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/macro/fomc_dates.json"), "utf8"));
  for (const d of fomcDates) events.push({ time: etToUtcMs(d, 14, 0), type: "FOMC", tier: "mega" });
  for (const d of OFFICIAL_CPI_DATES) events.push({ time: etToUtcMs(d, 8, 30), type: "CPI", tier: "mega" });

  // NFP (Thứ 6 đầu tháng, 08:30 ET; nếu rơi vào 01/01 hoặc 04/07 thì dời sang Thứ 6 tuần sau / Thứ 5 03/07)
  // ISM PMI (ngày làm việc đầu tháng, 10:00 ET)
  for (let y = 2020; y <= 2026; y++) {
    for (let m = 1; m <= 12; m++) {
      // NFP: first Friday
      let nfpDay = 1;
      while (new Date(Date.UTC(y, m - 1, nfpDay)).getUTCDay() !== 5) nfpDay++;
      if (m === 7 && nfpDay === 4) nfpDay = 3; // July 4 holiday -> Thursday Jul 3
      if (m === 1 && nfpDay === 1) nfpDay = 8; // New Year's Day -> Jan 8
      events.push({ time: etToUtcMs(`${y}-${String(m).padStart(2, "0")}-${String(nfpDay).padStart(2, "0")}`, 8, 30), type: "NFP", tier: "mega" });

      // ISM PMI: first Mon-Fri (skip Jan 1 / Jul 4)
      let ismDay = 1;
      while (true) {
        const dow = new Date(Date.UTC(y, m - 1, ismDay)).getUTCDay();
        const isHol = (m === 1 && ismDay === 1) || (m === 7 && ismDay === 4);
        if (dow >= 1 && dow <= 5 && !isHol) break;
        ismDay++;
      }
      events.push({ time: etToUtcMs(`${y}-${String(m).padStart(2, "0")}-${String(ismDay).padStart(2, "0")}`, 10, 0), type: "ISM", tier: "tier1" });
    }
  }

  // Weekly Initial Jobless Claims (mỗi Thứ 5 2020–2026, 08:30 ET)
  const start = Date.UTC(2020, 0, 2);
  const end = Date.UTC(2026, 11, 20);
  for (let t = start; t <= end; t += DAY_MS) {
    const dt = new Date(t);
    if (dt.getUTCDay() === 4) {
      const ds = dt.toISOString().slice(0, 10);
      events.push({ time: etToUtcMs(ds, 8, 30), type: "CLAIMS", tier: "tier1" });
    }
  }
  events.sort((a, b) => a.time - b.time);
  return events;
}

// ── 2. Bộ dữ liệu Vĩ mô Hàng ngày ZERO-LOOKAHEAD (DXY + US2Y/US10Y + CB Rate Slope + Funding) ──
interface DailyMacroRow {
  date: string;
  ts: number; // 00:00 UTC của ngày công bố xong (chỉ dùng cho các ngày SAU date!)
  dxy: number;
  us3m?: number;
  us2y?: number;
  us10y?: number;
}

interface MacroSnapshot {
  dxyRet20: number | null;     // >0 USD tăng, <0 USD yếu
  us2yChg20: number | null;    // >0 Fed diều hâu, <0 Fed bồ câu
  us10yChg20: number | null;
  cbSlopeDiff: number | null;  // ΔUSD_3m - ΔDXY_Basket_3m (>0 USD thắt chặt tương đối, <0 USD nới lỏng tương đối)
  /** +1..+3: Đuôi gió Vĩ mô cho LONG BTC/XAU (USD yếu / Fed mềm); -1..-3: Đuôi gió SHORT */
  riskTailwindScore: number;
}

class MacroStore {
  private readonly rows: DailyMacroRow[] = [];
  private readonly rates: Record<string, Record<string, number>> = {};
  private readonly funding: { time: number; rate: number }[] = [];

  constructor() {
    // 1. ICE DXY từ Frankfurter ECB daily FX
    const fxJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/macro/dxy_basket_fx.json"), "utf8"));
    const fxRates = fxJson.rates as Record<string, Record<string, number>>;

    // 2. Official US Treasury Yields 2020..2026
    const ustByDate = new Map<string, { us3m?: number; us2y?: number; us10y?: number }>();
    for (let yr = 2020; yr <= 2026; yr++) {
      const fp = path.join(process.cwd(), `.cache/macro/ust_${yr}.csv`);
      if (!fs.existsSync(fp)) continue;
      const lines = fs.readFileSync(fp, "utf8").trim().split(/\r?\n/);
      const hdr = lines[0].split(",").map((s) => s.replace(/"/g, "").trim());
      const i3m = hdr.indexOf("3 Mo");
      const i2y = hdr.indexOf("2 Yr");
      const i10y = hdr.indexOf("10 Yr");
      for (const line of lines.slice(1)) {
        const cols = line.split(",");
        const [mm, dd, yyyy] = cols[0].split("/");
        if (!yyyy) continue;
        const iso = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
        const v3m = i3m >= 0 ? parseFloat(cols[i3m]) : NaN;
        const v2y = i2y >= 0 ? parseFloat(cols[i2y]) : NaN;
        const v10y = i10y >= 0 ? parseFloat(cols[i10y]) : NaN;
        ustByDate.set(iso, {
          us3m: Number.isFinite(v3m) ? v3m : undefined,
          us2y: Number.isFinite(v2y) ? v2y : undefined,
          us10y: Number.isFinite(v10y) ? v10y : undefined,
        });
      }
    }

    const dates = [...new Set([...Object.keys(fxRates), ...ustByDate.keys()])].sort();
    let lastDxy = NaN;
    let last3m: number | undefined;
    let last2y: number | undefined;
    let last10y: number | undefined;
    for (const d of dates) {
      const r = fxRates[d];
      if (r && r.EUR && r.JPY && r.GBP && r.CAD && r.SEK && r.CHF) {
        lastDxy = 50.14348112 * (r.EUR ** 0.576) * (r.JPY ** 0.136) * (r.GBP ** 0.119) * (r.CAD ** 0.091) * (r.SEK ** 0.042) * (r.CHF ** 0.036);
      }
      const u = ustByDate.get(d);
      if (u?.us3m !== undefined) last3m = u.us3m;
      if (u?.us2y !== undefined) last2y = u.us2y;
      if (u?.us10y !== undefined) last10y = u.us10y;
      if (Number.isFinite(lastDxy)) {
        this.rows.push({ date: d, ts: Date.parse(d + "T00:00:00Z"), dxy: lastDxy, us3m: last3m, us2y: last2y, us10y: last10y });
      }
    }

    // 3. Monthly CB interbank rates (.cache/fx/rates.json)
    this.rates = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/fx/rates.json"), "utf8"));

    // 4. BTC 8h funding history
    const fPath = path.join(process.cwd(), ".cache/funding8h/btcusdt.json");
    if (fs.existsSync(fPath)) {
      this.funding = JSON.parse(fs.readFileSync(fPath, "utf8"));
    }
  }

  /** Trả trạng thái vĩ mô biết ĐƯỢC trước ngày `ms` (trễ tối thiểu 1 ngày làm việc — ZERO LOOKAHEAD). */
  snapshotBefore(ms: number): MacroSnapshot {
    const curDay = Math.floor(ms / DAY_MS) * DAY_MS;
    // Binary search for last row with row.ts < curDay
    let lo = 0;
    let hi = this.rows.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.rows[mid].ts < curDay) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (idx < 20) return { dxyRet20: null, us2yChg20: null, us10yChg20: null, cbSlopeDiff: null, riskTailwindScore: 0 };
    const rNow = this.rows[idx];
    const rPrev = this.rows[idx - 20];
    const dxyRet20 = (rNow.dxy - rPrev.dxy) / rPrev.dxy;
    const us2yChg20 = rNow.us2y != null && rPrev.us2y != null ? rNow.us2y - rPrev.us2y : null;
    const us10yChg20 = rNow.us10y != null && rPrev.us10y != null ? rNow.us10y - rPrev.us10y : null;

    // Độ dốc lãi suất NHTW trễ 1 tháng vs 4 tháng trước (DXY weighted: EUR 57.6%, JPY 13.6%, GBP 11.9%)
    const monthOf = (offsetMonths: number) => {
      const dt = new Date(curDay);
      dt.setUTCMonth(dt.getUTCMonth() - offsetMonths);
      return dt.toISOString().slice(0, 7);
    };
    const m1 = monthOf(1);
    const m4 = monthOf(4);
    const getRate = (ccy: string, m: string) => this.rates[ccy]?.[m];
    let cbSlopeDiff: number | null = null;
    const usd1 = getRate("USD", m1), usd4 = getRate("USD", m4);
    const eur1 = getRate("EUR", m1), eur4 = getRate("EUR", m4);
    const jpy1 = getRate("JPY", m1), jpy4 = getRate("JPY", m4);
    const gbp1 = getRate("GBP", m1), gbp4 = getRate("GBP", m4);
    if (usd1 != null && usd4 != null && eur1 != null && eur4 != null && jpy1 != null && jpy4 != null && gbp1 != null && gbp4 != null) {
      const dUsd = usd1 - usd4;
      const dBasket = (0.576 * (eur1 - eur4) + 0.136 * (jpy1 - jpy4) + 0.119 * (gbp1 - gbp4)) / (0.576 + 0.136 + 0.119);
      cbSlopeDiff = dUsd - dBasket;
    }

    let score = 0;
    if (dxyRet20 < -0.004) score += 1;
    else if (dxyRet20 > 0.004) score -= 1;
    if (us2yChg20 != null) {
      if (us2yChg20 < -0.08) score += 1;
      else if (us2yChg20 > 0.08) score -= 1;
    }
    if (cbSlopeDiff != null) {
      if (cbSlopeDiff < -0.1) score += 1;
      else if (cbSlopeDiff > 0.1) score -= 1;
    }
    return { dxyRet20, us2yChg20, us10yChg20, cbSlopeDiff, riskTailwindScore: score };
  }

  /** Funding 8h trung bình 7 ngày (21 kỳ) trước thời điểm `ms` (BTC perp cost of capital, #48). */
  btcAvgFunding7d(ms: number): number | null {
    if (!this.funding.length) return null;
    let lo = 0, hi = this.funding.length - 1, idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.funding[mid].time < ms) { idx = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (idx < 21) return null;
    let s = 0;
    for (let k = idx - 20; k <= idx; k++) s += this.funding[k].rate;
    return s / 21;
  }
}

// ── 3. Tiện ích thống kê & mô phỏng ──
interface SimTrade {
  entryTime: number;
  dir: "long" | "short";
  grossR: number;
  net14R: number;
  net03R: number;
}

function sum(xs: number[]): number { return xs.reduce((a, b) => a + b, 0); }

function bootstrapCi(xs: number[], seed = 20261221): [number, number] {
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

function fmtStats(label: string, ts: SimTrade[]): string {
  const n = ts.length;
  if (!n) return `${label.padEnd(36)}    0 lệnh`;
  const wins = ts.filter((t) => t.grossR > 0).length;
  const g = sum(ts.map((t) => t.grossR));
  const n14 = sum(ts.map((t) => t.net14R));
  const n03 = sum(ts.map((t) => t.net03R));
  const [lo, hi] = bootstrapCi(ts.map((t) => t.grossR));
  const ci = Number.isFinite(lo) ? `[${lo >= 0 ? "+" : ""}${lo.toFixed(1)}..${hi >= 0 ? "+" : ""}${hi.toFixed(1)}]` : "[n/a]";
  return `${label.padEnd(36)} ${String(n).padStart(4)}L | WR ${((100 * wins) / n).toFixed(0).padStart(2)}%`
    + ` | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(6)}R (${(g / n >= 0 ? "+" : "") + (g / n).toFixed(3)}/L ${ci})`
    + ` | Net14 ${n14 >= 0 ? "+" : ""}${n14.toFixed(1).padStart(6)}R`
    + ` | Net03 ${n03 >= 0 ? "+" : ""}${n03.toFixed(1).padStart(6)}R`;
}

/** Mô phỏng 1 lệnh với chế độ SL Dương LL1 + 50% TP1 (#37) hoặc Fixed. */
function replayTrade(bars: Candle[], entryIdx: number, dir: "long" | "short", entry: number, slInit: number, tp: number, mode: "fixed" | "sl-duong"): SimTrade {
  const long = dir === "long";
  const risk = Math.abs(entry - slInit);
  const stopFrac = risk / entry;
  let sl = slInit;
  let rem = 1.0;
  let grossR = 0;
  let partialDone = false;
  let slLocked = false;
  const tp1 = long ? entry + 1.5 * risk : entry - 1.5 * risk;
  const hasTp1 = mode === "sl-duong" && (long ? tp > tp1 : tp < tp1);
  let refExt = long ? -Infinity : Infinity;
  for (let k = Math.max(0, entryIdx - 8); k <= entryIdx; k++) {
    refExt = long ? Math.max(refExt, bars[k].high) : Math.min(refExt, bars[k].low);
  }
  const maxI = Math.min(bars.length - 1, entryIdx + 14 * 96);
  let closed = false;
  for (let i = entryIdx + 1; i <= maxI; i++) {
    const b = bars[i];
    if (long ? b.low <= sl : b.high >= sl) {
      grossR += rem * (long ? (sl - entry) / risk : (entry - sl) / risk);
      closed = true;
      break;
    }
    if (hasTp1 && !partialDone && (long ? b.high >= tp1 : b.low <= tp1)) {
      grossR += 0.5 * 1.5;
      rem = 0.5;
      partialDone = true;
      const psl = positiveStopPrice(entry, dir);
      if (long ? psl > sl && psl < b.close : psl < sl && psl > b.close) { sl = psl; slLocked = true; }
    }
    if (long ? b.high >= tp : b.low <= tp) {
      grossR += rem * (Math.abs(tp - entry) / risk);
      closed = true;
      break;
    }
    if (mode === "sl-duong" && !slLocked) {
      const broke = long ? b.close > refExt : b.close < refExt;
      const curR = long ? (b.close - entry) / risk : (entry - b.close) / risk;
      if (broke && curR >= 0.5) {
        const psl = positiveStopPrice(entry, dir);
        if (long ? psl > sl && psl < b.close : psl < sl && psl > b.close) { sl = psl; slLocked = true; }
      }
    }
  }
  if (!closed) {
    const c = bars[maxI].close;
    grossR += rem * (long ? (c - entry) / risk : (entry - c) / risk);
  }
  return {
    entryTime: bars[entryIdx].openTime,
    dir,
    grossR,
    net14R: grossR - FEE_RT_BINANCE / stopFrac,
    net03R: grossR - FEE_RT_FXRAW / stopFrac,
  };
}

/**
 * ENGINE ĐỘC LẬP THUẦN EVENT-ANCHORED KEYVOLUME (#44 + #25):
 *   - CHỈ đánh dấu Key Volume ở đúng nến M15 trùng thời điểm công bố tin Mỹ (FOMC, CPI, NFP, Claims, ISM; trong ±15p)
 *     kèm đột biến volume >= 1.8× trung vị 32 nến trước & biên độ nến >= 1.2× ATR.
 *   - Hướng Event Key = hướng đóng nến sự kiện (xanh -> LONG support; đỏ -> SHORT resistance).
 *   - Trong 5 ngày tiếp theo (480 nến), khi giá rời khỏi Event Key >= 1.0 ATR rồi quay lại chạm vùng Event Key
 *     (lần chạm 1–2 = tươi!) và đóng nến M15 bật ra thuận hướng Event Key -> vào lệnh MARKET!
 *   - SL ngoài râu nến bật / mép ngược vùng Event Key (đệm 0.2 ATR), TP = 3R (so sánh cả Fixed & SL Dương LL1).
 */
function runPureEventKeyStrategy(
  bars: Candle[],
  events: MacroEvent[],
  macro: MacroStore,
  onlyMega: boolean,
): { all: SimTrade[]; macroAligned: SimTrade[]; macroAndDaily: SimTrade[]; slDuongAll: SimTrade[]; slDuongFull: SimTrade[] } {
  const atr = atrSeriesForward(bars);
  const allDays = buildCompletedDailyCandles(bars, bars.length - 1);
  const evSet = events.filter((e) => !onlyMega || e.tier === "mega");

  // Map mỗi sự kiện tới đúng nến M15 chứa nó
  const eventBarMap = new Map<number, MacroEvent>();
  let ePtr = 0;
  for (let i = 40; i < bars.length; i++) {
    const t0 = bars[i].openTime;
    const t1 = t0 + M15_MS;
    while (ePtr < evSet.length && evSet[ePtr].time < t0 - M15_MS) ePtr++;
    for (let k = ePtr; k < evSet.length && evSet[k].time <= t1; k++) {
      if (evSet[k].time >= t0 && evSet[k].time < t1) {
        eventBarMap.set(i, evSet[k]);
        break;
      }
    }
  }

  interface EvKey {
    dir: "long" | "short";
    zoneLow: number;
    zoneHigh: number;
    anchor: number;
    createdIdx: number;
    expiresIdx: number;
    departed: boolean;
    touches: number;
    lastTouchIdx: number;
  }

  const keys: EvKey[] = [];
  const all: SimTrade[] = [];
  const macroAligned: SimTrade[] = [];
  const macroAndDaily: SimTrade[] = [];
  const slDuongAll: SimTrade[] = [];
  const slDuongFull: SimTrade[] = [];
  let lastTradeIdx = -100;

  for (let i = 40; i < bars.length - 2; i++) {
    const b = bars[i];
    const a = atr[i];
    if (!(a > 0)) continue;

    // 1) Sinh Event Key nếu nến i trùng lịch tin Mỹ
    const ev = eventBarMap.get(i);
    if (ev) {
      const prevVols = bars.slice(i - 32, i).map((x) => x.volume).sort((x, y) => x - y);
      const medV = prevVols[prevVols.length >> 1] || 0;
      const range = b.high - b.low;
      const body = Math.abs(b.close - b.open);
      if (medV > 0 && b.volume >= 1.8 * medV && range >= 1.1 * a && body >= 0.35 * range) {
        const dir: "long" | "short" = b.close > b.open ? "long" : "short";
        // Vùng Event Key = nửa gốc thân nến (nơi tổ chức bắt đầu bơm/xả — #25)
        const mid = (b.open + b.close) / 2;
        keys.push({
          dir,
          zoneLow: dir === "long" ? Math.min(b.open, b.low) : mid,
          zoneHigh: dir === "long" ? mid : Math.max(b.open, b.high),
          anchor: b.open,
          createdIdx: i,
          expiresIdx: i + 5 * 96, // sống 5 ngày
          departed: false,
          touches: 0,
          lastTouchIdx: i,
        });
      }
    }

    // 2) Quét retest trên các Event Key còn sống (tối đa 2 lần chạm = Phát 1–2!)
    for (let k = keys.length - 1; k >= 0; k--) {
      const ek = keys[k];
      if (i > ek.expiresIdx || ek.touches >= 2) { keys.splice(k, 1); continue; }
      if (i <= ek.createdIdx + 1) continue;
      const long = ek.dir === "long";
      // Phá thủng đóng cửa xuyên hẳn vùng gốc -> Event Key chết
      if (long ? b.close < ek.zoneLow - 0.25 * a : b.close > ek.zoneHigh + 0.25 * a) {
        keys.splice(k, 1);
        continue;
      }
      if (!ek.departed) {
        if (long ? b.close >= ek.zoneHigh + 0.8 * a : b.close <= ek.zoneLow - 0.8 * a) ek.departed = true;
        continue;
      }
      const touched = long
        ? b.low <= ek.zoneHigh + 0.15 * a && b.low >= ek.zoneLow - 0.25 * a
        : b.high >= ek.zoneLow - 0.15 * a && b.high <= ek.zoneHigh + 0.25 * a;
      const bounced = long
        ? b.close > b.open && b.close > ek.zoneHigh
        : b.close < b.open && b.close < ek.zoneLow;
      if (touched && bounced && i - ek.lastTouchIdx >= 4 && i - lastTradeIdx >= 8) {
        ek.touches++;
        ek.lastTouchIdx = i;
        const entry = b.close;
        const sl = long ? Math.min(b.low, ek.zoneLow) - 0.2 * a : Math.max(b.high, ek.zoneHigh) + 0.2 * a;
        const risk = Math.abs(entry - sl);
        if (risk / entry >= 0.002 && risk / entry <= 0.03) {
          const tp = long ? entry + 3 * risk : entry - 3 * risk;
          const trFix = replayTrade(bars, i, ek.dir, entry, sl, tp, "fixed");
          const trPos = replayTrade(bars, i, ek.dir, entry, sl, tp, "sl-duong");
          all.push(trFix);
          slDuongAll.push(trPos);

          const msSnap = macro.snapshotBefore(b.openTime);
          const mAlign = long ? msSnap.riskTailwindScore >= 1 : msSnap.riskTailwindScore <= -1;
          const curDay = Math.floor(b.openTime / DAY_MS) * DAY_MS;
          const dState = analyzeDailyOhlcState(allDays.filter((d) => d.openTime < curDay), entry, ek.dir);
          const dAlign = long ? dState.chainDir === "bull" : dState.chainDir === "bear";

          if (mAlign) macroAligned.push(trFix);
          if (mAlign && dAlign) {
            macroAndDaily.push(trFix);
            slDuongFull.push(trPos);
          }
          lastTradeIdx = i;
        }
      }
    }
  }
  return { all, macroAligned, macroAndDaily, slDuongAll, slDuongFull };
}

/** Gộp M5 Dukascopy -> M15 chuẩn zero-lookahead (cho Vàng 2024). */
function aggregateM5ToM15(m5: { openTime: number; open: number; high: number; low: number; close: number; volume: number }[]): Candle[] {
  const map = new Map<number, Candle>();
  for (const b of m5) {
    const t15 = Math.floor(b.openTime / M15_MS) * M15_MS;
    const ex = map.get(t15);
    if (!ex) {
      map.set(t15, { openTime: t15, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, quoteVolume: b.volume * b.close, takerBuyVolume: b.volume / 2 });
    } else {
      if (b.high > ex.high) ex.high = b.high;
      if (b.low < ex.low) ex.low = b.low;
      ex.close = b.close;
      ex.volume += b.volume;
      ex.quoteVolume = (ex.quoteVolume ?? 0) + b.volume * b.close;
    }
  }
  return [...map.values()].sort((a, b) => a.openTime - b.openTime);
}

function aggregateM15ToTf(bars: Candle[], tfMs: number): Candle[] {
  const map = new Map<number, Candle>();
  for (const b of bars) {
    const t = Math.floor(b.openTime / tfMs) * tfMs;
    const ex = map.get(t);
    if (!ex) {
      map.set(t, { ...b, openTime: t });
    } else {
      if (b.high > ex.high) ex.high = b.high;
      if (b.low < ex.low) ex.low = b.low;
      ex.close = b.close;
      ex.volume += b.volume;
      ex.quoteVolume = (ex.quoteVolume ?? 0) + (b.quoteVolume ?? 0);
    }
  }
  return [...map.values()].sort((a, b) => a.openTime - b.openTime);
}

function isNearEvent(timeMs: number, events: MacroEvent[], tier: "mega" | "all", windowMs = 30 * 60_000): boolean {
  // Binary search
  let lo = 0, hi = events.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (events[mid].time < timeMs - windowMs) lo = mid + 1;
    else hi = mid - 1;
  }
  for (let k = lo; k < events.length && events[k].time <= timeMs + windowMs; k++) {
    if (tier === "all" || events[k].tier === "mega") return true;
  }
  return false;
}

function runSuite(title: string, symbol: string, bars: Candle[], events: MacroEvent[], macro: MacroStore, isBtc: boolean): void {
  console.log(`\n${"═".repeat(128)}`);
  console.log(`📊 ${title} — ${symbol.toUpperCase()} (${bars.length} nến M15 · ${new Date(bars[0].openTime).toISOString().slice(0, 10)} → ${new Date(bars[bars.length - 1].openTime).toISOString().slice(0, 10)})`);
  console.log(`${"═".repeat(128)}`);

  const params = keyVolumeParamsFor(symbol.includes("xau") ? "xauusdt" : "btcusdt");
  const kv = runKeyVolume(symbol, bars, params);
  const idxByTime = new Map<number, number>();
  bars.forEach((c, i) => idxByTime.set(c.openTime, i));
  const planById = new Map(kv.plans.map((p) => [p.id, p]));
  const atr = atrSeriesForward(bars);
  const allDays = buildCompletedDailyCandles(bars, bars.length - 1);

  const enriched = kv.trades.map((tr) => {
    const eIdx = idxByTime.get(tr.entryTime) ?? -1;
    const plan = planById.get(tr.planId);
    const keyEvTime = plan?.key?.eventTime ?? null;
    const isMegaKey = keyEvTime != null && isNearEvent(keyEvTime, events, "mega", 30 * 60_000);
    const isTier1Key = keyEvTime != null && isNearEvent(keyEvTime, events, "all", 30 * 60_000);
    const isEntryNearEvent = isNearEvent(tr.entryTime, events, "all", 60 * 60_000);
    const mSnap = macro.snapshotBefore(tr.entryTime);
    const long = tr.dir === "long";
    const macroAlign = long ? mSnap.riskTailwindScore >= 1 : mSnap.riskTailwindScore <= -1;
    const macroContra = long ? mSnap.riskTailwindScore <= -1 : mSnap.riskTailwindScore >= 1;
    const dxyAlign = mSnap.dxyRet20 != null ? (long ? mSnap.dxyRet20 < -0.004 : mSnap.dxyRet20 > 0.004) : false;
    const us2yAlign = mSnap.us2yChg20 != null ? (long ? mSnap.us2yChg20 < -0.08 : mSnap.us2yChg20 > 0.08) : false;
    const cbAlign = mSnap.cbSlopeDiff != null ? (long ? mSnap.cbSlopeDiff < -0.1 : mSnap.cbSlopeDiff > 0.1) : false;
    const curDay = Math.floor(tr.entryTime / DAY_MS) * DAY_MS;
    const dState = analyzeDailyOhlcState(allDays.filter((d) => d.openTime < curDay), tr.entryPrice, tr.dir);
    const dailyAlign = long ? dState.chainDir === "bull" : dState.chainDir === "bear";
    const touches = eIdx >= 0 ? countKeyTouches(bars, eIdx, tr.keyPrice, keyEvTime, atr[eIdx] || 0) : null;
    const freshKey = touches != null && touches <= 2;
    const simPos = eIdx >= 0 ? replayTrade(bars, eIdx, tr.dir, tr.entryPrice, tr.initialSL, tr.target, "sl-duong") : null;
    const simFix = eIdx >= 0 ? replayTrade(bars, eIdx, tr.dir, tr.entryPrice, tr.initialSL, tr.target, "fixed") : null;
    const fund7d = isBtc ? macro.btcAvgFunding7d(tr.entryTime) : null;
    return { tr, isMegaKey, isTier1Key, isEntryNearEvent, macroAlign, macroContra, dxyAlign, us2yAlign, cbAlign, dailyAlign, freshKey, simPos, simFix, fund7d };
  }).filter((x) => x.simPos != null && x.simFix != null);

  // A) Event-Key & Macro Stratification trên lệnh gốc (dùng chế độ tốt nhất #37: SL Dương LL1 + 50% TP1)
  console.log(`\n▸ THÍ NGHIỆM A — EVENT KEYVOLUME & MACRO REGIME trên ${enriched.length} lệnh gốc (Quản trị #37: SL Dương LL1 + 50% TP1):`);
  const slicesA: [string, (x: typeof enriched[number]) => boolean][] = [
    ["Tất cả lệnh gốc (SL Dương #37)", () => true],
    ["Key sinh đúng tin MEGA (FOMC/CPI/NFP)", (x) => x.isMegaKey],
    ["Key sinh đúng tin Tier-1 (+Claims/ISM)", (x) => x.isTier1Key],
    ["Key KHÔNG trùng tin Mỹ (nhiễu 24/7)", (x) => x.tr.keyPrice != null && !x.isTier1Key],
    ["Macro Score (#25/#48): THUẬN vĩ mô", (x) => x.macroAlign],
    ["Macro Score (#25/#48): NGƯỢC vĩ mô", (x) => x.macroContra],
    ["  · Riêng DXY 20d: THUẬN chiều", (x) => x.dxyAlign],
    ["  · Riêng US2Y 20d: THUẬN chiều", (x) => x.us2yAlign],
    ["  · Riêng Độ dốc LS NHTW (#25): THUẬN", (x) => x.cbAlign],
    ["COMBO: Macro THUẬN + Daily #39 THUẬN", (x) => x.macroAlign && x.dailyAlign],
    ["COMBO: Macro NGƯỢC + Daily NGƯỢC", (x) => x.macroContra && !x.dailyAlign],
    ["BẢN FULL #25: Macro + Daily + Phát 1–2", (x) => x.macroAlign && x.dailyAlign && x.freshKey],
  ];
  for (const [label, pred] of slicesA) {
    console.log("  " + fmtStats(label, enriched.filter(pred).map((x) => x.simPos!)));
  }

  if (isBtc) {
    console.log(`\n▸ THÍ NGHIỆM D — CHI PHÍ VỐN FUNDING 8H (#48) TRÊN BTC (SL Dương #37):`);
    console.log("  " + fmtStats("LONG khi Funding 7d ≤ 0.005% (rẻ)", enriched.filter((x) => x.tr.dir === "long" && x.fund7d != null && x.fund7d <= 0.00005).map((x) => x.simPos!)));
    console.log("  " + fmtStats("LONG khi Funding 7d > 0.015% (đắt)", enriched.filter((x) => x.tr.dir === "long" && x.fund7d != null && x.fund7d > 0.00015).map((x) => x.simPos!)));
    console.log("  " + fmtStats("SHORT khi Funding 7d > 0.015% (ăn carry)", enriched.filter((x) => x.tr.dir === "short" && x.fund7d != null && x.fund7d > 0.00015).map((x) => x.simPos!)));
    console.log("  " + fmtStats("SHORT khi Funding 7d ≤ 0.005% (trả phí)", enriched.filter((x) => x.tr.dir === "short" && x.fund7d != null && x.fund7d <= 0.00005).map((x) => x.simPos!)));
  }

  // B) Engine Độc lập THUẦN EVENT-KEYVOLUME (#44/#25)
  console.log(`\n▸ THÍ NGHIỆM B — ENGINE ĐỘC LẬP THUẦN EVENT-KEYVOLUME (#44: CHỈ ĐÁNH KEY SINH RA TỪ TIN MỸ):`);
  const evMega = runPureEventKeyStrategy(bars, events, macro, true);
  const evAll = runPureEventKeyStrategy(bars, events, macro, false);
  const splitTime = bars[Math.floor(bars.length / 2)].openTime;
  const evRows: [string, SimTrade[]][] = [
    ["EventKey MEGA (FOMC/CPI/NFP) Fixed", evMega.all],
    ["EventKey MEGA + SL Dương LL1 (#37)", evMega.slDuongAll],
    ["EventKey MEGA + Macro + Daily (Fixed)", evMega.macroAndDaily],
    ["EventKey ALL Tier-1 (Fixed)", evAll.all],
    ["EventKey ALL Tier-1 + SL Dương LL1", evAll.slDuongAll],
    ["EventKey ALL + Macro THUẬN (Fixed)", evAll.macroAligned],
    ["EventKey ALL + Macro + Daily (Fixed)", evAll.macroAndDaily],
    ["EventKey ALL + Macro + Daily (SL+)", evAll.slDuongFull],
  ];
  for (const [label, ts] of evRows) {
    console.log("  " + fmtStats(label, ts));
  }
  console.log(`  ↳ IS/OOS EventKey MEGA Fixed: IS=${sum(evMega.all.filter((t) => t.entryTime < splitTime).map((t) => t.grossR)).toFixed(1)}R (${evMega.all.filter((t) => t.entryTime < splitTime).length}L) | OOS=${sum(evMega.all.filter((t) => t.entryTime >= splitTime).map((t) => t.grossR)).toFixed(1)}R (${evMega.all.filter((t) => t.entryTime >= splitTime).length}L)`);
  console.log(`  ↳ IS/OOS EventKey ALL Fixed: IS=${sum(evAll.all.filter((t) => t.entryTime < splitTime).map((t) => t.grossR)).toFixed(1)}R (${evAll.all.filter((t) => t.entryTime < splitTime).length}L) | OOS=${sum(evAll.all.filter((t) => t.entryTime >= splitTime).map((t) => t.grossR)).toFixed(1)}R (${evAll.all.filter((t) => t.entryTime >= splitTime).length}L)`);
  console.log(`  ↳ IS/OOS EventKey ALL SL+: IS=${sum(evAll.slDuongAll.filter((t) => t.entryTime < splitTime).map((t) => t.grossR)).toFixed(1)}R (${evAll.slDuongAll.filter((t) => t.entryTime < splitTime).length}L) | OOS=${sum(evAll.slDuongAll.filter((t) => t.entryTime >= splitTime).map((t) => t.grossR)).toFixed(1)}R (${evAll.slDuongAll.filter((t) => t.entryTime >= splitTime).length}L)`);

  // C) Bonus: Kiểm chứng Lọc Macro (#48) trên đường ray H4 TREND (`h4-trend.ts`)!
  const h4Bars = aggregateM15ToTf(bars, TF_MS["4h"]);
  if (h4Bars.length > 250) {
    const h4Res = runH4Trend(symbol, h4Bars, H4_TREND_CONFIG);
    const mapT = (t: typeof h4Res.trades[number]): SimTrade => ({
      entryTime: t.entryTime, dir: t.dir, grossR: t.grossR, net14R: t.netR, net03R: t.grossR - (FEE_RT_FXRAW / (Math.abs(t.entryPrice - t.initialSL) / t.entryPrice)),
    });
    const h4All = h4Res.trades.map(mapT);
    const h4Macro = h4Res.trades.filter((t) => {
      const m = macro.snapshotBefore(t.entryTime);
      return t.dir === "long" ? m.riskTailwindScore >= 0 : m.riskTailwindScore <= 0;
    }).map(mapT);
    const h4Contra = h4Res.trades.filter((t) => {
      const m = macro.snapshotBefore(t.entryTime);
      return t.dir === "long" ? m.riskTailwindScore < 0 : m.riskTailwindScore > 0;
    }).map(mapT);
    const h4ShortMacro = h4Res.trades.filter((t) => t.dir === "short" && macro.snapshotBefore(t.entryTime).riskTailwindScore <= -1).map(mapT);
    const h4ShortContra = h4Res.trades.filter((t) => t.dir === "short" && macro.snapshotBefore(t.entryTime).riskTailwindScore > -1).map(mapT);
    console.log(`\n▸ THÍ NGHIỆM C (BONUS) — LỌC VĨ MÔ (#48) TRÊN BOT H4 TREND (h4-trend.ts):`);
    console.log("  " + fmtStats("H4 Trend Gốc (tất cả)", h4All));
    console.log("  " + fmtStats("H4 Trend + KHÔNG ngược Vĩ mô (≥0)", h4Macro));
    console.log("  " + fmtStats("H4 Trend bị loại (NGƯỢC Vĩ mô)", h4Contra));
    console.log("  " + fmtStats("H4 SHORT chỉ khi Vĩ mô xấu (≤-1)", h4ShortMacro));
    console.log("  " + fmtStats("H4 SHORT khi Vĩ mô ko xấu (>-1)", h4ShortContra));
  }
}

const events = buildUsEventCalendar();
const macro = new MacroStore();
console.log(`📅 US Tier-1 Event Calendar loaded: ${events.length} events (${events.filter((e) => e.tier === "mega").length} MEGA: FOMC/CPI/NFP + Claims/ISM)`);

const btc = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/klines/futures/btcusdt_15m.json"), "utf8")) as Candle[];
runSuite("BTC 6,3 NĂM (BINANCE PERP)", "btcusdt", btc, events, macro, true);

const xau26 = (JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/klines/futures/xauusdt_15m.json"), "utf8")) as Candle[]).filter((c) => !goldClosedNy(c.openTime));
runSuite("VÀNG 2026 (BINANCE XAUUSDT, 12T)", "xauusdt", xau26, events, macro, false);

const xau24m5 = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".cache/fx/XAUUSD_m5.json"), "utf8"));
const xau24 = aggregateM5ToM15(xau24m5);
runSuite("VÀNG 2024 (DUKASCOPY XAUUSD, 12T)", "xauusd24", xau24, events, macro, false);
