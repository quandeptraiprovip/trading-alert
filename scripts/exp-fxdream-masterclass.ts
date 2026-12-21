/**
 * scripts/exp-fxdream-masterclass.ts — Kiểm chứng định lượng ZERO-LOOKAHEAD các cơ chế OHLC & Quản trị lệnh
 * rút ra từ 16 bài masterclass mới của FX Dream Trading trên BTCUSDT (6,3 năm) & XAUUSDT (12 tháng):
 *
 *   1. PHÂN TẦNG BỐI CẢNH (#39/#45/#46/#35/#36/#37) trên tập lệnh gốc của `key-volume.ts`:
 *      - Chuỗi Daily 2 nguyên tắc (Thuận vs Ngược chuỗi; Mở rộng vs Tạm dừng sideway)
 *      - Biên Mother Bar Daily (Sát cạnh đối diện vs Không sát)
 *      - Độ tươi Key (Phát 1 vs Phát 2 vs Nhai ≥3 lần)
 *      - Biên độ Room-to-Run tới swing cản gần (< 1,5R vs ≥ 1,5R)
 *      - Phiên (Mỹ / Âu / Á / Đêm)
 *   2. ABLATION 7 CHẾ ĐỘ QUẢN TRỊ LỆNH (#37/#32/RBkUWzoStvg/#46/#18) trên CÙNG tập entry gốc của `key-volume.ts`:
 *      - fixed             : SL/TP cố định (chuẩn đối chiếu)
 *      - live-old          : Bot live cũ (chốt 50% ở 2R + dời BE bằng giá vào + trail swing 2/2)
 *      - soft-cut-key      : Cắt sớm khi nến M15 đóng ngược qua Key (RBkUWzoStvg)
 *      - anti-nhay         : Cắt sớm nếu sau 6 nến chưa đi ≥0,5R mà đóng âm (#37)
 *      - sl-duong-ll1-tp1  : Kéo SL Dương (+0,18%) ngay khi tạo LL/HH đầu tiên + chốt 50% TP1 ở 1,5R (#37)
 *      - hold-sl-partial   : Chốt 50% ở 1,5R + GIỮ NGUYÊN SL gốc né quét BE (#46 / Profit Taking Mindset)
 *      - wide-2x-sl        : SL rộng 2× né quét râu nông (#18 / #46), giữ nguyên 1R bằng giảm size
 *   3. KIỂM ĐỊNH ĐỘC LẬP 2 NHÁNH VÀO LỆNH MỚI TỪ #39/#45/#46 (ZERO-LOOKAHEAD):
 *      - d1-ib3-m15        : Daily Inside Bar 3 nến xác nhận (#39) → hồi về vùng IB + M15 bật thuận chiều
 *      - d1-mb-edge-m15    : Daily Mother Bar (#45/#46) + chuỗi Daily → quét/chạm cạnh thuận chiều → TP cạnh đối diện
 *
 * Chạy: ./node_modules/.bin/ts-node --transpile-only scripts/exp-fxdream-masterclass.ts
 */

import fs from "fs";
import path from "path";
import { Candle, findSwings, TF_MS } from "../types";
import { goldClosedNy } from "../market-hours";
import { atrSeriesForward, keyVolumeParamsFor, runKeyVolume, KeyVolumeTrade } from "../key-volume";
import {
  analyzeDailyOhlcState,
  buildCompletedDailyCandles,
  computeRoomToSwingR,
  countKeyTouches,
  positiveStopPrice,
} from "../fxdream-context";

const M15_MS = TF_MS["15m"];
const FEE_RT_BINANCE = 0.0014; // 0.14% round-trip Binance Futures taker + slippage
const FEE_RT_FXRAW = 0.0003;   // 0.03% round-trip Forex Raw / maker

interface SimTrade {
  entryTime: number;
  dir: "long" | "short";
  entry: number;
  sl: number;
  tp: number;
  grossR: number;
  net14R: number;
  net03R: number;
  exitReason: string;
}

