/**
 * fxdream-feel.ts — Nhánh nghiên cứu độc lập chuyển hóa các "cảm giác trading" thực chiến
 * của FX Dream (Vàng & BTC) thành tín hiệu và cơ chế quản trị có thể kiểm chứng zero-lookahead.
 *
 * Ba nhánh vào lệnh MỚI (tách biệt hoàn toàn 4 nhánh M15 hiện có trong `key-volume.ts`):
 *   1. `wick-unfilled-rush` — H1 râu dài chưa quét đáy/đỉnh sâu; giá KHÔNG lấp râu mà vội
 *      "ủi lên/xuống" chạm vùng cản rồi đóng từ chối → đánh về lấp mũi râu.
 *      (Kèm nhánh đối chứng `wick-filled-control`: đã lấp râu rồi mới mò lên để kiểm định trực tiếp
 *      giả thuyết của FX Dream rằng "chưa lấp thì đẹp, lấp rồi thì vô giá trị".)
 *   2. `second-leg-edge`    — Pha 1 xả/bơm hoảng loạn tạo Liquidity Gap (loại slow-bleed) →
 *      Pha 2 tích lũy đủ dày & vol dịu xuống → Pha 3 cú dìm/rướn tập 2 đâm qua cái rìa tích lũy
 *      kèm vol hấp thụ và đóng giật lại vào trong ("đóng im").
 *   3. `daily-rim-reclaim`  — Chuỗi nến Daily (hoặc Mod3 Daily) xác định hướng → chờ giá về
 *      đúng CÁI RÌA Daily (không vào giữa sóng), chưa bị nhai, không sệ, quét rìa kèm vol hấp thụ
 *      và đóng giật ngược vào trong biên.
 *
 * Bốn chế độ quản trị lệnh (ablation độc lập trên cùng tập entry):
 *   - `fixed`        : SL/TP thuần (đo chất lượng tín hiệu gốc).
 *   - `be-2r-swing`  : Cơ chế bot hiện tại (chốt 50% ở 2R + dời SL về BE + trail swing 2/2).
 *   - `fx-hold-sl`   : "Cầm hòa chống nhây" — chốt 50% ở 1.5R, GIỮ NGUYÊN SL gốc tránh bị đá BE
 *                      non, chỉ trail khi có Inside-Bar-filtered Swing 1/1 vượt qua entry.
 *   - `fx-anti-nhay` : `fx-hold-sl` + "Đi là đi luôn / Cho nó thở tới đó thôi" — trong N nến đầu
 *                      nếu chưa đi >= 0.8R mà đóng xuyên sâu qua khoảng thở thì cắt sớm.
 *
 * BẢO ĐẢM ZERO-LOOKAHEAD: Mọi tổng hợp H1/D1, ATR, trung vị volume, Inside Bar Swing đều cập
 * nhật tuần tự theo từng nến M15 đã đóng `0..i` (bất biến tiền tố — test-fxdream-feel.ts kiểm chứng).
 */

import { Candle, CONFIG, findSwings, Swing, TF_MS } from "./types";

export type FeelDir = "long" | "short";

export type FeelBranch =
  | "wick-unfilled-rush"
  | "wick-filled-control"
  | "second-leg-edge"
  | "daily-rim-reclaim"
  | "vol-define-retest";

export type FeelExitMode = "fixed" | "be-2r-swing" | "fx-hold-sl" | "fx-anti-nhay";

export interface FeelContextTags {
  dailyChain: "bull" | "bear" | "inside" | "chop";
  dailyChainLen: number;
  alignedDaily: boolean | null;
  dailyZone: "rim" | "mid" | "chase";
  approach: "impulse" | "slow-bleed" | "normal";
  unfilledWickAlign: "with" | "against" | "none";
  saggingOrPressing: boolean;
  vShapeAgainst: boolean;
  session: "asia" | "london" | "ny" | "off";
}

export interface FeelSignal {
  id: string;
  branch: FeelBranch;
  dir: FeelDir;
  /** Chỉ số nến M15 vừa ĐÓNG phát sinh tín hiệu. Vào lệnh ở open nến `index + 1`. */
  index: number;
  signalTime: number;
  /** Giá đóng nến tín hiệu (tham chiếu để tính SL/TP/RR). */
  refClose: number;
  stop: number;
  target: number;
  risk: number;
  rr: number;
  stopPct: number;
  anchorPrice: number;
  /** Ranh giới "cho nó thở tới đó thôi": nến đóng vượt mức này trong pha đầu = nhây/sai. */
  breathLevel: number;
  /** Thời điểm nến sinh vùng (vd nến vol định hình) & biên hộp bảo vệ để vẽ lên ảnh Telegram. */
  originTime?: number;
  zoneLow?: number;
  zoneHigh?: number;
  note: string;
  tags: FeelContextTags;
}

export interface FeelTrade {
  symbol: string;
  branch: FeelBranch;
  dir: FeelDir;
  entryIndex: number;
  entryTime: number;
  entry: number;
  initialSL: number;
  target: number;
  exitIndex: number;
  exitTime: number;
  exitPrice: number;
  reason: "target" | "stop" | "positive-stop" | "anti-nhay" | "eod";
  grossR: number;
  costR: number;
  netR: number;
  /** Chi phí thấp (0.02% khứ hồi — tham chiếu Vàng/FX broker) để phân tách chất lượng tín hiệu vs phí perp. */
  netLowFeeR: number;
  /** Chi phí maker/limit (0.04% khứ hồi). */
  netMakerR: number;
  mfeR: number;
  maeR: number;
  holdBars: number;
  partialTaken: boolean;
  tags: FeelContextTags;
}

export interface FeelParams {
  enabledBranches: FeelBranch[];
  exitMode: FeelExitMode;
  minStopPct: number;
  maxStopPct: number;
  stopBufferAtr: number;
  cooldownBars: number;
  // ── Nhánh 1: Wick Unfilled Rush ──
  wickMinAtrH1: number;
  wickMinRatioH1: number;
  wickFreshLookbackH1: number;
  wickMaxWaitBars: number;
  wickFillThreshold: number;
  wickTriggerVolMult: number;
  wickMinRR: number;
  // ── Nhánh 2: Second-Leg Exhaustion ở Cái Rìa ──
  shockLookbackBars: number;
  shockMinAtr: number;
  shockVolMult: number;
  baseMinBars: number;
  baseMaxBars: number;
  baseMaxHeightAtr: number;
  baseCoolVolRatio: number;
  secondLegVolMult: number;
  secondLegMaxStretchAtr: number;
  secondLegMinRR: number;
  // ── Nhánh 3: Daily Rim Reclaim ──
  dailyRimMaxTouches: number;
  dailyRimMaxOutsideBars: number;
  dailyRimVolMult: number;
  dailyRimMinRR: number;
  // ── Nhánh 4: Vol Define Trend + Retest Bảo Vệ (Live 16/12/2026 & 9 Setup Cốt Lõi) ──
  volDefLookbackBreak: number;
  volDefVolMult: number;
  volDefMinBodyAtr: number;
  volDefMaxWaitBars: number;
  volDefRetestVolMult: number;
  volDefTargetR: number;
  // ── Quản trị lệnh ──
  partialAtR: number;
  partialFraction: number;
  antiNhayBars: number;
  antiNhayMinMfeR: number;
}

export const DEFAULT_FEEL_PARAMS: FeelParams = {
  enabledBranches: ["wick-unfilled-rush", "second-leg-edge", "daily-rim-reclaim", "vol-define-retest"],
  exitMode: "fx-hold-sl",
  minStopPct: 0.002,
  maxStopPct: 0.035,
  stopBufferAtr: 0.15,
  cooldownBars: 4,
  // Nhánh 1: Râu H1 chưa lấp + ủi ngược lên
  wickMinAtrH1: 1.35,
  wickMinRatioH1: 0.5,
  wickFreshLookbackH1: 72,
  wickMaxWaitBars: 36,
  wickFillThreshold: 0.5,
  wickTriggerVolMult: 1.2,
  wickMinRR: 1.5,
  // Nhánh 2: Xả hoảng loạn → Tích lũy dày → Xả tập 2 ở cái rìa
  shockLookbackBars: 5,
  shockMinAtr: 2.8,
  shockVolMult: 2.0,
  baseMinBars: 6,
  baseMaxBars: 24,
  baseMaxHeightAtr: 2.4,
  baseCoolVolRatio: 0.85,
  secondLegVolMult: 1.5,
  secondLegMaxStretchAtr: 1.8,
  secondLegMinRR: 1.8,
  // Nhánh 3: Cái rìa Daily + Chuỗi Daily
  dailyRimMaxTouches: 2,
  dailyRimMaxOutsideBars: 5,
  dailyRimVolMult: 1.5,
  dailyRimMinRR: 1.8,
  // Nhánh 4: Cây Vol bự định hình trend → chạy vòng vòng → retest có vol bảo vệ (thuận lực!)
  volDefLookbackBreak: 32,
  volDefVolMult: 2.4,
  volDefMinBodyAtr: 1.1,
  volDefMaxWaitBars: 24,
  volDefRetestVolMult: 1.2,
  volDefTargetR: 3.0,
  // Quản trị
  partialAtR: 1.5,
  partialFraction: 0.5,
  antiNhayBars: 6,
  antiNhayMinMfeR: 0.8,
};

