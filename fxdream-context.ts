/**
 * fxdream-context.ts — Tầng bối cảnh khách quan OHLC & tính toán Copilot rút từ 16 bài masterclass FX Dream:
 *   - `#39` (ZVxHCMsr-_4): Chuỗi nến Daily 2 nguyên tắc (sống còn + mở rộng vs tạm dừng sideway) + Inside Bar 3 nến xác nhận (C3 đóng vượt OPEN của C1).
 *   - `#45`/`#46` (RpMCbMwLUP4, p3Kl3hqehiU): Biên Mother Bar Daily — hạn chế đuổi lệnh sát cạnh đối diện.
 *   - `#35`/`#14` (OHuMWoguDgg, OWY-f8fqixE): Độ tươi vùng Key (Phát 1 / Phát 2 / Nhai nát ≥3 lần).
 *   - `#36`/`#37` (ZO2TzgxjNtk, i75DF3Jg9n0): Biên độ (Room-to-Run tới swing cản gần nhất tính theo R) & SL Dương cộng phí.
 *   - `#18`/`#46` (11RAXfvBPkw, p3Kl3hqehiU): Gợi ý SL rộng 2× né quét râu (giữ nguyên $ rủi ro bằng giảm khối lượng).
 *
 * Bảo đảm ZERO-LOOKAHEAD: mọi nến Daily đều dựng duy nhất từ các ngày UTC ĐÃ ĐÓNG TRƯỚC nến M15 đang xét.
 */

import { Candle, findSwings, TF_MS } from "./types";

export type CopilotDir = "long" | "short";
export type MacroBias = "both" | "long" | "short" | "off";

export interface DailyOhlcState {
  /** Hướng chuỗi Daily theo Nguyên tắc 1 (#39): Low nến xanh cuối / High nến đỏ cuối chưa gãy. */
  chainDir: "bull" | "bear" | "neutral";
  /** Số nến Daily liên tiếp giữ chuỗi. */
  chainLen: number;
  /** Nguyên tắc 2 (#39): nến cùng màu mới nhất có đóng vượt cực trị nến cùng màu trước đó không. */
  expanding: boolean;
  /** Mốc sinh tử của chuỗi (Low nến xanh cuối hoặc High nến đỏ cuối). */
  invalidationLevel: number | null;
  /** Mother Bar Daily đang bao trùm (nếu có). */
  motherBar: { low: number; high: number; openTime: number; barsInside: number } | null;
  /** Vị trí giá hiện tại trong biên Mother Bar (0 = đáy, 1 = đỉnh); null nếu không có MB hoặc ở ngoài. */
  mbPosition: number | null;
  /** Đang đứng sát cạnh đối diện Mother Bar (Long ở ≥75% biên hoặc Short ở ≤25% biên). */
  atOpposingMbEdge: boolean;
  /** Inside Bar 3 nến xác nhận (#39) vừa hoàn thành ở 3 ngày gần nhất: C2 trong C1, C3 đóng vượt Open C1. */
  ib3: { dir: CopilotDir; zoneLow: number; zoneHigh: number; c1Open: number } | null;
}

export interface CopilotContext {
  daily: DailyOhlcState;
  /** Có thuận chiều chuỗi Daily không (null khi Daily neutral). */
  alignedDaily: boolean | null;
  /** Số lần giá đã chạm cụm quanh Key từ lúc sinh Key (1 = Phát 1 tươi, 2 = 50/50, >=3 = nhai nhiều). */
  keyTouchCount: number | null;
  /** Khoảng cách từ entry tới swing đối diện gần nhất (M15/H1), tính bằng R; null nếu không thấy cản gần. */
  roomToSwingR: number | null;
  /** Mức giá swing cản gần nhất (nếu có). */
  nearestBarrier: number | null;
  /** SL rộng 2× (né quét râu theo #18/#46). */
  wideStop: number;
  /** Phiên giao dịch theo giờ VN (Á / Âu / Mỹ / Đêm). */
  sessionLabel: string;
}