function loadCached(symbol: string): Candle[] {
  const p = path.join(process.cwd(), ".cache", "klines", "futures", `${symbol.toLowerCase()}_15m.json`);
  let rows = JSON.parse(fs.readFileSync(p, "utf8")) as Candle[];
  if (symbol.toLowerCase().includes("xau")) rows = rows.filter((c) => !goldClosedNy(c.openTime));
  return rows;
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

function maxDD(rs: number[]): number {
  let eq = 0;
  let peak = 0;
  let dd = 0;
  for (const r of rs) {
    eq += r;
    if (eq > peak) peak = eq;
    if (peak - eq > dd) dd = peak - eq;
  }
  return dd;
}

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
  if (!n) return `${label.padEnd(32)}    0 lệnh`;
  const wins = ts.filter((t) => t.grossR > 0).length;
  const g = sum(ts.map((t) => t.grossR));
  const n14 = sum(ts.map((t) => t.net14R));
  const n03 = sum(ts.map((t) => t.net03R));
  const [lo, hi] = bootstrapCi(ts.map((t) => t.grossR));
  const ciStr = Number.isFinite(lo) ? `[${lo >= 0 ? "+" : ""}${lo.toFixed(1)}..${hi >= 0 ? "+" : ""}${hi.toFixed(1)}]` : "[n/a]";
  const dd = maxDD(ts.map((t) => t.net14R));
  return `${label.padEnd(32)} ${String(n).padStart(4)}L | WR ${((100 * wins) / n).toFixed(0).padStart(2)}%`
    + ` | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(6)}R (${(g / n >= 0 ? "+" : "") + (g / n).toFixed(3)}/L ${ciStr})`
    + ` | Net14 ${n14 >= 0 ? "+" : ""}${n14.toFixed(1).padStart(6)}R`
    + ` | Net03 ${n03 >= 0 ? "+" : ""}${n03.toFixed(1).padStart(6)}R`
    + ` | DD14 ${dd.toFixed(1)}R`;
}

type ExitMode =
  | "fixed"
  | "live-old"
  | "soft-cut-key"
  | "anti-nhay"
  | "sl-duong-ll1-tp1"
  | "hold-sl-partial"
  | "wide-2x-sl";