/**
 * Đặc tính riêng cho Vàng (từ live 16/12/2026 & 25/09/2026):
 * - SL vàng theo % hẹp hơn BTC nhiều (minStopPct 0.0008 thay vì 0.002).
 * - Vàng sau cây vol kích hay kéo rướn sâu hơn BTC → cho biên rướn tập 2 rộng hơn (2.6 ATR).
 */
export function feelParamsFor(symbol: string, overrides: Partial<FeelParams> = {}): FeelParams {
  const isGold = /^XAU/i.test(symbol);
  const base: FeelParams = isGold
    ? {
        ...DEFAULT_FEEL_PARAMS,
        minStopPct: 0.0008,
        secondLegMaxStretchAtr: 2.6,
      }
    : DEFAULT_FEEL_PARAMS;
  return { ...base, ...overrides };
}

const M15 = TF_MS["15m"];
const H1 = TF_MS["1h"];
const D1 = TF_MS["1d"];

// ── Chỉ báo cơ bản (strictly causal 0..i) ───────────────────────────────────

export function computeAtr14(candles: Candle[], period = 14): number[] {
  const n = candles.length;
  const out = new Array<number>(n).fill(0);
  let ema = 0;
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const pc = i > 0 ? candles[i - 1].close : c.open;
    const tr = Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    ema = i === 0 ? tr : ema + (tr - ema) / period;
    out[i] = ema;
  }
  return out;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function medianVolBefore(candles: Candle[], i: number, lookback = 20): number {
  const start = Math.max(0, i - lookback);
  if (start >= i) return candles[i]?.volume ?? 0;
  const arr: number[] = [];
  for (let k = start; k < i; k++) arr.push(candles[k].volume);
  return median(arr);
}

/**
 * Inside Bar Swing Gate (FX Dream video -GtIGkjngvA) — tuần tự zero-lookahead.
 *
 * Ứng viên 3 nến (1/1) tại `p = i - 1`:
 * - Nếu nến phải `i` KHÔNG phải Inside Bar của `p` → xác nhận ngay tại `confirmIndex = i`.
 * - Nếu nến phải `i` LÀ Inside Bar (`high[i] <= high[p] && low[i] >= low[p]`) → treo chờ duyệt
 *   trong range `[low[p], high[p]]`:
 *     · Swing High: `close` phá dưới `low[p]` trước → DUYỆT tại `confirmIndex = k`;
 *       `close` (hoặc `high`) phá trên `high[p]` trước → LOẠI (swing giả).
 *     · Swing Low : đối xứng.
 */
export function findInsideBarSwings(candles: Candle[]): Swing[] {
  const confirmed: Swing[] = [];
  type Pending = { index: number; type: "high" | "low"; price: number; rangeLow: number; rangeHigh: number };
  const pending: Pending[] = [];

  for (let i = 0; i < candles.length; i++) {
    const cur = candles[i];

    // 1. Duyệt / loại các ứng viên đang treo ở các nến trước.
    for (let k = pending.length - 1; k >= 0; k--) {
      const p = pending[k];
      if (p.type === "high") {
        if (cur.high > p.rangeHigh) {
          pending.splice(k, 1); // phá biên trên trước → swing giả, loại
        } else if (cur.close < p.rangeLow) {
          confirmed.push({ index: p.index, price: p.price, type: "high", confirmIndex: i });
          pending.splice(k, 1);
        }
      } else {
        if (cur.low < p.rangeLow) {
          pending.splice(k, 1); // phá biên dưới trước → swing giả, loại
        } else if (cur.close > p.rangeHigh) {
          confirmed.push({ index: p.index, price: p.price, type: "low", confirmIndex: i });
          pending.splice(k, 1);
        }
      }
    }

    // 2. Xét ứng viên mới tại `mid = i - 1` (gồm i-2, i-1, i).
    if (i < 2) continue;
    const left = candles[i - 2];
    const mid = candles[i - 1];
    const isInside = cur.high <= mid.high && cur.low >= mid.low;

    if (mid.high > left.high && mid.high > cur.high) {
      if (!isInside) {
        confirmed.push({ index: i - 1, price: mid.high, type: "high", confirmIndex: i });
      } else {
        pending.push({ index: i - 1, type: "high", price: mid.high, rangeLow: mid.low, rangeHigh: mid.high });
      }
    }
    if (mid.low < left.low && mid.low < cur.low) {
      if (!isInside) {
        confirmed.push({ index: i - 1, price: mid.low, type: "low", confirmIndex: i });
      } else {
        pending.push({ index: i - 1, type: "low", price: mid.low, rangeLow: mid.low, rangeHigh: mid.high });
      }
    }
  }

  return confirmed;
}

// ── Tổng hợp H1 / D1 trực tuyến (strictly causal) ───────────────────────────

interface CompletedBucket extends Candle {
  closedAtIndex: number;
}