const DAY_MS = TF_MS["1d"];
const M15_MS = TF_MS["15m"];

/** Tổng hợp các nến Daily UTC ĐÃ ĐÓNG hoàn toàn trước thời điểm `nowBarOpenTime` (zero-lookahead). */
export function buildCompletedDailyCandles(m15Bars: Candle[], endIdx: number): Candle[] {
  if (endIdx < 0 || !m15Bars.length) return [];
  const curDayStart = Math.floor(m15Bars[endIdx].openTime / DAY_MS) * DAY_MS;
  const days: Candle[] = [];
  let cur: Candle | null = null;
  let dayStart = -1;
  for (let i = 0; i <= endIdx; i++) {
    const b = m15Bars[i];
    const d = Math.floor(b.openTime / DAY_MS) * DAY_MS;
    if (d >= curDayStart) break;
    if (d !== dayStart) {
      if (cur) days.push(cur);
      dayStart = d;
      cur = {
        openTime: d,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume,
        quoteVolume: b.quoteVolume ?? 0,
        takerBuyVolume: b.takerBuyVolume ?? 0,
      };
    } else if (cur) {
      if (b.high > cur.high) cur.high = b.high;
      if (b.low < cur.low) cur.low = b.low;
      cur.close = b.close;
      cur.volume += b.volume;
      cur.quoteVolume = (cur.quoteVolume ?? 0) + (b.quoteVolume ?? 0);
      cur.takerBuyVolume = (cur.takerBuyVolume ?? 0) + (b.takerBuyVolume ?? 0);
    }
  }
  if (cur) days.push(cur);
  return days;
}