/** Mô phỏng lại CHÍNH XÁC từng lệnh của baseline trên nến M15 theo 7 chế độ quản trị khác nhau (zero-lookahead). */
function simulateExitMode(
  bars: Candle[],
  indexByTime: Map<number, number>,
  baseTrades: KeyVolumeTrade[],
  mode: ExitMode,
): SimTrade[] {
  const atr = atrSeriesForward(bars);
  const swings = mode === "live-old" || mode === "sl-duong-ll1-tp1" ? findSwings(bars, 2, 2) : [];
  const swingsByConfirm = new Map<number, typeof swings>();
  for (const s of swings) {
    const arr = swingsByConfirm.get(s.confirmIndex) ?? [];
    arr.push(s);
    swingsByConfirm.set(s.confirmIndex, arr);
  }

  const out: SimTrade[] = [];
  for (const tr of baseTrades) {
    const entryIdx = indexByTime.get(tr.entryTime);
    if (entryIdx == null || entryIdx + 1 >= bars.length) continue;
    const long = tr.dir === "long";
    const entry = tr.entryPrice;
    const origRisk = Math.abs(entry - tr.initialSL);
    if (!(origRisk > 0)) continue;

    const risk = mode === "wide-2x-sl" ? origRisk * 2 : origRisk;
    let sl = mode === "wide-2x-sl" ? (long ? entry - risk : entry + risk) : tr.initialSL;
    const tp = tr.target;
    const stopFrac = risk / entry;

    let rem = 1.0;
    let realizedGrossR = 0;
    let partialDone = false;
    let mfeR = 0;
    let slDuongMoved = false;
    let exitReason = "open";
    let closed = false;

    const partialTargetR = mode === "live-old" ? 2.0 : (mode === "hold-sl-partial" || mode === "sl-duong-ll1-tp1" ? 1.5 : 0);
    const tp1Price = partialTargetR > 0 ? (long ? entry + partialTargetR * risk : entry - partialTargetR * risk) : null;
    const hasTp1 = tp1Price != null && (long ? tp > tp1Price : tp < tp1Price);

    // Mốc tạo LL1/HH1 cho mode sl-duong-ll1-tp1: cực trị 8 nến trước entry
    let recentExtreme = long ? -Infinity : Infinity;
    for (let k = Math.max(0, entryIdx - 8); k <= entryIdx; k++) {
      if (long) recentExtreme = Math.max(recentExtreme, bars[k].high);
      else recentExtreme = Math.min(recentExtreme, bars[k].low);
    }

    const maxIdx = Math.min(bars.length - 1, entryIdx + 4 * 96 * 7); // tối đa 28 ngày
    for (let i = entryIdx + 1; i <= maxIdx; i++) {
      const b = bars[i];
      const fav = long ? (b.high - entry) / risk : (entry - b.low) / risk;
      if (fav > mfeR) mfeR = fav;

      // 1) Kiểm tra SL trước (quy ước bi quan khi chạm cả SL và TP trong cùng nến).
      const hitSL = long ? b.low <= sl : b.high >= sl;
      if (hitSL) {
        const r = long ? (sl - entry) / risk : (entry - sl) / risk;
        realizedGrossR += rem * r;
        exitReason = r >= 0 ? "sl-pos" : "stop";
        closed = true;
        break;
      }

      // 2) Chốt một phần 50%
      if (!partialDone && hasTp1 && tp1Price != null) {
        const hitP = long ? b.high >= tp1Price : b.low <= tp1Price;
        if (hitP) {
          realizedGrossR += 0.5 * partialTargetR;
          rem = 0.5;
          partialDone = true;
          if (mode === "live-old") sl = entry;
          else if (mode === "sl-duong-ll1-tp1") {
            const psl = positiveStopPrice(entry, tr.dir);
            if (long ? psl > sl && psl < b.close : psl < sl && psl > b.close) sl = psl;
          }
          // mode === "hold-sl-partial": CỐ Ý GIỮ NGUYÊN SL GỐC (#46 / Profit Taking Mindset)!
        }
      }

      // 3) Kiểm tra TP cuối
      const hitTP = long ? b.high >= tp : b.low <= tp;
      if (hitTP) {
        const r = long ? (tp - entry) / risk : (entry - tp) / risk;
        realizedGrossR += rem * r;
        exitReason = "target";
        closed = true;
        break;
      }

      // 4) Cơ chế đóng nến của từng chế độ
      if (mode === "soft-cut-key" && tr.keyPrice != null) {
        // RBkUWzoStvg: nếu nến M15 đóng ngược qua Key (đang lỗ trước khi tới Hard SL) -> cắt sớm!
        const closedBeyondKey = long ? b.close < tr.keyPrice : b.close > tr.keyPrice;
        const losing = long ? b.close < entry : b.close > entry;
        if (closedBeyondKey && losing) {
          const r = long ? (b.close - entry) / risk : (entry - b.close) / risk;
          realizedGrossR += rem * r;
          exitReason = "soft-cut-key";
          closed = true;
          break;
        }
      }

      if (mode === "anti-nhay") {
        // #37: vào xong 6 nến (90p) chưa đi >= 0.5R mà đóng âm -> nhây -> cắt sớm!
        const barsHeld = i - entryIdx;
        if (barsHeld >= 6 && mfeR < 0.5 && (long ? b.close < entry : b.close > entry)) {
          const r = long ? (b.close - entry) / risk : (entry - b.close) / risk;
          realizedGrossR += rem * r;
          exitReason = "anti-nhay";
          closed = true;
          break;
        }
      }

      if (mode === "sl-duong-ll1-tp1" && !slDuongMoved) {
        // #37 [07:45]: vừa phá tạo HH1/LL1 (đóng vượt cực trị 8 nến trước entry & >= +0.5R) -> kéo SL Dương ngay!
        const brokeStructure = long ? b.close > recentExtreme : b.close < recentExtreme;
        const curR = long ? (b.close - entry) / risk : (entry - b.close) / risk;
        if (brokeStructure && curR >= 0.5) {
          const psl = positiveStopPrice(entry, tr.dir);
          if (long ? psl > sl && psl < b.close : psl < sl && psl > b.close) {
            sl = psl;
            slDuongMoved = true;
          }
        }
      }

      if (mode === "live-old" && partialDone) {
        const sws = swingsByConfirm.get(i);
        if (sws) {
          for (const s of sws) {
            if (long && s.type === "low" && s.price > sl && s.price < b.close) {
              const cand = s.price - 0.1 * atr[i];
              if (cand > sl && cand < b.close) sl = cand;
            } else if (!long && s.type === "high" && s.price < sl && s.price > b.close) {
              const cand = s.price + 0.1 * atr[i];
              if (cand < sl && cand > b.close) sl = cand;
            }
          }
        }
      }
    }

    if (!closed) {
      const lastC = bars[maxIdx].close;
      const r = long ? (lastC - entry) / risk : (entry - lastC) / risk;
      realizedGrossR += rem * r;
    }

    const cost14R = FEE_RT_BINANCE / stopFrac;
    const cost03R = FEE_RT_FXRAW / stopFrac;
    out.push({
      entryTime: tr.entryTime,
      dir: tr.dir,
      entry,
      sl,
      tp,
      grossR: realizedGrossR,
      net14R: realizedGrossR - cost14R,
      net03R: realizedGrossR - cost03R,
      exitReason,
    });
  }
  return out;
}

