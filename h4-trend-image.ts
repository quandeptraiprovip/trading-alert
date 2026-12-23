/**
 * h4-trend-image.ts — Vẽ ẢNH đề nghị vào lệnh cho cả 3 chế độ:
 *   - `h1` (A2: H1 7d/14d Donchian)
 *   - `h4` (H4 T90/180 Donchian)
 *   - `c7` (Đa khung H1 7d/14d định hướng → vào M15 phá vỡ 6h, SL 2×ATR_H1)
 */

import type { Candle } from "./types";
import { closeChannel } from "./h4-trend";
import { renderPng } from "./fxdream-image";

export { renderPng };

export interface H4ChartInput {
  /** Toàn bộ mảng nến của khung vẽ (H4, H1, hoặc M15). */
  allCandles: Candle[];
  /** Số nến hiển thị trên hình (mặc định 110). */
  viewBars?: number;
  dir: "long" | "short";
  title: string;
  subtitle: string;
  entry: number;
  /** Chữ đứng trước giá vào trên thẻ bên phải (mặc định "VÀO"; "LIMIT" khi bạn đã sửa entry). */
  entryLabel?: string;
  stop: number;
  /** TP cố định tuỳ chọn khi người dùng tự đặt lúc duyệt (null/undefined = chạy đuôi không trần TP). */
  target?: number | null;
  breakLevel: number;
  /** Mốc thoát MID/HTF (0 hoặc NaN nếu không muốn vẽ đường mid liên tục). */
  midLevel: number;
  /** Nhãn thẻ mốc thoát bên phải (vd "MID 9.3d" hoặc "H1 EXIT"). */
  midLabel?: string;
  /** Số nến kênh phá lên / phá xuống vẽ trên biểu đồ. */
  longChannelBars?: number;
  shortChannelBars?: number;
  /** Số nến đường mid-channel liên tục (0 = không vẽ đường polyline mid, chỉ vẽ thẻ ngang nếu midLevel > 0). */
  midChannelBars?: number;
  /** Nhãn góc panel Volume (vd "Volume H1", "Volume M15"). */
  volLabel?: string;
  /** Hiện giờ HH:MM trên trục X (hợp M15/H1). */
  showHourOnAxis?: boolean;
  signalTime: number;
  footer: string[];
}

const W = 1200;
const H = 810;
const PAD_L = 16;
const PAD_R = 230;
const TOP = 92;
const VOL_H = 80;
const VOL_GAP = 10;
const BOTTOM = 112;
const FUTURE_BARS = 14;
const FONT = "DejaVu Sans, Arial, Helvetica, sans-serif";
const C = {
  bg: "#0d1117",
  grid: "#1f2630",
  axis: "#8b949e",
  text: "#e6edf3",
  up: "#26a69a",
  down: "#ef5350",
  entry: "#58a6ff",
  stop: "#ff6b70",
  mid: "#f2c94c",
  ref: "#4ee2a1",
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function fmt(n: number): string {
  const digits = Math.abs(n) >= 10_000 ? 1 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function axisTime(ms: number, showHour: boolean): string {
  const d = new Date(ms);
  const dd = d.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit" });
  if (!showHour) return dd;
  const hh = d.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false });
  return `${dd} ${hh}`;
}

function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1e-9, raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
}