/** Phân tích máy trạng thái OHLC Daily (#39, #45, #46) từ các ngày đã đóng. */
export function analyzeDailyOhlcState(daily: Candle[], currentPrice: number, dir: CopilotDir): DailyOhlcState {
  if (daily.length < 3) {
    return {
      chainDir: "neutral",
      chainLen: 0,
      expanding: false,
      invalidationLevel: null,
      motherBar: null,
      mbPosition: null,
      atOpposingMbEdge: false,
      ib3: null,
    };
  }

  // Lọc các nến Daily thực chất (bỏ qua nến thân siêu nhỏ nằm gọn trong nến mẹ trước đó — #39 [05:01]).
  const effective: Candle[] = [];
  for (const c of daily) {
    const prev = effective.at(-1);
    if (prev) {
      const prevRange = prev.high - prev.low;
      const body = Math.abs(c.close - c.open);
      const inside = c.high <= prev.high && c.low >= prev.low;
      if (inside && prevRange > 0 && body <= 0.2 * prevRange) continue;
    }
    effective.push(c);
  }
  const src = effective.length >= 2 ? effective : daily;
  const last = src[src.length - 1];
  const lastBull = last.close >= last.open;
  const chainDir: "bull" | "bear" | "neutral" = lastBull ? "bull" : "bear";

  // Đếm độ dài chuỗi cùng màu giữ nguyên Nguyên tắc 1 (#39).
  let chainLen = 1;
  for (let i = src.length - 2; i >= 0; i--) {
    const c = src[i];
    const isBull = c.close >= c.open;
    if (isBull !== lastBull) break;
    chainLen++;
  }

  // Nguyên tắc 2 (#39): nến mới nhất có đóng vượt cực trị của nến cùng màu trước đó không?
  let prevSame: Candle | null = null;
  for (let i = src.length - 2; i >= Math.max(0, src.length - 6); i--) {
    if ((src[i].close >= src[i].open) === lastBull) {
      prevSame = src[i];
      break;
    }
  }
  const expanding = prevSame != null
    ? (lastBull ? last.close > prevSame.high : last.close < prevSame.low)
    : false;
  const invalidationLevel = lastBull ? last.low : last.high;

  // Tìm Mother Bar Daily đang bao trùm (trong 14 ngày gần nhất).
  let motherBar: DailyOhlcState["motherBar"] = null;
  const lookStart = Math.max(0, daily.length - 15);
  for (let i = daily.length - 2; i >= lookStart; i--) {
    const mb = daily[i];
    let allInside = true;
    let count = 0;
    for (let j = i + 1; j < daily.length; j++) {
      if (daily[j].high <= mb.high && daily[j].low >= mb.low) count++;
      else {
        allInside = false;
        break;
      }
    }
    if (allInside && count >= 1 && mb.high > mb.low) {
      motherBar = { low: mb.low, high: mb.high, openTime: mb.openTime, barsInside: count };
    }
  }
  let mbPosition: number | null = null;
  let atOpposingMbEdge = false;
  if (motherBar && currentPrice >= motherBar.low && currentPrice <= motherBar.high) {
    mbPosition = (currentPrice - motherBar.low) / (motherBar.high - motherBar.low);
    atOpposingMbEdge = dir === "long" ? mbPosition >= 0.75 : mbPosition <= 0.25;
  }

  // Inside Bar 3 nến xác nhận kiểu FXDream (#39 [08:56]): C2 nằm trong C1, C3 đóng vượt OPEN của C1.
  let ib3: DailyOhlcState["ib3"] = null;
  const c1 = daily[daily.length - 3];
  const c2 = daily[daily.length - 2];
  const c3 = daily[daily.length - 1];
  const c2InsideC1 = c2.high <= c1.high && c2.low >= c1.low;
  if (c2InsideC1) {
    const c1Red = c1.close < c1.open;
    const c1Green = c1.close > c1.open;
    if (c1Red && c3.close > c1.open) {
      ib3 = { dir: "long", zoneLow: Math.min(c1.low, c2.low), zoneHigh: Math.max(c1.open, c2.high), c1Open: c1.open };
    } else if (c1Green && c3.close < c1.open) {
      ib3 = { dir: "short", zoneLow: Math.min(c1.open, c2.low), zoneHigh: Math.max(c1.high, c2.high), c1Open: c1.open };
    }
  }

  return { chainDir, chainLen, expanding, invalidationLevel, motherBar, mbPosition, atOpposingMbEdge, ib3 };
}

/** Đếm số cụm chạm vào vùng Key (cách nhau > 60 phút tính là 1 lần chạm riêng) từ lúc sinh Key tới `endIdx`. */
export function countKeyTouches(
  m15Bars: Candle[],
  endIdx: number,
  keyPrice: number | null,
  keyEventTime: number | null,
  atrVal: number,
): number | null {
  if (keyPrice == null || !(atrVal > 0)) return null;
  const tol = 0.35 * atrVal;
  const startTime = keyEventTime != null ? keyEventTime + 2 * M15_MS : m15Bars[Math.max(0, endIdx - 480)].openTime;
  let touches = 0;
  let lastTouchTime = -Infinity;
  for (let i = Math.max(0, endIdx - 1400); i <= endIdx; i++) {
    const b = m15Bars[i];
    if (b.openTime < startTime) continue;
    if (b.low <= keyPrice + tol && b.high >= keyPrice - tol) {
      if (b.openTime - lastTouchTime >= 4 * M15_MS) {
        touches++;
        lastTouchTime = b.openTime;
      }
    }
  }
  return Math.max(1, touches);
}

/**
 * Đo Biên độ (`Biên độ` / Room-to-Run, #36 & #37): khoảng cách từ entry tới swing đối diện gần nhất
 * (pivot 3/3 trên M15 trong 96 nến = 24 giờ gần nhất), quy đổi ra bội số R.
 */