interface OnlineBucket {
  openTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function updateBucket(
  cur: OnlineBucket | null,
  completed: CompletedBucket[],
  bar: Candle,
  barIdx: number,
  tfMs: number,
): { cur: OnlineBucket | null; justCompleted: CompletedBucket | null } {
  const bStart = Math.floor(bar.openTime / tfMs) * tfMs;
  let justCompleted: CompletedBucket | null = null;

  // Nếu bước sang bucket mới mà bucket cũ chưa chốt (vd thiếu nến / nghỉ cuối tuần),
  // chốt bucket cũ ngay TRƯỚC khi nạp nến mới.
  if (cur && bStart > cur.openTime) {
    justCompleted = { ...cur, closedAtIndex: barIdx - 1 };
    completed.push(justCompleted);
    cur = null;
  }

  if (!cur) {
    cur = { openTime: bStart, open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume };
  } else {
    cur.high = Math.max(cur.high, bar.high);
    cur.low = Math.min(cur.low, bar.low);
    cur.close = bar.close;
    cur.volume += bar.volume;
  }

  // Nến M15 này chính là nến cuối cùng của bucket (đóng đúng mốc giờ/ngày).
  if (bar.openTime + M15 >= bStart + tfMs) {
    justCompleted = { ...cur, closedAtIndex: barIdx };
    completed.push(justCompleted);
    cur = null;
  }

  return { cur, justCompleted };
}

// ── Bộ cảm biến "Cảm giác bối cảnh" (thuần quan sát, zero lookahead) ───────

function sessionOf(ms: number): FeelContextTags["session"] {
  const h = new Date(ms).getUTCHours();
  if (h >= 0 && h < 7) return "asia";
  if (h >= 7 && h < 12) return "london";
  if (h >= 12 && h < 21) return "ny";
  return "off";
}

interface WickMagnet {
  dir: FeelDir; // hướng kéo về lấp râu (râu dưới dài → short, râu trên dài → long)
  createdIndex: number;
  expiresIndex: number;
  wickTip: number;
  wickBase: number;
  fillPrice: number;
  rushLine: number; // đường giá phải vượt qua để tính là "vội ủi ngược lại"
  filledBeforeRush: boolean;
  rushed: boolean;
  rushExtreme: number;
  consumedUnfilled: boolean;
  consumedFilled: boolean;
}

interface ShockCandidate {
  dir: FeelDir; // hướng đảo chiều kỳ vọng (sau xả mạnh → long; sau bơm mạnh → short)
  shockOrigin: number;
  shockExtreme: number;
  shockPeakVol: number;
  shockEndIndex: number;
  baseHigh: number;
  baseLow: number;
  baseBars: number;
  secondLegActive: boolean;
  secondLegExtreme: number;
  secondLegPeakVol: number;
  secondLegStartIndex: number;
  consumed: boolean;
}

interface VolDefineZone {
  dir: FeelDir;
  createdIndex: number;
  expiresIndex: number;
  /** Vùng bảo vệ từ gốc (low/open với Long) tới biên chạm (mid/high thân nến phá vỡ). */
  invalidation: number;
  zoneNear: number;
  zoneFar: number;
  departed: boolean;
  touched: boolean;
  retestExtreme: number;
  consumed: boolean;
}

function readDailyState(days: CompletedBucket[]): {
  chain: FeelContextTags["dailyChain"];
  chainLen: number;
  rimLong: number | null;
  rimShort: number | null;
  prevHigh: number | null;
  prevLow: number | null;
} {
  if (days.length < 2) {
    return { chain: "chop", chainLen: 0, rimLong: null, rimShort: null, prevHigh: null, prevLow: null };
  }
  const last = days[days.length - 1];
  const prev = days[days.length - 2];
  const isInside = last.high <= prev.high && last.low >= prev.low;

  // Đếm chuỗi nến xanh/đỏ liên tiếp gần nhất (không bị đóng xuyên).
  const lastBull = last.close >= last.open;
  let len = 0;
  for (let k = days.length - 1; k >= 0; k--) {
    const d = days[k];
    if ((d.close >= d.open) === lastBull) len++;
    else break;
  }

  // Nếu nến cuối là Inside Bar (In3) trong nến mẹ (Mod3): mốc rìa lấy theo nến mẹ (Mod3).
  const mod = isInside ? prev : last;
  if (isInside) {
    return {
      chain: "inside",
      chainLen: len,
      rimLong: mod.low,
      rimShort: mod.high,
      prevHigh: mod.high,
      prevLow: mod.low,
    };
  }

  // Chuỗi >= 2 nến cùng màu, hoặc 1 nến mạnh phá cực trị nến trước.
  if (lastBull && (len >= 2 || last.close > prev.high)) {
    return {
      chain: "bull",
      chainLen: len,
      rimLong: last.low,
      rimShort: last.high,
      prevHigh: last.high,
      prevLow: last.low,
    };
  }
  if (!lastBull && (len >= 2 || last.close < prev.low)) {
    return {
      chain: "bear",
      chainLen: len,
      rimLong: last.low,
      rimShort: last.high,
      prevHigh: last.high,
      prevLow: last.low,
    };
  }
  return {
    chain: "chop",
    chainLen: len,
    rimLong: last.low,
    rimShort: last.high,
    prevHigh: last.high,
    prevLow: last.low,
  };
}

function buildContextTags(
  candles: Candle[],
  i: number,
  dir: FeelDir,
  atrVal: number,
  days: CompletedBucket[],
  activeMagnets: WickMagnet[],
): FeelContextTags {
  const c = candles[i];
  const dState = readDailyState(days);
  const alignedDaily =
    dState.chain === "bull" ? dir === "long"
    : dState.chain === "bear" ? dir === "short"
    : null;

  let dailyZone: FeelContextTags["dailyZone"] = "mid";
  if (dState.prevHigh != null && dState.prevLow != null && dState.prevHigh > dState.prevLow) {
    const span = dState.prevHigh - dState.prevLow;
    const pos = (c.close - dState.prevLow) / span; // 0 = đáy ngày trước, 1 = đỉnh ngày trước
    if (dir === "long") {
      dailyZone = pos <= 0.25 ? "rim" : pos >= 0.8 ? "chase" : "mid";
    } else {
      dailyZone = pos >= 0.75 ? "rim" : pos <= 0.2 ? "chase" : "mid";
    }
  }

  // Phân biệt cách tiếp cận 8 nến trước tín hiệu: xả/ủi mạnh vs trượt nhỏ giọt đều.
  let approach: FeelContextTags["approach"] = "normal";
  if (i >= 8 && atrVal > 0) {
    const bodies: number[] = [];
    let sameDirCount = 0;
    let maxBar = 0;
    const approachDirSign = dir === "long" ? -1 : 1; // trước Long là nhịp giảm về, trước Short là nhịp tăng lên
    for (let k = i - 8; k < i; k++) {
      const bar = candles[k];
      const delta = bar.close - bar.open;
      const rng = bar.high - bar.low;
      bodies.push(Math.abs(delta));
      if (delta * approachDirSign > 0) sameDirCount++;
      if (rng > maxBar) maxBar = rng;
    }
    const netMove = (candles[i - 1].close - candles[i - 8].open) * approachDirSign;
    if (netMove >= 2.2 * atrVal && maxBar >= 1.5 * atrVal) {
      approach = "impulse";
    } else if (netMove >= 1.2 * atrVal && sameDirCount >= 5 && maxBar <= 0.95 * atrVal) {
      approach = "slow-bleed";
    }
  }

  // Râu chưa lấp đang hoạt động
  let unfilledWickAlign: FeelContextTags["unfilledWickAlign"] = "none";
  for (const m of activeMagnets) {
    if (m.filledBeforeRush) continue;
    if (m.dir === dir) { unfilledWickAlign = "with"; break; }
    unfilledWickAlign = "against";
  }

  // Cảm giác "Sệ / Dồn": 6 nến trước đóng liên tục áp sát cực trị chống lại chiều vào
  let saggingOrPressing = false;
  if (i >= 6 && atrVal > 0) {
    let weakCloses = 0;
    for (let k = i - 6; k < i; k++) {
      const b = candles[k];
      const rng = b.high - b.low;
      if (rng <= 0) continue;
      const clv = (b.close - b.low) / rng;
      if (dir === "long" ? clv < 0.35 : clv > 0.65) weakCloses++;
    }
    if (weakCloses >= 5) saggingOrPressing = true;
  }

  // Cảm giác "V-shape ngược chiều": trong 10 nến gần nhất có cú đạp rồi kéo chữ V cực mạnh ngược chiều ta định vào
  let vShapeAgainst = false;
  if (i >= 10 && atrVal > 0) {
    const slice = candles.slice(i - 10, i);
    const hi = Math.max(...slice.map((b) => b.high));
    const lo = Math.min(...slice.map((b) => b.low));
    const firstHalfMove = dir === "short"
      ? slice[0].open - Math.min(...slice.slice(0, 5).map((b) => b.low))
      : Math.max(...slice.slice(0, 5).map((b) => b.high)) - slice[0].open;
    const secondHalfBounce = dir === "short"
      ? slice[slice.length - 1].close - lo
      : hi - slice[slice.length - 1].close;
    if (firstHalfMove >= 1.8 * atrVal && secondHalfBounce >= 2.5 * atrVal) {
      vShapeAgainst = true;
    }
  }

  return {
    dailyChain: dState.chain,
    dailyChainLen: dState.chainLen,
    alignedDaily,
    dailyZone,
    approach,
    unfilledWickAlign,
    saggingOrPressing,
    vShapeAgainst,
    session: sessionOf(c.openTime),
  };
}

// ── Động cơ phát hiện tín hiệu 3 nhánh cảm giác (zero-lookahead) ────────────

export function detectFeelSignals(candles: Candle[], params: FeelParams = DEFAULT_FEEL_PARAMS): FeelSignal[] {
  const n = candles.length;
  if (n < 120) return [];

  const enabled = new Set(params.enabledBranches);
  const atrM15 = computeAtr14(candles, 14);
  const signals: FeelSignal[] = [];

  // Trạng thái H1 & D1 trực tuyến
  const h1Completed: CompletedBucket[] = [];
  let h1Cur: OnlineBucket | null = null;
  let h1Atr = 0;

  const d1Completed: CompletedBucket[] = [];
  let d1Cur: OnlineBucket | null = null;

  // Trạng thái từng nhánh
  const magnets: WickMagnet[] = [];
  const shocks: ShockCandidate[] = [];
  const volZones: VolDefineZone[] = [];

  // Trạng thái chạm rìa Daily trong ngày hiện tại
  let curDayKey = -1;
  let dailyTouchCountLong = 0;
  let dailyLastTouchLong = -999;
  let dailyOutsideLong = 0;
  let dailySweepExtremeLong = Infinity;
  let dailySweepPeakVolLong = 0;
  let dailyLongDone = false;

  let dailyTouchCountShort = 0;
  let dailyLastTouchShort = -999;
  let dailyOutsideShort = 0;
  let dailySweepExtremeShort = -Infinity;
  let dailySweepPeakVolShort = 0;
  let dailyShortDone = false;

  const tryPush = (
    branch: FeelBranch,
    dir: FeelDir,
    i: number,
    stop: number,
    target: number,
    anchorPrice: number,
    breathLevel: number,
    minRR: number,
    note: string,
    extra?: { originTime?: number; zoneLow?: number; zoneHigh?: number },
  ) => {
    const entry = candles[i].close;
    const validOrder = dir === "long" ? stop < entry && target > entry : stop > entry && target < entry;
    if (!validOrder) return;
    const risk = Math.abs(entry - stop);
    const stopPct = risk / entry;
    if (stopPct < params.minStopPct || stopPct > params.maxStopPct) return;
    const rr = Math.abs(target - entry) / risk;
    if (rr < minRR) return;

    const tags = buildContextTags(candles, i, dir, atrM15[i], d1Completed, magnets);
    signals.push({
      id: `${branch}:${candles[i].openTime}:${dir}`,
      branch,
      dir,
      index: i,
      signalTime: candles[i].openTime,
      refClose: entry,
      stop,
      target,
      risk,
      rr,
      stopPct,
      anchorPrice,
      breathLevel,
      originTime: extra?.originTime,
      zoneLow: extra?.zoneLow,
      zoneHigh: extra?.zoneHigh,
      note,
      tags,
    });
  };

  for (let i = 0; i < n; i++) {
    const bar = candles[i];
    const atr = atrM15[i];
    const medVol20 = medianVolBefore(candles, i, 20);
    const medVol12 = medianVolBefore(candles, i, 12);

    // 0. Cập nhật H1 & D1 hoàn tất đến đúng nến `i` (strictly causal)
    const h1Res = updateBucket(h1Cur, h1Completed, bar, i, H1);
    h1Cur = h1Res.cur;
    if (h1Res.justCompleted) {
      const h = h1Res.justCompleted;
      const prevClose = h1Completed.length >= 2 ? h1Completed[h1Completed.length - 2].close : h.open;
      const tr = Math.max(h.high - h.low, Math.abs(h.high - prevClose), Math.abs(h.low - prevClose));
      h1Atr = h1Atr === 0 ? tr : h1Atr + (tr - h1Atr) / 14;

      // Sinh ứng viên Wick Magnet khi 1 cây H1 đóng có râu dài bất thường và CHƯA quét cực trị lớn
      if (h1Completed.length >= params.wickFreshLookbackH1 + 2 && h1Atr > 0) {
        const rng = h.high - h.low;
        const bodyLow = Math.min(h.open, h.close);
        const bodyHigh = Math.max(h.open, h.close);
        const lowerWick = bodyLow - h.low;
        const upperWick = h.high - bodyHigh;

        const lookStart = h1Completed.length - 1 - params.wickFreshLookbackH1;
        let priorMinLow = Infinity;
        let priorMaxHigh = -Infinity;
        for (let k = lookStart; k < h1Completed.length - 1; k++) {
          if (h1Completed[k].low < priorMinLow) priorMinLow = h1Completed[k].low;
          if (h1Completed[k].high > priorMaxHigh) priorMaxHigh = h1Completed[k].high;
        }

        // Râu dưới dài, KHÔNG phải cú quét đáy nhiều ngày (SFP) → nam châm kéo xuống (SHORT)
        if (
          rng > 0 &&
          lowerWick >= params.wickMinAtrH1 * h1Atr &&
          lowerWick / rng >= params.wickMinRatioH1 &&
          h.low > priorMinLow
        ) {
          magnets.push({
            dir: "short",
            createdIndex: i,
            expiresIndex: i + params.wickMaxWaitBars,
            wickTip: h.low,
            wickBase: bodyLow,
            fillPrice: h.low + (1 - params.wickFillThreshold) * lowerWick,
            rushLine: Math.max(h.high, bodyHigh + 0.35 * atr),
            filledBeforeRush: false,
            rushed: false,
            rushExtreme: h.high,
            consumedUnfilled: false,
            consumedFilled: false,
          });
        }

        // Râu trên dài, KHÔNG phải cú quét đỉnh nhiều ngày → nam châm kéo lên (LONG)
        if (
          rng > 0 &&
          upperWick >= params.wickMinAtrH1 * h1Atr &&
          upperWick / rng >= params.wickMinRatioH1 &&
          h.high < priorMaxHigh
        ) {
          magnets.push({
            dir: "long",
            createdIndex: i,
            expiresIndex: i + params.wickMaxWaitBars,
            wickTip: h.high,
            wickBase: bodyHigh,
            fillPrice: h.high - (1 - params.wickFillThreshold) * upperWick,
            rushLine: Math.min(h.low, bodyLow - 0.35 * atr),
            filledBeforeRush: false,
            rushed: false,
            rushExtreme: h.low,
            consumedUnfilled: false,
            consumedFilled: false,
          });
        }
      }
    }

    const d1Res = updateBucket(d1Cur, d1Completed, bar, i, D1);
    d1Cur = d1Res.cur;

    // Reset bộ đếm chạm rìa Daily khi sang ngày mới
    const dayKey = Math.floor(bar.openTime / D1);
    if (dayKey !== curDayKey) {
      curDayKey = dayKey;
      dailyTouchCountLong = 0;
      dailyLastTouchLong = -999;
      dailyOutsideLong = 0;
      dailySweepExtremeLong = Infinity;
      dailySweepPeakVolLong = 0;
      dailyLongDone = false;

      dailyTouchCountShort = 0;
      dailyLastTouchShort = -999;
      dailyOutsideShort = 0;
      dailySweepExtremeShort = -Infinity;
      dailySweepPeakVolShort = 0;
      dailyShortDone = false;
    }

    if (i < 60 || atr <= 0) continue;

    // ── NHÁNH 1: WICK UNFILLED RUSH (+ đối chứng WICK FILLED CONTROL) ───────
    for (let k = magnets.length - 1; k >= 0; k--) {
      const m = magnets[k];
      if (i > m.expiresIndex) {
        magnets.splice(k, 1);
        continue;
      }
      if (i <= m.createdIndex) continue;

      if (m.dir === "short") {
        // Kiểm tra xem giá đã quay xuống lấp râu chưa
        if (!m.rushed && bar.low <= m.fillPrice) m.filledBeforeRush = true;
        // Nếu đã chạm hẳn mũi râu → nam châm đã hoàn thành, bỏ
        if (bar.low <= m.wickTip) {
          magnets.splice(k, 1);
          continue;
        }
        if (bar.high >= m.rushLine) {
          m.rushed = true;
          if (bar.high > m.rushExtreme) m.rushExtreme = bar.high;
        }
        // Khi đã rướn ủi lên trên rushLine → chờ nến từ chối "đóng im"
        if (m.rushed) {
          const rng = bar.high - bar.low;
          const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
          const prev = candles[i - 1];
          const strongReject =
            bar.close < bar.open &&
            clv <= 0.35 &&
            (bar.close < prev.low || bar.close < prev.open) &&
            bar.volume >= params.wickTriggerVolMult * medVol12;
          if (strongReject) {
            const stop = m.rushExtreme + params.stopBufferAtr * atr;
            const breath = Math.max(bar.open, bar.close + 0.5 * (stop - bar.close));
            if (!m.filledBeforeRush && !m.consumedUnfilled && enabled.has("wick-unfilled-rush")) {
              m.consumedUnfilled = true;
              tryPush(
                "wick-unfilled-rush",
                "short",
                i,
                stop,
                m.wickTip,
                m.wickTip,
                breath,
                params.wickMinRR,
                "Râu dưới H1 chưa lấp, giá vội ủi lên rồi từ chối",
              );
            } else if (m.filledBeforeRush && !m.consumedFilled && enabled.has("wick-filled-control")) {
              m.consumedFilled = true;
              tryPush(
                "wick-filled-control",
                "short",
                i,
                stop,
                m.wickTip,
                m.wickTip,
                breath,
                params.wickMinRR,
                "[Đối chứng] Đã lấp >=50% râu H1 trước khi lên",
              );
            }
          }
        }
      } else {
        // Đối xứng LONG (râu trên dài chưa lấp → giá vội xả ủi xuống → bắt bật lên lấp râu trên)
        if (!m.rushed && bar.high >= m.fillPrice) m.filledBeforeRush = true;
        if (bar.high >= m.wickTip) {
          magnets.splice(k, 1);
          continue;
        }
        if (bar.low <= m.rushLine) {
          m.rushed = true;
          if (bar.low < m.rushExtreme) m.rushExtreme = bar.low;
        }
        if (m.rushed) {
          const rng = bar.high - bar.low;
          const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
          const prev = candles[i - 1];
          const strongReject =
            bar.close > bar.open &&
            clv >= 0.65 &&
            (bar.close > prev.high || bar.close > prev.open) &&
            bar.volume >= params.wickTriggerVolMult * medVol12;
          if (strongReject) {
            const stop = m.rushExtreme - params.stopBufferAtr * atr;
            const breath = Math.min(bar.open, bar.close - 0.5 * (bar.close - stop));
            if (!m.filledBeforeRush && !m.consumedUnfilled && enabled.has("wick-unfilled-rush")) {
              m.consumedUnfilled = true;
              tryPush(
                "wick-unfilled-rush",
                "long",
                i,
                stop,
                m.wickTip,
                m.wickTip,
                breath,
                params.wickMinRR,
                "Râu trên H1 chưa lấp, giá vội xả xuống rồi bật",
              );
            } else if (m.filledBeforeRush && !m.consumedFilled && enabled.has("wick-filled-control")) {
              m.consumedFilled = true;
              tryPush(
                "wick-filled-control",
                "long",
                i,
                stop,
                m.wickTip,
                m.wickTip,
                breath,
                params.wickMinRR,
                "[Đối chứng] Đã lấp >=50% râu trên H1 trước khi xuống",
              );
            }
          }
        }
      }
    }

    // ── NHÁNH 2: SECOND-LEG EDGE (Xả hoảng loạn → Tích lũy dày → Xả tập 2) ─
    if (enabled.has("second-leg-edge")) {
      // A. Phát hiện Pha 1 (Shock / Liquidity Gap, loại slow-bleed)
      const lb = params.shockLookbackBars;
      let peakHi = -Infinity;
      let peakLo = Infinity;
      let peakVol = 0;
      for (let k = i - lb; k <= i; k++) {
        if (candles[k].high > peakHi) peakHi = candles[k].high;
        if (candles[k].low < peakLo) peakLo = candles[k].low;
        if (candles[k].volume > peakVol) peakVol = candles[k].volume;
      }
      const dropMove = peakHi - bar.low;
      const pumpMove = bar.high - peakLo;
      const hasVolShock = peakVol >= params.shockVolMult * medVol20;

      // Xả mạnh xuống (kỳ vọng canh Long ở xả tập 2)
      if (hasVolShock && dropMove >= params.shockMinAtr * atr && bar.low === peakLo) {
        const dup = shocks.some((s) => s.dir === "long" && !s.consumed && i - s.shockEndIndex <= 6);
        if (!dup) {
          shocks.push({
            dir: "long",
            shockOrigin: peakHi,
            shockExtreme: bar.low,
            shockPeakVol: peakVol,
            shockEndIndex: i,
            baseHigh: bar.high,
            baseLow: bar.low,
            baseBars: 0,
            secondLegActive: false,
            secondLegExtreme: Infinity,
            secondLegPeakVol: 0,
            secondLegStartIndex: -1,
            consumed: false,
          });
        }
      }
      // Bơm mạnh lên (kỳ vọng canh Short ở kéo tập 2)
      if (hasVolShock && pumpMove >= params.shockMinAtr * atr && bar.high === peakHi) {
        const dup = shocks.some((s) => s.dir === "short" && !s.consumed && i - s.shockEndIndex <= 6);
        if (!dup) {
          shocks.push({
            dir: "short",
            shockOrigin: peakLo,
            shockExtreme: bar.high,
            shockPeakVol: peakVol,
            shockEndIndex: i,
            baseHigh: bar.high,
            baseLow: bar.low,
            baseBars: 0,
            secondLegActive: false,
            secondLegExtreme: -Infinity,
            secondLegPeakVol: 0,
            secondLegStartIndex: -1,
            consumed: false,
          });
        }
      }

      // B. Cập nhật Pha 2 (tích lũy dày & vol dịu) → Pha 3 (xả/kéo tập 2 ở cái rìa)
      for (let k = shocks.length - 1; k >= 0; k--) {
        const s = shocks[k];
        if (s.consumed || i - s.shockEndIndex > params.baseMaxBars + 6) {
          shocks.splice(k, 1);
          continue;
        }
        if (i <= s.shockEndIndex) continue;

        const shockSize = Math.abs(s.shockOrigin - s.shockExtreme);
        if (s.dir === "long") {
          // Nếu giá bật hồi quá 55% cú xả mà chưa có tập 2 → "chấp nhận bỏ lỡ, không FOMO"
          if (!s.secondLegActive && bar.high > s.shockExtreme + 0.55 * shockSize) {
            shocks.splice(k, 1);
            continue;
          }
          if (!s.secondLegActive) {
            // Đang trong Pha 2: chờ đủ độ dày tích lũy trước khi mở cửa đón Pha 3
            if (s.baseBars < params.baseMinBars) {
              // Nếu giá rơi sâu tiếp ngay trong vài nến đầu → mở rộng cực trị Pha 1
              if (bar.low < s.shockExtreme - 0.8 * atr) {
                s.shockExtreme = bar.low;
                s.shockEndIndex = i;
                s.baseHigh = bar.high;
                s.baseLow = bar.low;
                s.baseBars = 0;
                if (bar.volume > s.shockPeakVol) s.shockPeakVol = bar.volume;
                continue;
              }
              s.baseHigh = Math.max(s.baseHigh, bar.high);
              s.baseLow = Math.min(s.baseLow, bar.low);
              s.baseBars++;
              continue;
            }
            // Đã đủ độ dày tối thiểu: kiểm tra biên tích lũy gọn & vol có dịu xuống không
            const baseCompact = s.baseHigh - s.baseLow <= params.baseMaxHeightAtr * atr;
            const avgRecentVol = (candles[i - 1].volume + candles[i - 2].volume + candles[i - 3].volume + candles[i - 4].volume) / 4;
            const cooled = avgRecentVol <= params.baseCoolVolRatio * s.shockPeakVol;

            if (bar.low < s.baseLow && baseCompact && cooled) {
              // Bắt đầu Pha 3 — cú dìm tập 2 xuyên cái rìa dưới!
              s.secondLegActive = true;
              s.secondLegStartIndex = i;
              s.secondLegExtreme = bar.low;
              s.secondLegPeakVol = bar.volume;
            } else if (bar.low < s.baseLow) {
              // Tích lũy quá rộng hoặc chưa dịu vol → loại
              shocks.splice(k, 1);
              continue;
            } else {
              s.baseHigh = Math.max(s.baseHigh, bar.high);
              s.baseLow = Math.min(s.baseLow, bar.low);
              s.baseBars++;
              continue;
            }
          }

          // Đang trong Pha 3 (cho tối đa 3 nến để hấp thụ và đóng giật lại vào trong cái rìa)
          if (s.secondLegActive) {
            s.secondLegExtreme = Math.min(s.secondLegExtreme, bar.low);
            s.secondLegPeakVol = Math.max(s.secondLegPeakVol, bar.volume);
            const stretch = s.baseLow - s.secondLegExtreme;
            if (stretch > params.secondLegMaxStretchAtr * atr || i - s.secondLegStartIndex > 3) {
              // Rơi xuyên thủng quá sâu hoặc không bật kịp → bên bán thắng, bỏ!
              shocks.splice(k, 1);
              continue;
            }
            const rng = bar.high - bar.low;
            const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
            const baseMedVol = medianVolBefore(candles, s.secondLegStartIndex, Math.min(12, s.baseBars));
            const absorbed = s.secondLegPeakVol >= params.secondLegVolMult * Math.max(baseMedVol, 1e-9);
            // "Đóng im": đóng giật lại TRÊN rìa tích lũy và ở top 40% cây nến
            if (absorbed && bar.close > s.baseLow && clv >= 0.6) {
              const stop = s.secondLegExtreme - params.stopBufferAtr * atr;
              const breath = s.baseLow; // không được đóng sệ lại dưới rìa nữa
              s.consumed = true;
              tryPush(
                "second-leg-edge",
                "long",
                i,
                stop,
                s.shockOrigin,
                s.baseLow,
                breath,
                params.secondLegMinRR,
                `Xả tập 2 ở rìa tích lũy ${s.baseBars} nến (vol hấp thụ)`,
              );
              shocks.splice(k, 1);
            }
          }
        } else {
          // Đối xứng SHORT (Bơm mạnh Pha 1 → Tích lũy dày Pha 2 → Kéo rướn tập 2 vượt rìa trên Pha 3)
          if (!s.secondLegActive && bar.low < s.shockExtreme - 0.55 * shockSize) {
            shocks.splice(k, 1);
            continue;
          }
          if (!s.secondLegActive) {
            if (s.baseBars < params.baseMinBars) {
              if (bar.high > s.shockExtreme + 0.8 * atr) {
                s.shockExtreme = bar.high;
                s.shockEndIndex = i;
                s.baseHigh = bar.high;
                s.baseLow = bar.low;
                s.baseBars = 0;
                if (bar.volume > s.shockPeakVol) s.shockPeakVol = bar.volume;
                continue;
              }
              s.baseHigh = Math.max(s.baseHigh, bar.high);
              s.baseLow = Math.min(s.baseLow, bar.low);
              s.baseBars++;
              continue;
            }
            const baseCompact = s.baseHigh - s.baseLow <= params.baseMaxHeightAtr * atr;
            const avgRecentVol = (candles[i - 1].volume + candles[i - 2].volume + candles[i - 3].volume + candles[i - 4].volume) / 4;
            const cooled = avgRecentVol <= params.baseCoolVolRatio * s.shockPeakVol;

            if (bar.high > s.baseHigh && baseCompact && cooled) {
              s.secondLegActive = true;
              s.secondLegStartIndex = i;
              s.secondLegExtreme = bar.high;
              s.secondLegPeakVol = bar.volume;
            } else if (bar.high > s.baseHigh) {
              shocks.splice(k, 1);
              continue;
            } else {
              s.baseHigh = Math.max(s.baseHigh, bar.high);
              s.baseLow = Math.min(s.baseLow, bar.low);
              s.baseBars++;
              continue;
            }
          }

          if (s.secondLegActive) {
            s.secondLegExtreme = Math.max(s.secondLegExtreme, bar.high);
            s.secondLegPeakVol = Math.max(s.secondLegPeakVol, bar.volume);
            const stretch = s.secondLegExtreme - s.baseHigh;
            if (stretch > params.secondLegMaxStretchAtr * atr || i - s.secondLegStartIndex > 3) {
              shocks.splice(k, 1);
              continue;
            }
            const rng = bar.high - bar.low;
            const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
            const baseMedVol = medianVolBefore(candles, s.secondLegStartIndex, Math.min(12, s.baseBars));
            const absorbed = s.secondLegPeakVol >= params.secondLegVolMult * Math.max(baseMedVol, 1e-9);
            if (absorbed && bar.close < s.baseHigh && clv <= 0.4) {
              const stop = s.secondLegExtreme + params.stopBufferAtr * atr;
              const breath = s.baseHigh;
              s.consumed = true;
              tryPush(
                "second-leg-edge",
                "short",
                i,
                stop,
                s.shockOrigin,
                s.baseHigh,
                breath,
                params.secondLegMinRR,
                `Kéo rướn tập 2 ở rìa tích lũy ${s.baseBars} nến (vol hấp thụ)`,
              );
              shocks.splice(k, 1);
            }
          }
        }
      }
    }

    // ── NHÁNH 3: DAILY RIM RECLAIM (Cái Rìa Daily + Chuỗi Daily + Anti-Sệ) ──
    if (enabled.has("daily-rim-reclaim") && d1Completed.length >= 2) {
      const d = readDailyState(d1Completed);
      const allowLong = (d.chain === "bull" || d.chain === "inside") && d.rimLong != null && d.prevHigh != null;
      const allowShort = (d.chain === "bear" || d.chain === "inside") && d.rimShort != null && d.prevLow != null;

      if (allowLong && !dailyLongDone) {
        const rim = d.rimLong!;
        if (bar.low <= rim) {
          if (i - dailyLastTouchLong > 3) dailyTouchCountLong++;
          dailyLastTouchLong = i;
          dailySweepExtremeLong = Math.min(dailySweepExtremeLong, bar.low);
          dailySweepPeakVolLong = Math.max(dailySweepPeakVolLong, bar.volume);
        }
        if (bar.close < rim) dailyOutsideLong++;
        else if (dailySweepExtremeLong < Infinity) {
          // Giá đã đóng giật ngược lên TRÊN rìa Daily
          const rng = bar.high - bar.low;
          const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
          const fresh = dailyTouchCountLong <= params.dailyRimMaxTouches;
          const notSagging = dailyOutsideLong <= params.dailyRimMaxOutsideBars;
          const hasVol = dailySweepPeakVolLong >= params.dailyRimVolMult * medVol20;
          if (fresh && notSagging && hasVol && bar.close > bar.open && clv >= 0.6) {
            const stop = dailySweepExtremeLong - params.stopBufferAtr * atr;
            dailyLongDone = true;
            tryPush(
              "daily-rim-reclaim",
              "long",
              i,
              stop,
              d.prevHigh!,
              rim,
              rim,
              params.dailyRimMinRR,
              `Quét rìa Daily (${d.chain === "inside" ? "Mod3" : `chuỗi ${d.chainLen}D xanh`}) + đóng im`,
            );
          }
          // Reset pha quét hiện tại
          dailySweepExtremeLong = Infinity;
          dailySweepPeakVolLong = 0;
          dailyOutsideLong = 0;
        }
      }

      if (allowShort && !dailyShortDone) {
        const rim = d.rimShort!;
        if (bar.high >= rim) {
          if (i - dailyLastTouchShort > 3) dailyTouchCountShort++;
          dailyLastTouchShort = i;
          dailySweepExtremeShort = Math.max(dailySweepExtremeShort, bar.high);
          dailySweepPeakVolShort = Math.max(dailySweepPeakVolShort, bar.volume);
        }
        if (bar.close > rim) dailyOutsideShort++;
        else if (dailySweepExtremeShort > -Infinity) {
          const rng = bar.high - bar.low;
          const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
          const fresh = dailyTouchCountShort <= params.dailyRimMaxTouches;
          const notPressing = dailyOutsideShort <= params.dailyRimMaxOutsideBars;
          const hasVol = dailySweepPeakVolShort >= params.dailyRimVolMult * medVol20;
          if (fresh && notPressing && hasVol && bar.close < bar.open && clv <= 0.4) {
            const stop = dailySweepExtremeShort + params.stopBufferAtr * atr;
            dailyShortDone = true;
            tryPush(
              "daily-rim-reclaim",
              "short",
              i,
              stop,
              d.prevLow!,
              rim,
              rim,
              params.dailyRimMinRR,
              `Quét rìa Daily (${d.chain === "inside" ? "Mod3" : `chuỗi ${d.chainLen}D đỏ`}) + đóng im`,
            );
          }
          dailySweepExtremeShort = -Infinity;
          dailySweepPeakVolShort = 0;
          dailyOutsideShort = 0;
        }
      }
    }

    // ── NHÁNH 4: VOL DEFINE TREND + RETEST BẢO VỆ (Thuận lực phá vỡ, Live 16/12/2026) ──
    if (enabled.has("vol-define-retest") && i >= params.volDefLookbackBreak + 2) {
      // A. Phát hiện cây nến Volume đột biến phá vỡ đóng dứt khoát (Effort = Result → định hình trend!)
      const rng = bar.high - bar.low;
      const body = Math.abs(bar.close - bar.open);
      const clv = rng > 0 ? (bar.close - bar.low) / rng : 0.5;
      const volSpike = bar.volume >= params.volDefVolMult * medVol20;

      if (volSpike && body >= params.volDefMinBodyAtr * atr) {
        let prevHi = -Infinity;
        let prevLo = Infinity;
        for (let k = i - params.volDefLookbackBreak; k < i; k++) {
          if (candles[k].high > prevHi) prevHi = candles[k].high;
          if (candles[k].low < prevLo) prevLo = candles[k].low;
        }
        // Phá vỡ tăng dứt khoát (đóng trên đỉnh cũ & đóng ở top 30% nến)
        if (bar.close > prevHi && bar.close > bar.open && clv >= 0.7) {
          volZones.push({
            dir: "long",
            createdIndex: i,
            expiresIndex: i + params.volDefMaxWaitBars,
            invalidation: bar.low,
            zoneNear: (bar.open + bar.close) / 2,
            zoneFar: bar.low,
            departed: false,
            touched: false,
            retestExtreme: Infinity,
            consumed: false,
          });
        }
        // Phá vỡ giảm dứt khoát (đóng dưới đáy cũ & đóng ở bottom 30% nến)
        if (bar.close < prevLo && bar.close < bar.open && clv <= 0.3) {
          volZones.push({
            dir: "short",
            createdIndex: i,
            expiresIndex: i + params.volDefMaxWaitBars,
            invalidation: bar.high,
            zoneNear: (bar.open + bar.close) / 2,
            zoneFar: bar.high,
            departed: false,
            touched: false,
            retestExtreme: -Infinity,
            consumed: false,
          });
        }
      }

      // B. Theo dõi "chạy vòng vòng" hồi về vùng cây vol định hình → bảo vệ & đi tiếp thuận hướng
      for (let k = volZones.length - 1; k >= 0; k--) {
        const z = volZones[k];
        if (z.consumed || i > z.expiresIndex) {
          volZones.splice(k, 1);
          continue;
        }
        if (i <= z.createdIndex) continue;

        if (z.dir === "long") {
          // Đóng xuyên đáy cây vol định hình → bên mua mất bảo vệ, bỏ!
          if (bar.close < z.invalidation) {
            volZones.splice(k, 1);
            continue;
          }
          // Cần ít nhất 1 nến rời trên zoneNear (chạy vòng vòng) rồi mới tính retest
          if (!z.departed) {
            if (bar.low > z.zoneNear) z.departed = true;
            else if (i - z.createdIndex >= 2 && bar.close > z.zoneNear) z.departed = true;
            continue;
          }
          if (bar.low <= z.zoneNear) {
            z.touched = true;
            z.retestExtreme = Math.min(z.retestExtreme, bar.low);
          }
          if (z.touched) {
            const cRng = bar.high - bar.low;
            const cClv = cRng > 0 ? (bar.close - bar.low) / cRng : 0.5;
            const protectedVol = bar.volume >= params.volDefRetestVolMult * medVol12;
            // Nến xanh bật lên từ vùng bảo vệ (nằm trên cây vol định hình)
            if (protectedVol && bar.close > bar.open && bar.close > z.zoneNear && cClv >= 0.6) {
              const stop = Math.min(z.invalidation, z.retestExtreme) - params.stopBufferAtr * atr;
              const risk = bar.close - stop;
              const target = bar.close + params.volDefTargetR * risk;
              z.consumed = true;
              tryPush(
                "vol-define-retest",
                "long",
                i,
                stop,
                target,
                z.zoneNear,
                z.zoneNear,
                2.0,
                "Cây vol bự định hình trend tăng + retest có vol bảo vệ",
                { originTime: candles[z.createdIndex].openTime, zoneLow: z.invalidation, zoneHigh: z.zoneNear },
              );
              volZones.splice(k, 1);
            }
          }
        } else {
          if (bar.close > z.invalidation) {
            volZones.splice(k, 1);
            continue;
          }
          if (!z.departed) {
            if (bar.high < z.zoneNear) z.departed = true;
            else if (i - z.createdIndex >= 2 && bar.close < z.zoneNear) z.departed = true;
            continue;
          }
          if (bar.high >= z.zoneNear) {
            z.touched = true;
            z.retestExtreme = Math.max(z.retestExtreme, bar.high);
          }
          if (z.touched) {
            const cRng = bar.high - bar.low;
            const cClv = cRng > 0 ? (bar.close - bar.low) / cRng : 0.5;
            const protectedVol = bar.volume >= params.volDefRetestVolMult * medVol12;
            if (protectedVol && bar.close < bar.open && bar.close < z.zoneNear && cClv <= 0.4) {
              const stop = Math.max(z.invalidation, z.retestExtreme) + params.stopBufferAtr * atr;
              const risk = stop - bar.close;
              const target = bar.close - params.volDefTargetR * risk;
              z.consumed = true;
              tryPush(
                "vol-define-retest",
                "short",
                i,
                stop,
                target,
                z.zoneNear,
                z.zoneNear,
                2.0,
                "Cây vol bự định hình trend giảm + retest có vol bảo vệ",
                { originTime: candles[z.createdIndex].openTime, zoneLow: z.zoneNear, zoneHigh: z.invalidation },
              );
              volZones.splice(k, 1);
            }
          }
        }
      }
    }
  }

  return signals;
}

/**
 * Tiện ích chấm "nhãn cảm giác bối cảnh" cho BẤT KỲ điểm vào lệnh nào (kể cả lệnh từ `key-volume.ts`),
 * chỉ sử dụng nến `0..barIndex` (zero-lookahead) để kiểm chứng lớp duyệt theo cảm giác.
 */
export function evaluateFeelContextAt(
  candles: Candle[],
  barIndex: number,
  dir: FeelDir,
): FeelContextTags {
  const slice = candles.slice(0, barIndex + 1);
  const atr = computeAtr14(slice, 14);
  const d1Completed: CompletedBucket[] = [];
  let d1Cur: OnlineBucket | null = null;
  for (let i = 0; i < slice.length; i++) {
    const res = updateBucket(d1Cur, d1Completed, slice[i], i, D1);
    d1Cur = res.cur;
  }
  return buildContextTags(slice, barIndex, dir, atr[barIndex] ?? 0, d1Completed, []);
}

/**
 * Định dạng 1 dòng ngắn gọn các nhãn cảm giác đã kiểm chứng để hiển thị trên thẻ duyệt Telegram
 * (`emoji = true` cho caption Telegram; `emoji = false` cho ảnh SVG/resvg vì font DejaVu Sans
 * không có glyph emoji màu).
 */
export function formatFeelLine(tags: FeelContextTags, symbol: string, emoji = true): string {
  const isGold = /^XAU/i.test(symbol);
  const warn = emoji ? "⚠️ " : "[!] ";
  const prefix = emoji ? "🧭 " : "Cảm giác: ";
  const parts: string[] = [];

  if (tags.dailyChain === "bull" || tags.dailyChain === "bear") {
    const color = tags.dailyChain === "bull" ? "xanh" : "đỏ";
    const align = tags.alignedDaily === true
      ? `Thuận ${tags.dailyChainLen}D ${color}`
      : `${warn}Ngược ${tags.dailyChainLen}D ${color}`;
    parts.push(align);
  } else if (tags.dailyChain === "inside") {
    parts.push("D1 Inside/Mod3");
  } else {
    parts.push("D1 Sideway");
  }

  parts.push(
    tags.dailyZone === "rim" ? "Cái rìa D1"
      : tags.dailyZone === "mid" ? `${warn}Giữa sóng D1`
      : "Biên đẩy D1",
  );

  if (tags.saggingOrPressing) parts.push(`${warn}Giá sệ/dồn`);
  if (tags.vShapeAgainst) parts.push(`${warn}V-shape ngược`);
  if (tags.approach === "slow-bleed") parts.push(`${warn}Trượt nhỏ giọt`);
  else if (tags.approach === "impulse") parts.push("Lao mạnh");

  const sessMap: Record<FeelContextTags["session"], string> = {
    asia: "Phiên Á",
    london: "Phiên Âu",
    ny: "Phiên Mỹ",
    off: isGold ? `${warn}Ngoài giờ (21-24 UTC)` : "Cuối Mỹ (21-24 UTC)",
  };
  parts.push(sessMap[tags.session]);
  return `${prefix}${parts.join(" · ")}`;
}

// ── Bộ mô phỏng giao dịch + 4 chế độ quản trị lệnh (bảo thủ: SL trước TP) ──

interface OpenFeelPos {
  signal: FeelSignal;
  entryIndex: number;
  entry: number;
  initialSL: number;
  risk: number;
  slNow: number;
  target: number;
  partialPrice: number;
  partialTaken: boolean;
  bankedGrossR: number;
  remFraction: number;
  mfeR: number;
  maeR: number;
}

function finalizeFeelTrade(
  symbol: string,
  candles: Candle[],
  pos: OpenFeelPos,
  exitIndex: number,
  exitPrice: number,
  reason: FeelTrade["reason"],
): FeelTrade {
  const dir = pos.signal.dir;
  const remR = (dir === "long" ? exitPrice - pos.entry : pos.entry - exitPrice) / pos.risk;
  const grossR = pos.bankedGrossR + pos.remFraction * remR;

  const stopPct = pos.risk / pos.entry;
  const holdMs = Math.max(0, candles[exitIndex].openTime - candles[pos.entryIndex].openTime);
  const fundingFrac = (CONFIG.costs.fundingPer8hPct / 100) * (holdMs / (8 * 3_600_000));
  const takerRtFrac = (2 * (CONFIG.costs.takerFeePct + CONFIG.costs.slippagePct)) / 100; // 0.14%
  const lowFeeRtFrac = 0.0002; // 0.02% (Vàng/FX broker)
  const makerRtFrac = 0.0004; // 0.04% (maker 2 chiều)

  const costR = (takerRtFrac + fundingFrac) / stopPct;
  const lowFeeCostR = lowFeeRtFrac / stopPct;
  const makerCostR = (makerRtFrac + fundingFrac) / stopPct;

  return {
    symbol,
    branch: pos.signal.branch,
    dir,
    entryIndex: pos.entryIndex,
    entryTime: candles[pos.entryIndex].openTime,
    entry: pos.entry,
    initialSL: pos.initialSL,
    target: pos.target,
    exitIndex,
    exitTime: candles[exitIndex].openTime,
    exitPrice,
    reason,
    grossR,
    costR,
    netR: grossR - costR,
    netLowFeeR: grossR - lowFeeCostR,
    netMakerR: grossR - makerCostR,
    mfeR: pos.mfeR,
    maeR: pos.maeR,
    holdBars: exitIndex - pos.entryIndex,
    partialTaken: pos.partialTaken,
    tags: pos.signal.tags,
  };
}

export function runFeelBacktest(
  symbol: string,
  candles: Candle[],
  params: FeelParams = DEFAULT_FEEL_PARAMS,
): { signals: FeelSignal[]; trades: FeelTrade[] } {
  const signals = detectFeelSignals(candles, params);
  const trades: FeelTrade[] = [];
  if (!signals.length) return { signals, trades };

  const atr = computeAtr14(candles, 14);
  const classicSwings = params.exitMode === "be-2r-swing" ? findSwings(candles, 2, 2) : [];
  const ibSwings = params.exitMode === "fx-hold-sl" || params.exitMode === "fx-anti-nhay"
    ? findInsideBarSwings(candles)
    : [];

  const swingsByConfirm = new Map<number, Swing[]>();
  const activeSwingList = params.exitMode === "be-2r-swing" ? classicSwings : ibSwings;
  for (const s of activeSwingList) {
    const arr = swingsByConfirm.get(s.confirmIndex) ?? [];
    arr.push(s);
    swingsByConfirm.set(s.confirmIndex, arr);
  }

  const signalsByIndex = new Map<number, FeelSignal[]>();
  for (const sig of signals) {
    const arr = signalsByIndex.get(sig.index) ?? [];
    arr.push(sig);
    signalsByIndex.set(sig.index, arr);
  }

  let pos: OpenFeelPos | null = null;
  let cooldownUntil = -1;

  for (let i = 1; i < candles.length; i++) {
    const bar = candles[i];

    // 1. Vào lệnh từ tín hiệu ở nến đóng liền trước (`i - 1`) tại OPEN của nến `i`.
    if (!pos && i >= cooldownUntil) {
      const due = signalsByIndex.get(i - 1);
      if (due?.length) {
        // Ưu tiên tín hiệu có RR cao hơn nếu cùng nến có >1 nhánh kích
        const sig = [...due].sort((a, b) => b.rr - a.rr)[0];
        const entry = bar.open;
        const long = sig.dir === "long";
        const stillValid = long ? entry > sig.stop && entry < sig.target : entry < sig.stop && entry > sig.target;
        if (stillValid) {
          const risk = Math.abs(entry - sig.stop);
          const partialR = params.exitMode === "be-2r-swing" ? 2 : params.partialAtR;
          const partialPrice = long ? entry + partialR * risk : entry - partialR * risk;
          pos = {
            signal: sig,
            entryIndex: i,
            entry,
            initialSL: sig.stop,
            risk,
            slNow: sig.stop,
            target: sig.target,
            partialPrice,
            partialTaken: false,
            bankedGrossR: 0,
            remFraction: 1,
            mfeR: 0,
            maeR: 0,
          };
        }
      }
    }

    if (!pos) continue;

    // 2. Đánh giá nến `i` (bảo thủ: nếu chạm cả SL lẫn TP trong cùng nến → SL trước).
    const long = pos.signal.dir === "long";
    const stopHit = long ? bar.low <= pos.slNow : bar.high >= pos.slNow;
    const targetHit = long ? bar.high >= pos.target : bar.low <= pos.target;
    const favR = (long ? bar.high - pos.entry : pos.entry - bar.low) / pos.risk;
    const advR = (long ? pos.entry - bar.low : bar.high - pos.entry) / pos.risk;
    pos.mfeR = Math.max(pos.mfeR, favR);
    pos.maeR = Math.max(pos.maeR, advR);

    if (stopHit) {
      const isPosStop = long ? pos.slNow >= pos.entry : pos.slNow <= pos.entry;
      const reason = isPosStop || pos.partialTaken ? "positive-stop" : "stop";
      trades.push(finalizeFeelTrade(symbol, candles, pos, i, pos.slNow, reason));
      pos = null;
      cooldownUntil = i + params.cooldownBars;
      continue;
    }

    // Kiểm tra chốt một phần (nếu mode có partial và TP xa hơn partialPrice)
    const usesPartial = params.exitMode !== "fixed" && params.partialFraction > 0;
    const partialEligible = Math.abs(pos.target - pos.entry) > Math.abs(pos.partialPrice - pos.entry);
    const partialHit = long ? bar.high >= pos.partialPrice : bar.low <= pos.partialPrice;

    if (usesPartial && partialEligible && !pos.partialTaken && partialHit) {
      const partialR = Math.abs(pos.partialPrice - pos.entry) / pos.risk;
      pos.partialTaken = true;
      pos.bankedGrossR += params.partialFraction * partialR;
      pos.remFraction = 1 - params.partialFraction;
      // Điểm khác biệt cốt lõi:
      // - `be-2r-swing` (bot cũ): lập tức kéo SL về BE (dễ bị đá non khi giá nhây).
      // - `fx-hold-sl` / `fx-anti-nhay`: GIỮ NGUYÊN SL gốc (đã bỏ túi 0.75R), chờ swing thật mới dời!
      if (params.exitMode === "be-2r-swing") {
        pos.slNow = pos.entry;
      }
    }

    if (targetHit) {
      trades.push(finalizeFeelTrade(symbol, candles, pos, i, pos.target, "target"));
      pos = null;
      cooldownUntil = i + params.cooldownBars;
      continue;
    }

    // 3. Cảm giác "Đi là đi luôn / Cho nó thở tới đó thôi" (`fx-anti-nhay`)
    if (
      params.exitMode === "fx-anti-nhay" &&
      !pos.partialTaken &&
      i > pos.entryIndex &&
      i - pos.entryIndex <= params.antiNhayBars &&
      pos.mfeR < params.antiNhayMinMfeR
    ) {
      // Đóng cửa ngược sâu quá 50% khoảng SL (hoặc xuyên ranh giới breathLevel về phía SL)
      const halfLossPrice = long ? pos.entry - 0.5 * pos.risk : pos.entry + 0.5 * pos.risk;
      const breached = long ? bar.close <= halfLossPrice : bar.close >= halfLossPrice;
      if (breached) {
        trades.push(finalizeFeelTrade(symbol, candles, pos, i, bar.close, "anti-nhay"));
        pos = null;
        cooldownUntil = i + params.cooldownBars;
        continue;
      }
    }

    // 4. Trailing SL sau khi đã chốt một phần
    if (pos.partialTaken && params.exitMode !== "fixed") {
      const confirmedHere = swingsByConfirm.get(i) ?? [];
      for (const sw of confirmedHere) {
        if (sw.index <= pos.entryIndex) continue;
        const okSwing = long
          ? sw.type === "low" && sw.price > pos.entry
          : sw.type === "high" && sw.price < pos.entry;
        if (!okSwing) continue;
        const cand = long
          ? sw.price - params.stopBufferAtr * atr[i]
          : sw.price + params.stopBufferAtr * atr[i];
        const improves = long
          ? cand > pos.slNow && cand < bar.close
          : cand < pos.slNow && cand > bar.close;
        if (improves) pos.slNow = cand;
      }
    }
  }

  return { signals, trades };
}
