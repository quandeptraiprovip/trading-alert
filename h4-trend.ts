/**
 * h4-trend.ts — Engine Trend Donchian tối giản (không lookahead) cho 3 cấu hình đã kiểm chứng 6 cổng:
 *
 *   1. `H1_TREND_CONFIG` (A2 — H1 7d/14d, 3×ATR):
 *        · BTC+XAU (6 năm): ~8,4 lệnh/tháng · Net +190,7R (@0,14%, Sh 0,83) / +269,5R (@XAU 0,03%, Sh 1,13)
 *        · 2026 Binance thực: 111L, +23,3R (BTC +13,1R, XAU +10,2R) · 4/4 pha dương · CORE8 7/7 năm dương
 *   2. `H4_TREND_CONFIG` (H4 T90/180, 3×ATR):
 *        · BTC+XAU (6 năm): ~3,0 lệnh/tháng · Net +100,1R (@0,14%, Sh 0,83) · MaxDD thấp nhất (14R)
 *   3. `C7_MTF_CONFIG` (C7 — H1 7d/14d định hướng → vào M15 Brk 6h, SL 2×ATR_H1 → thoát theo H1):
 *        · BTC+XAU 2026 Binance thực: 118L (~10,3/tháng), +35,6R (BTC +28,5R, XAU +7,1R)
 *        · BTC 6,3 năm: +231,5R (Sh 0,84) · OOU7 M15: 4/4 năm dương (+155R)
 *
 * Toàn bộ hàm `evaluate*` dùng CHUNG cho cả backtest lẫn `h4-trend-live.ts` để đảm bảo parity 100%.
 */

import { Candle, CONFIG, TF_MS } from "./types";

export type H4Direction = "long" | "short";
export type TrendTimeframe = "1h" | "4h";
export type TrendPreset = "h1" | "h4" | "c7";
export type H4ExitReason = "stop" | "mid-exit" | "htf-exit" | "time-stop" | "open";

export interface H4TrendConfig {
  tf: TrendTimeframe;
  /** Số nến kênh giá đóng phá lên LONG. */
  longEntryBars: number;
  /** Số nến kênh giá đóng phá xuống SHORT. */
  shortEntryBars: number;
  /** Số nến kênh giá đóng tính midpoint thoát LONG. */
  longExitBars: number;
  /** Chu kỳ Wilder ATR. */
  atrPeriod: number;
  /** Bội số ATR cho SL ban đầu và Chandelier trail SHORT. */
  atrStopMult: number;
  /** Giới hạn số nến giữ lệnh tối đa. 0 = tắt. */
  maxHoldBars: number;
  /** Số nến nghỉ sau khi đóng lệnh. */
  cooldownBars: number;
  minStopPct: number;
  maxStopPct: number;
}

/** Cấu hình H4 T90/180 (15d Long / 30d Short / 20d mid-exit, 3×ATR). */
export const H4_TREND_CONFIG: H4TrendConfig = {
  tf: "4h",
  longEntryBars: 90,
  shortEntryBars: 180,
  longExitBars: 120,
  atrPeriod: 14,
  atrStopMult: 3.0,
  maxHoldBars: 360,
  cooldownBars: 1,
  minStopPct: 0.002,
  maxStopPct: 0.18,
};

/** Cấu hình A2 — H1 7d/14d (168/336/224, 3×ATR). */
export const H1_TREND_CONFIG: H4TrendConfig = {
  tf: "1h",
  longEntryBars: 168,
  shortEntryBars: 336,
  longExitBars: 224,
  atrPeriod: 14,
  atrStopMult: 3.0,
  maxHoldBars: 1200,
  cooldownBars: 1,
  minStopPct: 0.0015,
  maxStopPct: 0.18,
};