/**
 * EXP 3 — Kiểm định độc lập 2 nhánh OHLC MỚI từ #39/#45/#46:
 *   (A) d1-ib3-m15: Daily Inside Bar 3 nến xác nhận (#39) -> trong ngày hôm sau, giá M15 chạm vùng IB
 *       và đóng nến bật thuận chiều -> SL dưới/trên đáy/đỉnh cú chạm (+ đệm ATR), TP 3R.
 *   (B) d1-mb-edge-m15: Daily Mother Bar đang bao trùm (#45/#46) -> giá M15 vào vùng 25% cạnh thuận chiều
 *       theo chuỗi Daily -> đóng nến đảo chiều bật lại -> TP cạnh đối diện Mother Bar (so sánh SL chặt vs SL rộng 2×).
 */
function runNewOhlcStrategies(bars: Candle[]): {
  ib3Tight: SimTrade[];
  ib3Wide: SimTrade[];
  mbEdgeTight: SimTrade[];
  mbEdgeWide: SimTrade[];
} {
  const atr = atrSeriesForward(bars);
  const ib3Tight: SimTrade[] = [];
  const ib3Wide: SimTrade[] = [];
  const mbEdgeTight: SimTrade[] = [];
  const mbEdgeWide: SimTrade[] = [];

  const simFixed = (startIdx: number, dir: "long" | "short", entry: number, sl: number, tp: number): SimTrade => {
    const long = dir === "long";
    const risk = Math.abs(entry - sl);
    const stopFrac = risk / entry;
    let grossR = 0;
    let reason = "open";
    const maxI = Math.min(bars.length - 1, startIdx + 14 * 96);
    for (let j = startIdx + 1; j <= maxI; j++) {
      const b = bars[j];
      if (long ? b.low <= sl : b.high >= sl) {
        grossR = -1;
        reason = "stop";
        break;
      }
      if (long ? b.high >= tp : b.low <= tp) {
        grossR = Math.abs(tp - entry) / risk;
        reason = "target";
        break;
      }
      if (j === maxI) {
        grossR = long ? (b.close - entry) / risk : (entry - b.close) / risk;
      }
    }
    return {
      entryTime: bars[startIdx].openTime,
      dir,
      entry,
      sl,
      tp,
      grossR,
      net14R: grossR - FEE_RT_BINANCE / stopFrac,
      net03R: grossR - FEE_RT_FXRAW / stopFrac,
      exitReason: reason,
    };
  };

  let lastIb3Day = -1;
  let lastMbDay = -1;
  let cachedDay = -1;
  let dailyStateCache: ReturnType<typeof analyzeDailyOhlcState> | null = null;
  let dailyCandles: Candle[] = [];
  const allCompletedDays = buildCompletedDailyCandles(bars, bars.length - 1);
  let dayPtr = 0;

  for (let i = 10 * 96; i < bars.length - 2; i++) {
    const b = bars[i];
    const prev = bars[i - 1];
    const dayStart = Math.floor(b.openTime / TF_MS["1d"]) * TF_MS["1d"];
    if (dayStart !== cachedDay) {
      cachedDay = dayStart;
      while (dayPtr < allCompletedDays.length && allCompletedDays[dayPtr].openTime < dayStart) dayPtr++;
      dailyCandles = allCompletedDays.slice(0, dayPtr);
      dailyStateCache = analyzeDailyOhlcState(dailyCandles, b.close, "long");
    }
    if (!dailyStateCache || dailyCandles.length < 5) continue;
    const a = atr[i];
    if (!(a > 0)) continue;

    // (A) Daily IB 3 nến xác nhận (#39) -> pullback vào vùng IB + M15 nến bật xác nhận
    const ib3 = dailyStateCache.ib3;
    if (ib3 && dayStart !== lastIb3Day) {
      const long = ib3.dir === "long";
      const touched = long
        ? b.low <= ib3.zoneHigh && b.low >= ib3.zoneLow
        : b.high >= ib3.zoneLow && b.high <= ib3.zoneHigh;
      const confirmed = long
        ? b.close > b.open && b.close > prev.high
        : b.close < b.open && b.close < prev.low;
      if (touched && confirmed) {
        const entry = b.close;
        const rawSl = long ? Math.min(b.low, prev.low) - 0.2 * a : Math.max(b.high, prev.high) + 0.2 * a;
        const risk = Math.abs(entry - rawSl);
        if (risk / entry >= 0.002 && risk / entry <= 0.03) {
          const tpTight = long ? entry + 3 * risk : entry - 3 * risk;
          const wideSl = long ? entry - 2 * risk : entry + 2 * risk;
          const tpWide = long ? entry + 4 * risk : entry - 4 * risk; // 2R với SL rộng
          ib3Tight.push(simFixed(i, ib3.dir, entry, rawSl, tpTight));
          ib3Wide.push(simFixed(i, ib3.dir, entry, wideSl, tpWide));
          lastIb3Day = dayStart;
        }
      }
    }

    // (B) Daily Mother Bar Edge Pullback (#45/#46) thuận chuỗi Daily
    const mb = dailyStateCache.motherBar;
    const chain = dailyStateCache.chainDir;
    if (mb && chain !== "neutral" && dayStart !== lastMbDay) {
      const long = chain === "bull";
      const mbH = mb.high - mb.low;
      const inFavEdge = long
        ? b.low <= mb.low + 0.25 * mbH && b.close > mb.low
        : b.high >= mb.high - 0.25 * mbH && b.close < mb.high;
      const confirmed = long
        ? b.close > b.open && b.close > prev.high
        : b.close < b.open && b.close < prev.low;
      if (inFavEdge && confirmed) {
        const entry = b.close;
        const rawSl = long ? Math.min(b.low, prev.low, mb.low) - 0.2 * a : Math.max(b.high, prev.high, mb.high) + 0.2 * a;
        const tp = long ? mb.high - 0.05 * mbH : mb.low + 0.05 * mbH;
        const risk = Math.abs(entry - rawSl);
        const rr = Math.abs(tp - entry) / risk;
        if (risk / entry >= 0.002 && risk / entry <= 0.04 && rr >= 1.5) {
          const wideSl = long ? entry - 1.8 * risk : entry + 1.8 * risk;
          mbEdgeTight.push(simFixed(i, long ? "long" : "short", entry, rawSl, tp));
          mbEdgeWide.push(simFixed(i, long ? "long" : "short", entry, wideSl, tp));
          lastMbDay = dayStart;
        }
      }
    }
  }
  return { ib3Tight, ib3Wide, mbEdgeTight, mbEdgeWide };
}