export function buildH4ChartSvg(input: H4ChartInput): string {
  const longChBars = input.longChannelBars ?? 90;
  const shortChBars = input.shortChannelBars ?? 180;
  const midChBars = input.midChannelBars ?? 120;
  const showHour = input.showHourOnAxis ?? false;

  const all = input.allCandles;
  const viewN = Math.min(all.length, input.viewBars ?? 110);
  const startIdx = all.length - viewN;
  const bars = all.slice(startIdx);
  const n = bars.length;

  const plotW = W - PAD_L - PAD_R;
  const slot = plotW / (n + FUTURE_BARS);
  const xAt = (localIdx: number) => PAD_L + (localIdx + 0.5) * slot;

  const risk = Math.abs(input.entry - input.stop);
  const r2 = input.dir === "long" ? input.entry + 2 * risk : input.entry - 2 * risk;
  const r4 = input.dir === "long" ? input.entry + 4 * risk : input.entry - 4 * risk;

  const hiPts: { i: number; p: number }[] = [];
  const loPts: { i: number; p: number }[] = [];
  const midPts: { i: number; p: number }[] = [];
  for (let k = 0; k < n; k++) {
    const g = startIdx + k;
    if (longChBars > 0) {
      const lc = closeChannel(all, g - 1, longChBars);
      if (lc) hiPts.push({ i: k, p: lc.high });
    }
    if (shortChBars > 0) {
      const sc = closeChannel(all, g - 1, shortChBars);
      if (sc) loPts.push({ i: k, p: sc.low });
    }
    if (midChBars > 0) {
      const ec = closeChannel(all, g, midChBars);
      if (ec) midPts.push({ i: k, p: ec.mid });
    }
  }

  const hasMid = Number.isFinite(input.midLevel) && input.midLevel > 0;
  const hasTp = input.target != null && Number.isFinite(input.target) && input.target > 0;
  const tpTarget = hasTp ? input.target! : r2;
  const prices = [
    ...bars.flatMap((c) => [c.high, c.low]),
    input.entry, input.stop, input.breakLevel, tpTarget,
    ...(hasMid && Math.abs(input.midLevel - input.entry) <= 6 * risk ? [input.midLevel] : []),
  ];
  let lo = Math.min(...prices);
  let hi = Math.max(...prices);
  const pad = (hi - lo) * 0.06 || hi * 0.002;
  lo -= pad;
  hi += pad;

  const priceBottom = H - BOTTOM - VOL_H - VOL_GAP;
  const volTop = priceBottom + VOL_GAP;
  const volBottom = H - BOTTOM;
  const plotH = priceBottom - TOP;
  const yOf = (price: number) => TOP + ((hi - price) / (hi - lo)) * plotH;

  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">`);
  out.push(`<defs><clipPath id="priceClip"><rect x="${PAD_L}" y="${TOP}" width="${plotW}" height="${plotH}"/></clipPath></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="${C.bg}"/>`);

  // Lưới giá
  const step = niceStep((hi - lo) / 7);
  for (let p = Math.ceil(lo / step) * step; p < hi; p += step) {
    const y = yOf(p);
    out.push(`<line x1="${PAD_L}" x2="${W - PAD_R}" y1="${y}" y2="${y}" stroke="${C.grid}" stroke-width="1"/>`);
    out.push(`<text x="${W - PAD_R - 4}" y="${y - 4}" fill="${C.axis}" font-size="11" text-anchor="end">${fmt(p)}</text>`);
  }

  // Lưới thời gian (trục X)
  const labelEvery = Math.max(12, Math.floor(n / 6));
  for (let k = 0; k < n; k += labelEvery) {
    const x = xAt(k);
    const anchor = k === 0 ? "start" : "middle";
    out.push(`<line x1="${x}" x2="${x}" y1="${TOP}" y2="${volBottom}" stroke="${C.grid}" stroke-width="1"/>`);
    out.push(`<text x="${x}" y="${volBottom + 18}" fill="${C.axis}" font-size="11" text-anchor="${anchor}">${esc(axisTime(bars[k].openTime, showHour))}</text>`);
  }

  // Đường kênh Donchian + Mid-channel (clip trong vùng giá)
  const poly = (pts: { i: number; p: number }[], color: string, dash: string, width = 1.4, opacity = 0.85) => {
    if (pts.length < 2) return;
    const d = pts.map((pt) => `${xAt(pt.i).toFixed(1)},${yOf(pt.p).toFixed(1)}`).join(" ");
    out.push(`<polyline clip-path="url(#priceClip)" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}" stroke-opacity="${opacity}" points="${d}"/>`);
  };
  poly(hiPts, C.up, "5 4", 1.4, 0.75);
  poly(loPts, C.down, "5 4", 1.4, 0.75);
  poly(midPts, C.mid, "2 3", 1.6, 0.9);

  // Vùng dự phóng rủi ro & thưởng bên phải nến tín hiệu
  const sigLocal = Math.max(0, bars.findIndex((b) => b.openTime === input.signalTime));
  const xSig = xAt(sigLocal >= 0 ? sigLocal : n - 1);
  const rightX = W - PAD_R;
  const yEntry = yOf(input.entry);
  const yStop = yOf(input.stop);
  const yReward = yOf(tpTarget);
  out.push(`<rect clip-path="url(#priceClip)" x="${xSig}" y="${Math.min(yEntry, yStop)}" width="${rightX - xSig}" height="${Math.abs(yStop - yEntry)}" fill="${C.stop}" fill-opacity="0.16"/>`);
  out.push(`<rect clip-path="url(#priceClip)" x="${xSig}" y="${Math.min(yEntry, yReward)}" width="${rightX - xSig}" height="${Math.abs(yReward - yEntry)}" fill="${C.ref}" fill-opacity="${hasTp ? "0.14" : "0.10"}"/>`);
  out.push(`<line x1="${xSig}" x2="${xSig}" y1="${TOP}" y2="${volBottom}" stroke="${C.entry}" stroke-width="1" stroke-dasharray="3 3" stroke-opacity="0.6"/>`);

  // Nến
  const bodyW = Math.max(2, slot * 0.65);
  for (let k = 0; k < n; k++) {
    const b = bars[k];
    const x = xAt(k);
    const col = b.close >= b.open ? C.up : C.down;
    const yH = yOf(b.high), yL = yOf(b.low);
    const yO = yOf(b.open), yC = yOf(b.close);
    const yTop = Math.min(yO, yC);
    const bh = Math.max(1.5, Math.abs(yC - yO));
    out.push(`<line clip-path="url(#priceClip)" x1="${x}" x2="${x}" y1="${yH}" y2="${yL}" stroke="${col}" stroke-width="1.2"/>`);
    out.push(`<rect clip-path="url(#priceClip)" x="${x - bodyW / 2}" y="${yTop}" width="${bodyW}" height="${bh}" fill="${col}"/>`);
  }

  // Panel Volume
  out.push(`<line x1="${PAD_L}" x2="${rightX}" y1="${volTop}" y2="${volTop}" stroke="${C.grid}" stroke-width="1"/>`);
  const vols = bars.map((b) => (b.quoteVolume && b.quoteVolume > 0 ? b.quoteVolume : b.volume));
  const maxVol = Math.max(1e-9, ...vols);
  for (let k = 0; k < n; k++) {
    const x = xAt(k);
    const vh = Math.max(1, (vols[k] / maxVol) * (VOL_H - 6));
    const col = bars[k].close >= bars[k].open ? C.up : C.down;
    out.push(`<rect x="${x - bodyW / 2}" y="${volBottom - vh}" width="${bodyW}" height="${vh}" fill="${col}" fill-opacity="0.5"/>`);
  }
  out.push(`<text x="${PAD_L + 4}" y="${volTop + 14}" fill="${C.axis}" font-size="11">${esc(input.volLabel ?? "Volume")}</text>`);

  // Đường ngang Entry / SL / +2R / (+4R / MID nếu trong khung)
  const hline = (p: number, col: string, dash: string, w = 1.6) => {
    const y = yOf(p);
    out.push(`<line clip-path="url(#priceClip)" x1="${xSig}" x2="${rightX}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}"/>`);
  };
  hline(input.entry, C.entry, "", 1.8);
  hline(input.stop, C.stop, "", 1.8);
  if (hasTp) {
    hline(tpTarget, C.ref, "", 1.8);
  } else {
    hline(r2, C.ref, "4 3", 1.2);
    if (r4 > lo && r4 < hi) hline(r4, C.ref, "2 4", 1.0);
  }
  if (hasMid && midChBars === 0 && input.midLevel > lo && input.midLevel < hi) hline(input.midLevel, C.mid, "2 3", 1.3);

  // Thẻ nhãn cột phải
  const slPct = (risk / input.entry) * 100;
  const tpRr = hasTp && risk > 0 ? Math.abs(tpTarget - input.entry) / risk : 0;
  const tags: { price: number; label: string; color: string; y: number }[] = [
    { price: input.entry, label: `${input.entryLabel ?? "VÀO"} ${fmt(input.entry)}`, color: C.entry, y: yOf(input.entry) },
    { price: input.stop, label: `SL ${fmt(input.stop)} (-${slPct.toFixed(1)}%)`, color: C.stop, y: yOf(input.stop) },
    hasTp
      ? { price: tpTarget, label: `TP ${fmt(tpTarget)} (+${tpRr.toFixed(1)}R)`, color: C.ref, y: yOf(tpTarget) }
      : { price: r2, label: `+2R ${fmt(r2)}`, color: C.ref, y: yOf(r2) },
  ];
  if (hasMid && input.midLevel > lo && input.midLevel < hi) {
    tags.push({ price: input.midLevel, label: `${input.midLabel ?? "MID"} ${fmt(input.midLevel)}`, color: C.mid, y: yOf(input.midLevel) });
  }
  if (!hasTp && r4 > lo && r4 < hi) tags.push({ price: r4, label: `+4R ${fmt(r4)}`, color: C.ref, y: yOf(r4) });
  tags.sort((a, b) => a.y - b.y);
  for (let i = 1; i < tags.length; i++) {
    if (tags[i].y - tags[i - 1].y < 24) tags[i].y = tags[i - 1].y + 24;
  }
  for (const t of tags) {
    const y = Math.max(TOP + 10, Math.min(priceBottom - 10, t.y));
    out.push(`<line x1="${rightX}" x2="${rightX + 8}" y1="${yOf(t.price)}" y2="${y}" stroke="${t.color}" stroke-width="1.4"/>`);
    out.push(`<rect x="${rightX + 8}" y="${y - 10}" width="${W - rightX - 14}" height="20" rx="4" fill="${t.color}" fill-opacity="0.16" stroke="${t.color}" stroke-width="1"/>`);
    out.push(`<text x="${rightX + 14}" y="${y + 4}" fill="${t.color}" font-size="12" font-weight="bold">${esc(t.label)}</text>`);
  }

  // Tiêu đề + chân trang
  const dirCol = input.dir === "long" ? C.up : C.down;
  out.push(`<rect x="0" y="0" width="${W}" height="${TOP - 18}" fill="#161b22"/>`);
  out.push(`<text x="20" y="34" fill="${dirCol}" font-size="24" font-weight="bold">${esc(input.title)}</text>`);
  out.push(`<text x="20" y="60" fill="${C.axis}" font-size="14">${esc(input.subtitle)}</text>`);
  out.push(`<rect x="0" y="${H - BOTTOM + 30}" width="${W}" height="${BOTTOM - 30}" fill="#161b22"/>`);
  input.footer.slice(0, 3).forEach((line, k) => {
    out.push(`<text x="20" y="${H - BOTTOM + 55 + k * 21}" fill="${C.text}" font-size="14">${esc(line)}</text>`);
  });

  out.push("</svg>");
  return out.join("\n");
}