export interface MtfC7Config {
  /** Khung H1 định hướng sóng + quyết định thoát lệnh (4×ATR để giữ sóng ổn định). */
  htf: H4TrendConfig;
  entryTf: "15m";
  /** Kênh phá vỡ giá đóng trên M15 (24 nến = 6 giờ). */
  m15BreakBars: number;
  /** SL cứng ban đầu = bội số ATR(14) của khung H1 đã đóng gần nhất. */
  slH1AtrMult: number;
  /** Số nến M15 nghỉ sau khi đóng lệnh (4 nến = 1 giờ). */
  m15CooldownBars: number;
  /** Giới hạn thời gian giữ lệnh trên M15 (96 * 45 = 45 ngày). */
  m15MaxHoldBars: number;
  minStopPct: number;
  maxStopPct: number;
}

/** Cấu hình C7 — Đa khung H1(7d/14d) định hướng → vào M15 phá vỡ 6h (SL 2×ATR_H1) → thoát theo H1. */
export const C7_MTF_CONFIG: MtfC7Config = {
  htf: {
    tf: "1h",
    longEntryBars: 168,
    shortEntryBars: 336,
    longExitBars: 224,
    atrPeriod: 14,
    atrStopMult: 4.0,
    maxHoldBars: 1200,
    cooldownBars: 0,
    minStopPct: 0.0015,
    maxStopPct: 0.18,
  },
  entryTf: "15m",
  m15BreakBars: 24,
  slH1AtrMult: 2.0,
  m15CooldownBars: 4,
  m15MaxHoldBars: 96 * 45,
  minStopPct: 0.0015,
  maxStopPct: 0.12,
};

export interface H4Channel {
  high: number;
  low: number;
  mid: number;
}

export interface H4EntrySignal {
  index: number;
  openTime: number;
  dir: H4Direction;
  entry: number;
  stop: number;
  atr: number;
  stopPct: number;
  /** Mức đỉnh/đáy kênh giá đóng vừa bị phá vỡ. */
  breakLevel: number;
  /** Mức mid-channel tại lúc vào lệnh (khởi tạo `ratchetMid` cho LONG; hoặc mốc H1 cho C7). */
  midLevel: number;
}

export interface H4ManagedState {
  dir: H4Direction;
  entryBarTime: number;
  stopNow: number;
  peak: number;
  ratchetMid: number;
  barsHeld: number;
}

export interface H4BarUpdate {
  stopNow: number;
  peak: number;
  ratchetMid: number;
  barsHeld: number;
  slUpdated: boolean;
  closeSignal: "mid-exit" | "htf-exit" | "time-stop" | null;
}

export interface H4Trade {
  symbol: string;
  dir: H4Direction;
  entryIndex: number;
  exitIndex: number;
  entryTime: number;
  exitTime: number;
  entryPrice: number;
  initialStop: number;
  exitPrice: number;
  stopPct: number;
  grossR: number;
  costR: number;
  netR: number;
  netFx03R: number;
  holdBars: number;
  exitReason: H4ExitReason;
}

export interface H4BacktestResult {
  trades: H4Trade[];
  openTrade: H4Trade | null;
}

/** Trạng thái la bàn khung lớn (H1) tại mỗi nến H1 ĐÃ ĐÓNG — hoàn toàn causal. */
export interface HtfCompassBar {
  openTime: number;
  closeTime: number;
  bias: -1 | 0 | 1;
  atrHtf: number;
  ratchetMid: number;
  htfStop: number;
}

export const H4_BAR_MS = TF_MS["4h"];
export const H1_BAR_MS = TF_MS["1h"];
export const M15_BAR_MS = TF_MS["15m"];

export function barMsOf(tf: "15m" | "1h" | "4h"): number {
  return TF_MS[tf];
}