function runForSymbol(title: string, symbol: string): void {
  const bars = loadCached(symbol);
  console.log(`\n${"═".repeat(126)}`);
  console.log(`📊 ${title} — ${symbol.toUpperCase()} (${bars.length} nến M15 · ${new Date(bars[0].openTime).toISOString().slice(0, 10)} → ${new Date(bars[bars.length - 1].openTime).toISOString().slice(0, 10)})`);
  console.log(`${"═".repeat(126)}`);

  const params = keyVolumeParamsFor(symbol);
  const kv = runKeyVolume(symbol, bars, params);
  const indexByTime = new Map<number, number>();
  bars.forEach((c, i) => indexByTime.set(c.openTime, i));
  const atr = atrSeriesForward(bars);

  // ── EXP 1: ABLATION 7 CHẾ ĐỘ QUẢN TRỊ LỆNH trên CÙNG tập lệnh baseline ──
  console.log(`\n▸ THÍ NGHIỆM 1 — SO SÁNH 7 CHẾ ĐỘ QUẢN TRỊ LỆNH (#37 / #32 / RBkUWzoStvg / #46 / #18) trên ${kv.trades.length} lệnh gốc:`);
  const modes: [ExitMode, string][] = [
    ["fixed", "1. Fixed SL/TP thuần (chuẩn)"],
    ["live-old", "2. Bot live cũ (50%@2R+BE+Trl)"],
    ["soft-cut-key", "3. Cắt sớm đóng qua Key (#RBk)"],
    ["anti-nhay", "4. Anti-Nhây 6 nến chưa chạy#37"],
    ["sl-duong-ll1-tp1", "5. SL Dương LL1 + 50% TP1 (#37)"],
    ["hold-sl-partial", "6. Chốt 50%@1.5R GIỮ SL gốc #46"],
    ["wide-2x-sl", "7. SL rộng 2× né râu (#18/#46)"],
  ];
  let fixedTrades: SimTrade[] = [];
  for (const [m, label] of modes) {
    const res = simulateExitMode(bars, indexByTime, kv.trades, m);
    if (m === "fixed") fixedTrades = res;
    console.log("  " + fmtStats(label, res));
  }

  // Đo thêm mức giảm lỗ trung bình của soft-cut-key
  const softCut = simulateExitMode(bars, indexByTime, kv.trades, "soft-cut-key");
  const cutTrades = softCut.filter((t) => t.exitReason === "soft-cut-key");
  const avgCutR = cutTrades.length ? sum(cutTrades.map((t) => t.grossR)) / cutTrades.length : 0;
  console.log(`  ↳ Chi tiết soft-cut-key: kích hoạt ${cutTrades.length}/${softCut.length} lệnh · lỗ TB khi cắt sớm = ${avgCutR.toFixed(2)}R (thay vì -1.00R)`);

  // ── EXP 2: PHÂN TẦNG BỐI CẢNH (#39 / #45 / #46 / #35 / #36 / #37) trên tập lệnh Fixed ──
  console.log(`\n▸ THÍ NGHIỆM 2 — PHÂN TẦNG BỐI CẢNH KHÁCH QUAN (trên ${fixedTrades.length} lệnh gốc, Fixed exit):`);
  // Dựng toàn bộ nến Daily một lần, rồi ở mỗi lệnh chỉ lấy các ngày openTime < curDayStart (zero-lookahead tuyệt đối).
  const allDays = buildCompletedDailyCandles(bars, bars.length - 1);
  const enriched = kv.trades.map((tr, idx) => {
    const eIdx = indexByTime.get(tr.entryTime) ?? 0;
    const curDayStart = Math.floor(bars[eIdx].openTime / TF_MS["1d"]) * TF_MS["1d"];
    const dailyBars = allDays.filter((d) => d.openTime < curDayStart);
    const daily = analyzeDailyOhlcState(dailyBars, tr.entryPrice, tr.dir);
    const aligned = daily.chainDir === "neutral"
      ? null
      : (tr.dir === "long" ? daily.chainDir === "bull" : daily.chainDir === "bear");
    const touches = countKeyTouches(bars, eIdx, tr.keyPrice, null, atr[eIdx] || 0);
    const { roomR } = computeRoomToSwingR(bars, eIdx, tr.entryPrice, tr.initialSL, tr.dir);
    const hVn = Number(new Date(tr.entryTime).toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })) % 24;
    const isNight = hVn < 6;
    const isUs = hVn >= 19 || hVn < 2;
    return { sim: fixedTrades[idx], daily, aligned, touches, roomR, isNight, isUs };
  }).filter((x) => x.sim != null);

  const slices: [string, (x: typeof enriched[number]) => boolean][] = [
    ["Daily #39: Thuận chuỗi", (x) => x.aligned === true],
    ["Daily #39: Ngược chuỗi", (x) => x.aligned === false],
    ["Daily #39: Mở rộng (P2=true)", (x) => x.aligned === true && x.daily.expanding],
    ["Daily #39: Tạm dừng (P2=false)", (x) => x.aligned === true && !x.daily.expanding],
    ["MotherBar #46: Sát cạnh đối diện", (x) => x.daily.atOpposingMbEdge],
    ["MotherBar #46: KHÔNG sát đối diện", (x) => !x.daily.atOpposingMbEdge],
    ["Key tươi #35: Phát 1", (x) => x.touches === 1],
    ["Key tươi #35: Phát 2", (x) => x.touches === 2],
    ["Key tươi #35: Nhai ≥ 3 lần", (x) => x.touches != null && x.touches >= 3],
    ["Biên độ #36: Rộng (≥1.5R / thoáng)", (x) => x.roomR == null || x.roomR >= 1.5],
    ["Biên độ #36: Hẹp (< 1.5R)", (x) => x.roomR != null && x.roomR < 1.5],
    ["Giờ VN: Phiên Mỹ (19h–02h)", (x) => x.isUs],
    ["Giờ VN: Ban đêm (00h–06h)", (x) => x.isNight],
    ["Giờ VN: Ban ngày (06h–24h)", (x) => !x.isNight],
    ["COMBO: Thuận D1 + Ko sát MB + ≥1.5R", (x) => x.aligned === true && !x.daily.atOpposingMbEdge && (x.roomR == null || x.roomR >= 1.5)],
  ];
  for (const [name, pred] of slices) {
    console.log("  " + fmtStats(name, enriched.filter(pred).map((x) => x.sim)));
  }

  // ── EXP 3: KIỂM ĐỊNH ĐỘC LẬP 2 NHÁNH OHLC MỚI (#39 IB3 & #45/#46 Mother Bar Edge) ──
  console.log(`\n▸ THÍ NGHIỆM 3 — NHÁNH VÀO LỆNH ĐỘC LẬP MỚI TỪ #39/#45/#46 (ZERO-LOOKAHEAD):`);
  const neu = runNewOhlcStrategies(bars);
  const splitTime = bars[Math.floor(bars.length / 2)].openTime;
  const rows: [string, SimTrade[]][] = [
    ["D1 IB3 (#39) + M15 bật (SL chặt)", neu.ib3Tight],
    ["D1 IB3 (#39) + M15 bật (SL 2×)", neu.ib3Wide],
    ["D1 MotherBar cạnh (#46, SL chặt)", neu.mbEdgeTight],
    ["D1 MotherBar cạnh (#46, SL 1.8×)", neu.mbEdgeWide],
  ];
  for (const [label, ts] of rows) {
    console.log("  " + fmtStats(label, ts));
    console.log("    " + fmtStats("↳ Nửa đầu (IS)", ts.filter((t) => t.entryTime < splitTime)));
    console.log("    " + fmtStats("↳ Nửa sau (OOS)", ts.filter((t) => t.entryTime >= splitTime)));
  }
}

runForSymbol("BTC 6,3 NĂM", "btcusdt");
runForSymbol("VÀNG 12 THÁNG (BỎ CUỐI TUẦN)", "xauusdt");