export function computeRoomToSwingR(
  m15Bars: Candle[],
  endIdx: number,
  entry: number,
  stop: number,
  dir: CopilotDir,
): { roomR: number | null; barrier: number | null } {
  const risk = Math.abs(entry - stop);
  if (!(risk > 0)) return { roomR: null, barrier: null };
  const from = Math.max(0, endIdx - 120);
  const slice = m15Bars.slice(from, endIdx + 1);
  const swings = findSwings(slice, 3, 3);
  let nearest: number | null = null;
  for (const s of swings) {
    if (dir === "long") {
      if (s.type === "high" && s.price > entry) {
        if (nearest == null || s.price < nearest) nearest = s.price;
      }
    } else {
      if (s.type === "low" && s.price < entry) {
        if (nearest == null || s.price > nearest) nearest = s.price;
      }
    }
  }
  if (nearest == null) return { roomR: null, barrier: null };
  return { roomR: Math.abs(nearest - entry) / risk, barrier: nearest };
}

/** Phiên giao dịch theo giờ VN (UTC+7). */
export function sessionLabelVn(ms: number): string {
  const h = Number(new Date(ms).toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })) % 24;
  if (h >= 19 || h < 2) return "Phiên Mỹ (thanh khoản cao)";
  if (h >= 13 && h < 19) return "Phiên Âu";
  if (h >= 7 && h < 13) return "Phiên Á";
  return "Đêm muộn (02–07h VN)";
}

/** Mức SL Dương (#37): giá vào cộng bù phí 2 chiều (~0,14% taker) + đệm nhỏ "tô phở" (~0,04%). */
export function positiveStopPrice(entry: number, dir: CopilotDir, feeBufferFrac = 0.0018): number {
  return dir === "long" ? entry * (1 + feeBufferFrac) : entry * (1 - feeBufferFrac);
}

/** Gợi ý SL rộng 2× (#18 2× Fibo / #46 né quét râu nông). */
export function wideStopPrice(entry: number, stop: number, dir: CopilotDir): number {
  const risk = Math.abs(entry - stop);
  return dir === "long" ? entry - 2 * risk : entry + 2 * risk;
}

/** Đánh giá trọn gói bối cảnh Copilot tại nến `endIdx` (hoàn toàn zero-lookahead). */
export function evaluateCopilotContext(
  m15Bars: Candle[],
  endIdx: number,
  dir: CopilotDir,
  entry: number,
  stop: number,
  keyPrice: number | null,
  keyEventTime: number | null,
  atrVal: number,
): CopilotContext {
  const dailyBars = buildCompletedDailyCandles(m15Bars, endIdx);
  const daily = analyzeDailyOhlcState(dailyBars, entry, dir);
  const alignedDaily = daily.chainDir === "neutral"
    ? null
    : (dir === "long" ? daily.chainDir === "bull" : daily.chainDir === "bear");
  const keyTouchCount = countKeyTouches(m15Bars, endIdx, keyPrice, keyEventTime, atrVal);
  const { roomR, barrier } = computeRoomToSwingR(m15Bars, endIdx, entry, stop, dir);
  const wideStop = wideStopPrice(entry, stop, dir);
  const closeTime = m15Bars[endIdx].openTime + M15_MS;
  return {
    daily,
    alignedDaily,
    keyTouchCount,
    roomToSwingR: roomR,
    nearestBarrier: barrier,
    wideStop,
    sessionLabel: sessionLabelVn(closeTime),
  };
}