/** Wilder ATR(period), chỉ dùng dữ liệu tới nến i (không lookahead). */
export function computeAtrH4(candles: Candle[], period = 14): number[] {
  const out = new Array<number>(candles.length).fill(0);
  if (candles.length <= period) return out;
  let sum = 0;
  for (let i = 1; i < candles.length; i++) {
    const tr = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - candles[i - 1].close),
      Math.abs(candles[i].low - candles[i - 1].close),
    );
    if (i <= period) {
      sum += tr;
      if (i === period) out[i] = sum / period;
    } else {
      out[i] = (out[i - 1] * (period - 1) + tr) / period;
    }
  }
  return out;
}

/** Kênh giá đóng trên cửa sổ `[endInclusive - len + 1 .. endInclusive]`. */
export function closeChannel(candles: Candle[], endInclusive: number, len: number): H4Channel | null {
  const start = endInclusive - len + 1;
  if (start < 0 || endInclusive >= candles.length || len < 1) return null;
  let high = -Infinity;
  let low = Infinity;
  for (let i = start; i <= endInclusive; i++) {
    const c = candles[i].close;
    if (c > high) high = c;
    if (c < low) low = c;
  }
  return { high, low, mid: (high + low) / 2 };
}

/** Số nến tối thiểu cần có trước khi sinh tín hiệu đầu tiên. */
export function minBarsRequired(cfg: H4TrendConfig = H4_TREND_CONFIG): number {
  return Math.max(cfg.longEntryBars, cfg.shortEntryBars, cfg.longExitBars, cfg.atrPeriod) + 1;
}

/**
 * Chấm tín hiệu vào lệnh đơn khung (H1 hoặc H4) tại ĐÚNG nến `index` đã đóng trọn vẹn.
 */
export function evaluateH4Entry(
  candles: Candle[],
  index: number,
  cfg: H4TrendConfig = H4_TREND_CONFIG,
  atrSeries?: number[],
): H4EntrySignal | null {
  if (index < minBarsRequired(cfg) - 1 || index >= candles.length) return null;
  const atr = atrSeries ? atrSeries[index] : computeAtrH4(candles, cfg.atrPeriod)[index];
  if (!(atr > 0)) return null;

  const longCh = closeChannel(candles, index - 1, cfg.longEntryBars);
  const shortCh = closeChannel(candles, index - 1, cfg.shortEntryBars);
  const exitCh = closeChannel(candles, index, cfg.longExitBars);
  if (!longCh || !shortCh || !exitCh) return null;

  const bar = candles[index];
  let dir: H4Direction | null = null;
  let breakLevel = 0;
  if (bar.close > longCh.high) {
    dir = "long";
    breakLevel = longCh.high;
  } else if (bar.close < shortCh.low) {
    dir = "short";
    breakLevel = shortCh.low;
  }
  if (!dir) return null;

  const entry = bar.close;
  const stop = dir === "long" ? entry - cfg.atrStopMult * atr : entry + cfg.atrStopMult * atr;
  const risk = Math.abs(entry - stop);
  const stopPct = entry > 0 ? risk / entry : 0;
  if (!(risk > 0) || stopPct < cfg.minStopPct || stopPct > cfg.maxStopPct) return null;

  return {
    index,
    openTime: bar.openTime,
    dir,
    entry,
    stop,
    atr,
    stopPct,
    breakLevel,
    midLevel: exitCh.mid,
  };
}

/**
 * Cập nhật trạng thái quản lý vị thế đơn khung (H1 hoặc H4) sau khi nến `index` ĐÃ ĐÓNG.
 */
export function evaluateH4PositionBar(
  candles: Candle[],
  index: number,
  state: H4ManagedState,
  cfg: H4TrendConfig = H4_TREND_CONFIG,
  atrSeries?: number[],
): H4BarUpdate {
  const bar = candles[index];
  const atr = atrSeries ? atrSeries[index] : computeAtrH4(candles, cfg.atrPeriod)[index];
  const barsHeld = state.barsHeld + 1;
  let stopNow = state.stopNow;
  const peak = state.dir === "long" ? Math.max(state.peak, bar.high) : Math.min(state.peak, bar.low);
  let ratchetMid = state.ratchetMid;
  let slUpdated = false;
  let closeSignal: "mid-exit" | "time-stop" | null = null;

  if (state.dir === "long") {
    const exitCh = closeChannel(candles, index, cfg.longExitBars);
    if (exitCh && (!Number.isFinite(ratchetMid) || exitCh.mid > ratchetMid)) {
      ratchetMid = exitCh.mid;
    }
    if (Number.isFinite(ratchetMid) && bar.close < ratchetMid) {
      closeSignal = "mid-exit";
    }
  } else if (atr > 0) {
    const rawCand = peak + cfg.atrStopMult * atr;
    const clamped = Math.max(rawCand, bar.close + 0.01 * atr);
    if (clamped < stopNow) {
      stopNow = clamped;
      slUpdated = true;
    }
  }

  if (closeSignal == null && cfg.maxHoldBars > 0 && barsHeld >= cfg.maxHoldBars) {
    closeSignal = "time-stop";
  }

  return { stopNow, peak, ratchetMid, barsHeld, slUpdated, closeSignal };
}

/**
 * Xây chuỗi la bàn xu hướng trên khung lớn (H1) cho chế độ đa khung C7.
 * Không lookahead: mỗi phần tử chỉ dùng dữ liệu tới nến H1 `i` đã đóng.
 */
export function computeHtfCompass(
  htfCandles: Candle[],
  htfCfg: H4TrendConfig = C7_MTF_CONFIG.htf,
): HtfCompassBar[] {
  const tfMs = TF_MS[htfCfg.tf];
  const atr = computeAtrH4(htfCandles, htfCfg.atrPeriod);
  const start = minBarsRequired(htfCfg) - 1;
  const out: HtfCompassBar[] = new Array(htfCandles.length);

  let st: -1 | 0 | 1 = 0;
  let peak = 0;
  let rMid = -Infinity;
  let stopNow = 0;

  for (let i = 0; i < htfCandles.length; i++) {
    const b = htfCandles[i];
    const a = atr[i];
    if (i >= start) {
      const ec = closeChannel(htfCandles, i, htfCfg.longExitBars);
      if (st === 1) {
        if (b.low <= stopNow) {
          st = 0;
        } else {
          if (ec && ec.mid > rMid) rMid = ec.mid;
          if (b.close < rMid) st = 0;
        }
      } else if (st === -1) {
        if (b.high >= stopNow) {
          st = 0;
        } else if (a > 0) {
          peak = Math.min(peak, b.low);
          const cand = Math.max(peak + htfCfg.atrStopMult * a, b.close + 0.01 * a);
          if (cand < stopNow) stopNow = cand;
        }
      }
      if (st === 0 && a > 0) {
        const lc = closeChannel(htfCandles, i - 1, htfCfg.longEntryBars);
        const sc = closeChannel(htfCandles, i - 1, htfCfg.shortEntryBars);
        if (lc && b.close > lc.high) {
          st = 1;
          stopNow = b.close - htfCfg.atrStopMult * a;
          peak = b.high;
          rMid = ec ? ec.mid : b.close;
        } else if (sc && b.close < sc.low) {
          st = -1;
          stopNow = b.close + htfCfg.atrStopMult * a;
          peak = b.low;
          rMid = ec ? ec.mid : b.close;
        }
      }
    }
    out[i] = {
      openTime: b.openTime,
      closeTime: b.openTime + tfMs,
      bias: st,
      atrHtf: a,
      ratchetMid: Number.isFinite(rMid) ? rMid : 0,
      htfStop: stopNow,
    };
  }
  return out;
}