function fmtNum(n: number): string {
  const digits = Math.abs(n) >= 10_000 ? 1 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 3–4 dòng bối cảnh ngắn gọn để gắn lên caption Telegram (và 1 dòng tóm gọn cho chân ảnh PNG). */
export function formatCopilotCaptionLines(ctx: CopilotContext, dir: CopilotDir, bias: MacroBias): string[] {
  const d = ctx.daily;
  const lines: string[] = [];

  // Dòng 1: Daily chain + mở rộng/sideway + IB3
  const chainStr = d.chainDir === "neutral"
    ? "Daily: chưa rõ"
    : `Daily: chuỗi ${d.chainDir === "bull" ? "XANH" : "ĐỎ"} ${d.chainLen}N (${d.expanding ? "mở rộng" : "tạm dừng sideway"})`;
  const alignTag = ctx.alignedDaily === true ? "✅ thuận" : ctx.alignedDaily === false ? "⚠️ ngược" : "";
  const ib3Tag = d.ib3 ? ` · IB3 ${d.ib3.dir === "long" ? "tăng" : "giảm"}` : "";
  const biasTag = bias !== "both" ? ` · /bias ${bias.toUpperCase()}` : "";
  lines.push(`🧭 ${chainStr} ${alignTag}${ib3Tag}${biasTag}`.trim());

  // Dòng 2: Mother Bar + Độ tươi Key
  const parts2: string[] = [];
  if (d.motherBar && d.mbPosition != null) {
    const pct = Math.round(d.mbPosition * 100);
    parts2.push(d.atOpposingMbEdge
      ? `⚠️ MB ${pct}% (sát cạnh đối diện — hạn chế ${dir === "long" ? "LONG" : "SHORT"})`
      : `MB ${pct}% (${fmtNum(d.motherBar.low)}–${fmtNum(d.motherBar.high)})`);
  }
  if (ctx.keyTouchCount != null) {
    const fresh = ctx.keyTouchCount === 1
      ? "Phát 1 (tươi)"
      : ctx.keyTouchCount === 2
        ? "Phát 2 (50/50)"
        : `⚠️ Nhai ${ctx.keyTouchCount} lần`;
    parts2.push(`Key: ${fresh}`);
  }
  if (parts2.length) lines.push(`🧱 ${parts2.join(" · ")}`);

  // Dòng 3: Biên độ + Phiên + Gợi ý SL 2×
  const roomStr = ctx.roomToSwingR == null
    ? "Biên độ thoáng"
    : ctx.roomToSwingR < 1.5
      ? `⚠️ Biên độ hẹp ${ctx.roomToSwingR.toFixed(1)}R (cản ${fmtNum(ctx.nearestBarrier!)})`
      : `Biên độ ${ctx.roomToSwingR.toFixed(1)}R (cản ${fmtNum(ctx.nearestBarrier!)})`;
  lines.push(`📐 ${roomStr} · ${ctx.sessionLabel}`);
  lines.push(`🛡 Gợi ý SL 2× né râu (#18/#46): ${fmtNum(ctx.wideStop)} (bấm ✏️ gõ sl nếu muốn nới)`);
  return lines;
}

/** 1 dòng ngắn gọn đặt vào footer của ảnh PNG. */
export function formatCopilotFooterLine(ctx: CopilotContext, dir: CopilotDir): string {
  const d = ctx.daily;
  const dTag = d.chainDir === "neutral"
    ? "D1:?"
    : `D1 ${d.chainDir === "bull" ? "XANH" : "DO"}${d.chainLen}N${d.expanding ? "+" : "="} ${ctx.alignedDaily ? "(thuan)" : "(nguoc!)"}`;
  const mbTag = d.motherBar && d.mbPosition != null
    ? ` · MB ${Math.round(d.mbPosition * 100)}%${d.atOpposingMbEdge ? "!" : ""}`
    : "";
  const kTag = ctx.keyTouchCount != null
    ? ` · Key x${ctx.keyTouchCount}${ctx.keyTouchCount >= 3 ? " (nhai!)" : ""}`
    : "";
  const rTag = ctx.roomToSwingR != null
    ? ` · Bien do ${ctx.roomToSwingR.toFixed(1)}R${ctx.roomToSwingR < 1.5 ? " (hep!)" : ""}`
    : "";
  return `${dTag}${mbTag}${kTag}${rTag} · SL2x ${fmtNum(ctx.wideStop)} (${dir.toUpperCase()})`;
}