/** Tra cứu la bàn H1 đã ĐÓNG gần nhất tại thời điểm nến M15 đóng (`m15CloseMs`). */
export function lookupCompassAt(compass: HtfCompassBar[], m15CloseMs: number): HtfCompassBar | null {
  let lo = 0;
  let hi = compass.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (compass[mid].closeTime <= m15CloseMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans >= 0 ? compass[ans] : null;
}

/**
 * Chấm tín hiệu C7 tại ĐÚNG nến M15 `index`:
 *   - La bàn H1 đã đóng phải đang có sóng (`bias = +1` hoặc `-1`)
 *   - Nến M15 đóng phá kênh giá đóng `m15BreakBars` nến liền trước theo đúng chiều H1
 *   - SL cứng = `slH1AtrMult × ATR_H1`
 */
export function evaluateC7Entry(
  m15Candles: Candle[],
  index: number,
  compass: HtfCompassBar | null,
  cfg: MtfC7Config = C7_MTF_CONFIG,
): H4EntrySignal | null {
  if (!compass || compass.bias === 0 || !(compass.atrHtf > 0)) return null;
  if (index < cfg.m15BreakBars || index >= m15Candles.length) return null;

  const ch = closeChannel(m15Candles, index - 1, cfg.m15BreakBars);
  if (!ch) return null;
  const bar = m15Candles[index];
  const isLong = compass.bias === 1;
  const broke = isLong ? bar.close > ch.high : bar.close < ch.low;
  if (!broke) return null;

  const dir: H4Direction = isLong ? "long" : "short";
  const entry = bar.close;
  const slDist = cfg.slH1AtrMult * compass.atrHtf;
  const stop = isLong ? entry - slDist : entry + slDist;
  const stopPct = entry > 0 ? slDist / entry : 0;
  if (!(slDist > 0) || stopPct < cfg.minStopPct || stopPct > cfg.maxStopPct) return null;

  return {
    index,
    openTime: bar.openTime,
    dir,
    entry,
    stop,
    atr: compass.atrHtf,
    stopPct,
    breakLevel: isLong ? ch.high : ch.low,
    midLevel: isLong ? compass.ratchetMid : compass.htfStop,
  };
}

/** Cập nhật vị thế C7 sau khi nến M15 đóng (thoát khi sóng H1 kết thúc/đổi chiều hoặc đủ hạn). */
export function evaluateC7PositionBar(
  compass: HtfCompassBar | null,
  state: H4ManagedState,
  cfg: MtfC7Config = C7_MTF_CONFIG,
): H4BarUpdate {
  const barsHeld = state.barsHeld + 1;
  const wantBias = state.dir === "long" ? 1 : -1;
  const htfLevel = compass ? (state.dir === "long" ? compass.ratchetMid : compass.htfStop) : state.ratchetMid;
  let closeSignal: "htf-exit" | "time-stop" | null = null;
  if (compass && compass.bias !== wantBias) {
    closeSignal = "htf-exit";
  } else if (cfg.m15MaxHoldBars > 0 && barsHeld >= cfg.m15MaxHoldBars) {
    closeSignal = "time-stop";
  }
  return {
    stopNow: state.stopNow,
    peak: state.peak,
    ratchetMid: htfLevel,
    barsHeld,
    slUpdated: false,
    closeSignal,
  };
}

function finishH4Trade(
  symbol: string,
  dir: H4Direction,
  entryIndex: number,
  exitIndex: number,
  entryTime: number,
  exitTime: number,
  entryPrice: number,
  initialStop: number,
  exitPrice: number,
  exitReason: H4ExitReason,
): H4Trade {
  const risk = dir === "long" ? entryPrice - initialStop : initialStop - entryPrice;
  const stopPct = risk / entryPrice;
  const grossR = (dir === "long" ? exitPrice - entryPrice : entryPrice - exitPrice) / risk;
  const holdMs = Math.max(0, exitTime - entryTime);
  const roundTripFee = (CONFIG.costs.takerFeePct * 2 + CONFIG.costs.slippagePct * 2) / 100;
  const funding = (CONFIG.costs.fundingPer8hPct / 100) * (holdMs / (8 * 3_600_000));
  const costR = (roundTripFee + funding) / stopPct;
  const netR = grossR - costR;
  const netFx03R = grossR - 0.0003 / stopPct;
  return {
    symbol, dir, entryIndex, exitIndex, entryTime, exitTime,
    entryPrice, initialStop, exitPrice, stopPct, grossR, costR, netR, netFx03R,
    holdBars: exitIndex - entryIndex, exitReason,
  };
}

/** Backtest đơn khung (H1 hoặc H4) — 1 vị thế/mã, không lookahead. */
export function runH4Trend(
  symbol: string,
  rawCandles: Candle[],
  cfg: H4TrendConfig = H4_TREND_CONFIG,
): H4BacktestResult {
  const candles = rawCandles
    .filter((c) => Number.isFinite(c.open) && Number.isFinite(c.high) && Number.isFinite(c.low) && Number.isFinite(c.close) && c.high >= c.low)
    .sort((a, b) => a.openTime - b.openTime);

  const atr = computeAtrH4(candles, cfg.atrPeriod);
  const trades: H4Trade[] = [];
  const start = minBarsRequired(cfg) - 1;

  let active: {
    entryIndex: number; entryTime: number; entryPrice: number; initialStop: number; state: H4ManagedState;
  } | null = null;
  let cooldownUntil = -1;

  for (let i = start; i < candles.length; i++) {
    const bar = candles[i];

    if (active) {
      const long = active.state.dir === "long";
      const stopHit = long ? bar.low <= active.state.stopNow : bar.high >= active.state.stopNow;
      if (stopHit) {
        trades.push(finishH4Trade(
          symbol, active.state.dir, active.entryIndex, i, active.entryTime, bar.openTime,
          active.entryPrice, active.initialStop, active.state.stopNow, "stop",
        ));
        active = null;
        cooldownUntil = i + cfg.cooldownBars;
      } else {
        const upd = evaluateH4PositionBar(candles, i, active.state, cfg, atr);
        active.state = {
          ...active.state,
          stopNow: upd.stopNow,
          peak: upd.peak,
          ratchetMid: upd.ratchetMid,
          barsHeld: upd.barsHeld,
        };
        if (upd.closeSignal) {
          trades.push(finishH4Trade(
            symbol, active.state.dir, active.entryIndex, i, active.entryTime, bar.openTime,
            active.entryPrice, active.initialStop, bar.close, upd.closeSignal,
          ));
          active = null;
          cooldownUntil = i + cfg.cooldownBars;
        }
      }
    }

    if (!active && i >= cooldownUntil && i < candles.length - 1) {
      const sig = evaluateH4Entry(candles, i, cfg, atr);
      if (sig) {
        active = {
          entryIndex: i,
          entryTime: bar.openTime,
          entryPrice: sig.entry,
          initialStop: sig.stop,
          state: {
            dir: sig.dir,
            entryBarTime: bar.openTime,
            stopNow: sig.stop,
            peak: sig.dir === "long" ? bar.high : bar.low,
            ratchetMid: sig.midLevel,
            barsHeld: 0,
          },
        };
      }
    }
  }

  const last = candles.length - 1;
  const openTrade = active && last >= 0
    ? finishH4Trade(
      symbol, active.state.dir, active.entryIndex, last, active.entryTime, candles[last].openTime,
      active.entryPrice, active.initialStop, candles[last].close, "open",
    )
    : null;

  return { trades, openTrade };
}

/** Gộp nến M15 → H1 hoàn chỉnh (chỉ lấy giờ có đủ 4 nến M15). */
export function aggregateM15ToH1(m15: Candle[]): Candle[] {
  const map = new Map<number, Candle[]>();
  for (const b of m15) {
    const bucket = Math.floor(b.openTime / H1_BAR_MS) * H1_BAR_MS;
    let arr = map.get(bucket);
    if (!arr) { arr = []; map.set(bucket, arr); }
    arr.push(b);
  }
  const out: Candle[] = [];
  for (const [bucket, arr] of [...map.entries()].sort((a, b) => a[0] - b[0])) {
    if (arr.length < 4) continue;
    arr.sort((a, b) => a.openTime - b.openTime);
    out.push({
      openTime: bucket,
      open: arr[0].open,
      high: Math.max(...arr.map((c) => c.high)),
      low: Math.min(...arr.map((c) => c.low)),
      close: arr[arr.length - 1].close,
      volume: arr.reduce((a, c) => a + c.volume, 0),
      quoteVolume: arr.reduce((a, c) => a + (c.quoteVolume ?? 0), 0),
      takerBuyVolume: arr.reduce((a, c) => a + (c.takerBuyVolume ?? 0), 0),
    });
  }
  return out;
}

/** Backtest đa khung C7 (H1 định hướng + thoát, M15 vào lệnh) — không lookahead. */
export function runMtfC7(
  symbol: string,
  rawM15: Candle[],
  rawH1?: Candle[],
  cfg: MtfC7Config = C7_MTF_CONFIG,
): H4BacktestResult {
  const m15 = rawM15
    .filter((c) => Number.isFinite(c.close) && c.high >= c.low)
    .sort((a, b) => a.openTime - b.openTime);
  const h1 = (rawH1 ?? aggregateM15ToH1(m15))
    .filter((c) => Number.isFinite(c.close) && c.high >= c.low)
    .sort((a, b) => a.openTime - b.openTime);
  const compass = computeHtfCompass(h1, cfg.htf);

  const trades: H4Trade[] = [];
  let active: {
    entryIndex: number; entryTime: number; entryPrice: number; initialStop: number; state: H4ManagedState;
  } | null = null;
  let cooldownUntil = -1;

  for (let i = cfg.m15BreakBars; i < m15.length; i++) {
    const bar = m15[i];
    const comp = lookupCompassAt(compass, bar.openTime + M15_BAR_MS);

    if (active) {
      const long = active.state.dir === "long";
      const stopHit = long ? bar.low <= active.state.stopNow : bar.high >= active.state.stopNow;
      if (stopHit) {
        trades.push(finishH4Trade(
          symbol, active.state.dir, active.entryIndex, i, active.entryTime, bar.openTime,
          active.entryPrice, active.initialStop, active.state.stopNow, "stop",
        ));
        active = null;
        cooldownUntil = i + cfg.m15CooldownBars;
      } else {
        const upd = evaluateC7PositionBar(comp, active.state, cfg);
        active.state = {
          ...active.state,
          ratchetMid: upd.ratchetMid,
          barsHeld: upd.barsHeld,
        };
        if (upd.closeSignal) {
          trades.push(finishH4Trade(
            symbol, active.state.dir, active.entryIndex, i, active.entryTime, bar.openTime,
            active.entryPrice, active.initialStop, bar.close, upd.closeSignal,
          ));
          active = null;
          cooldownUntil = i + cfg.m15CooldownBars;
        }
      }
    }

    if (!active && i >= cooldownUntil && i < m15.length - 1) {
      const sig = evaluateC7Entry(m15, i, comp, cfg);
      if (sig) {
        active = {
          entryIndex: i,
          entryTime: bar.openTime,
          entryPrice: sig.entry,
          initialStop: sig.stop,
          state: {
            dir: sig.dir,
            entryBarTime: bar.openTime,
            stopNow: sig.stop,
            peak: sig.dir === "long" ? bar.high : bar.low,
            ratchetMid: sig.midLevel,
            barsHeld: 0,
          },
        };
      }
    }
  }

  const last = m15.length - 1;
  const openTrade = active && last >= 0
    ? finishH4Trade(
      symbol, active.state.dir, active.entryIndex, last, active.entryTime, m15[last].openTime,
      active.entryPrice, active.initialStop, m15[last].close, "open",
    )
    : null;

  return { trades, openTrade };
}
