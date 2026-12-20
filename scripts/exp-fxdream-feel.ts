/**
 * scripts/exp-fxdream-feel.ts — Kiểm định toàn diện nhánh cảm giác mới (`fxdream-feel.ts`)
 * trên dữ liệu lịch sử thực tế BTCUSDT (6,3 năm) & XAUUSDT (12 tháng, xoá nến cuối tuần),
 * đối chiếu trực tiếp với baseline 4 nhánh hiện tại (`key-volume.ts`).
 *
 * Kiểm định 5 câu hỏi khoa học (ZERO lookahead, có bootstrap 95% CI & chia IS/OOS):
 *   1. Từng nhánh cảm giác mới đứng độc lập: `wick-unfilled-rush`, `second-leg-edge`, `daily-rim-reclaim`.
 *   2. Kiểm định trực tiếp giả thuyết FX Dream "Chưa lấp râu vs Đã lấp râu":
 *      so thẳng `wick-unfilled-rush` vs đối chứng `wick-filled-control`!
 *   3. Kiểm định 4 chế độ quản trị lệnh (Exit Ablation): `fixed` vs `be-2r-swing` (bot cũ)
 *      vs `fx-hold-sl` (chốt 1/2 giữ SL gốc + Inside Bar Trail) vs `fx-anti-nhay` (thoát sớm khi nhây).
 *   4. Phân tầng theo "Nhãn cảm giác bối cảnh" (Daily chain, Cái rìa vs Giữa sóng,
 *      Approach impulse vs slow-bleed, Sệ/V-shape, Phiên Á/Âu/Mỹ) để xem giác quan nào
 *      THẬT SỰ phân tách lệnh thắng/thua cho mô hình "Bot bắn — Bạn duyệt"!
 *   5. So sánh trực tiếp với baseline `key-volume.ts` hiện tại + đo độ trùng lặp lệnh (overlap)
 *      để biết nhánh mới tạo thêm cơ hội mới hay trùng lặp.
 *
 * Chạy: ./node_modules/.bin/ts-node --transpile-only scripts/exp-fxdream-feel.ts
 */

import fs from "fs";
import path from "path";
import { Candle } from "../types";
import { goldClosedNy } from "../market-hours";
import { keyVolumeParamsFor, runKeyVolume } from "../key-volume";
import {
  FeelBranch,
  FeelContextTags,
  FeelExitMode,
  FeelTrade,
  evaluateFeelContextAt,
  feelParamsFor,
  runFeelBacktest,
} from "../fxdream-feel";

function loadCached(symbol: string): Candle[] {
  const p = path.join(process.cwd(), ".cache", "klines", "futures", `${symbol.toLowerCase()}_15m.json`);
  return JSON.parse(fs.readFileSync(p, "utf8")) as Candle[];
}

function sum(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0);
}

function bootstrapCi(xs: number[], seed = 20261220): [number, number] {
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

function maxDrawdownR(rs: number[]): number {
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

function fmtRow(label: string, ts: FeelTrade[]): string {
  const n = ts.length;
  if (!n) return `${label.padEnd(30)}    0 lệnh`;
  const wins = ts.filter((t) => t.grossR > 0).length;
  const g = sum(ts.map((t) => t.grossR));
  const net = sum(ts.map((t) => t.netR));
  const netLow = sum(ts.map((t) => t.netLowFeeR));
  const expG = g / n;
  const expN = net / n;
  const [lo, hi] = bootstrapCi(ts.map((t) => t.grossR));
  const medStop = [...ts.map((t) => (Math.abs(t.entry - t.initialSL) / t.entry) * 100)].sort((a, b) => a - b)[n >> 1];
  const dd = maxDrawdownR(ts.map((t) => t.netR));
  return `${label.padEnd(30)} ${String(n).padStart(4)} lệnh | WR ${((100 * wins) / n).toFixed(0).padStart(2)}%`
    + ` | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(6)}R (${expG >= 0 ? "+" : ""}${expG.toFixed(3)}/L, CI ${lo.toFixed(1)}..${hi.toFixed(1)})`
    + ` | Net14 ${net >= 0 ? "+" : ""}${net.toFixed(1).padStart(6)}R (${expN >= 0 ? "+" : ""}${expN.toFixed(3)}/L)`
    + ` | Net02 ${netLow >= 0 ? "+" : ""}${netLow.toFixed(1).padStart(6)}R`
    + ` | SLtv ${medStop.toFixed(2)}% | DD ${dd.toFixed(1)}R`;
}

function reportDataset(title: string, symbol: string, candles: Candle[], splitTime: number): void {
  console.log(`\n${"═".repeat(120)}`);
  console.log(`📊 ${title} — ${symbol.toUpperCase()} (${candles.length} nến M15 · ${new Date(candles[0].openTime).toISOString().slice(0, 10)} → ${new Date(candles[candles.length - 1].openTime).toISOString().slice(0, 10)})`);
  console.log(`${"═".repeat(120)}`);

  // 1) Baseline `key-volume.ts` hiện tại
  const kv = runKeyVolume(symbol, candles, keyVolumeParamsFor(symbol));
  const kvGross = sum(kv.trades.map((t) => t.grossR));
  const kvNet = sum(kv.trades.map((t) => t.netR));
  const kvWins = kv.trades.filter((t) => t.grossR > 0).length;
  console.log(`▸ BASELINE key-volume.ts (4 nhánh cũ): ${kv.trades.length} lệnh | WR ${kv.trades.length ? ((100 * kvWins) / kv.trades.length).toFixed(0) : 0}% | Gross ${kvGross >= 0 ? "+" : ""}${kvGross.toFixed(1)}R (${kv.trades.length ? (kvGross / kv.trades.length).toFixed(3) : 0}/L) | Net14 ${kvNet >= 0 ? "+" : ""}${kvNet.toFixed(1)}R`);
  for (const br of [...new Set(kv.trades.map((t) => t.branch))].sort()) {
    const sub = kv.trades.filter((t) => t.branch === br);
    const g = sum(sub.map((t) => t.grossR));
    const nt = sum(sub.map((t) => t.netR));
    const w = sub.filter((t) => t.grossR > 0).length;
    console.log(`   · cũ/${br.padEnd(22)} ${String(sub.length).padStart(4)} lệnh | WR ${((100 * w) / sub.length).toFixed(0).padStart(2)}% | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(6)}R | Net14 ${nt >= 0 ? "+" : ""}${nt.toFixed(1).padStart(6)}R`);
  }

  // 2) Từng nhánh cảm giác MỚI đứng độc lập (chế độ `fixed` để đo chất lượng tín hiệu thuần, không nhiễu quản lý)
  console.log(`\n▸ NHÁNH CẢM GIÁC MỚI — ĐỘC LẬP (Exit = fixed SL/TP thuần):`);
  const branches: FeelBranch[] = ["wick-unfilled-rush", "wick-filled-control", "second-leg-edge", "daily-rim-reclaim", "vol-define-retest"];
  const allNewTrades: FeelTrade[] = [];
  for (const br of branches) {
    const res = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { enabledBranches: [br], exitMode: "fixed" }));
    console.log("  " + fmtRow(br, res.trades));
    // IS / OOS split
    const isT = res.trades.filter((t) => t.entryTime < splitTime);
    const oosT = res.trades.filter((t) => t.entryTime >= splitTime);
    console.log("    " + fmtRow("↳ Nửa đầu (IS)", isT));
    console.log("    " + fmtRow("↳ Nửa sau (OOS)", oosT));
    if (br !== "wick-filled-control") allNewTrades.push(...res.trades);
  }

  // 2b) Kiểm tra riêng nhánh thuận lực `vol-define-retest` với 4 chế độ thoát lệnh
  console.log(`\n▸ NHÁNH THUẬN LỰC vol-define-retest × 4 CHẾ ĐỘ QUẢN TRỊ:`);
  for (const mode of ["fixed", "be-2r-swing", "fx-hold-sl", "fx-anti-nhay"] as FeelExitMode[]) {
    const res = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { enabledBranches: ["vol-define-retest"], exitMode: mode }));
    console.log("  " + fmtRow(`vol-define / ${mode}`, res.trades));
  }

  // 3) Gộp 3 nhánh mới (không trùng lệnh cùng lúc) + Ablation 4 chế độ quản trị lệnh
  console.log(`\n▸ ABLATION 4 CHẾ ĐỘ QUẢN TRỊ LỆNH (Gộp 3 nhánh cảm giác mới):`);
  const modes: FeelExitMode[] = ["fixed", "be-2r-swing", "fx-hold-sl", "fx-anti-nhay"];
  let comboTrades: FeelTrade[] = [];
  for (const mode of modes) {
    const res = runFeelBacktest(symbol, candles, feelParamsFor(symbol, { exitMode: mode }));
    console.log("  " + fmtRow(`exit: ${mode}`, res.trades));
    if (mode === "fx-hold-sl") comboTrades = res.trades;
  }

  // 4) Độ trùng lặp với 4 nhánh cũ (trong vòng ±2 giờ = 8 nến M15)
  const kvTimes = kv.trades.map((t) => t.entryTime);
  const overlap = comboTrades.filter((t) => kvTimes.some((kt) => Math.abs(kt - t.entryTime) <= 2 * 3_600_000)).length;
  console.log(`\n▸ Độ trùng lặp với bot cũ (±2h): ${overlap}/${comboTrades.length} lệnh (${comboTrades.length ? ((100 * overlap) / comboTrades.length).toFixed(1) : 0}%) — phần còn lại là cơ hội HOÀN TOÀN MỚI.`);

  // 5) Phân tầng theo NHÃN CẢM GIÁC BỐI CẢNH (kiểm chứng trực giác nào giúp NGƯỜI DUYỆT tách lệnh tốt vs xấu!)
  console.log(`\n▸ PHÂN TẦNG THEO CẢM GIÁC BỐI CẢNH (trên tổng ${allNewTrades.length} lệnh độc lập, fixed exit):`);
  const slices: [string, (t: FeelTrade) => boolean][] = [
    ["Daily: Thuận chuỗi", (t) => t.tags.alignedDaily === true],
    ["Daily: Ngược chuỗi", (t) => t.tags.alignedDaily === false],
    ["Daily: Inside/Chop", (t) => t.tags.alignedDaily === null],
    ["Vị trí: Cái rìa Daily", (t) => t.tags.dailyZone === "rim"],
    ["Vị trí: Giữa sóng Daily", (t) => t.tags.dailyZone === "mid"],
    ["Vị trí: Đuổi biên Daily", (t) => t.tags.dailyZone === "chase"],
    ["Tiếp cận: Xả/ủi mạnh", (t) => t.tags.approach === "impulse"],
    ["Tiếp cận: Trượt nhỏ giọt", (t) => t.tags.approach === "slow-bleed"],
    ["Tiếp cận: Bình thường", (t) => t.tags.approach === "normal"],
    ["Cấu trúc: Đang SỆ / DỒN", (t) => t.tags.saggingOrPressing],
    ["Cấu trúc: Không sệ/dồn", (t) => !t.tags.saggingOrPressing],
    ["Cấu trúc: Có V-shape ngược", (t) => t.tags.vShapeAgainst],
    ["Phiên: Á (00-07 UTC)", (t) => t.tags.session === "asia"],
    ["Phiên: Âu (07-12 UTC)", (t) => t.tags.session === "london"],
    ["Phiên: Mỹ (12-21 UTC)", (t) => t.tags.session === "ny"],
    ["Phiên: Ngoài giờ (21-24)", (t) => t.tags.session === "off"],
  ];
  for (const [name, pred] of slices) {
    const sub = allNewTrades.filter(pred);
    if (sub.length >= 5) console.log("  " + fmtRow(name, sub));
  }

  // 6) GIẢ LẬP LỚP "DUYỆT THEO CẢM GIÁC" TRÊN CHÍNH BASELINE `key-volume.ts`!
  // Chấm nhãn cảm giác tại đúng thời điểm nến ngay trước khi vào mỗi lệnh của `key-volume.ts` (zero-lookahead)
  if (kv.trades.length > 0) {
    const timeToIdx = new Map<number, number>();
    candles.forEach((c, idx) => timeToIdx.set(c.openTime, idx));
    const taggedKv: { grossR: number; netR: number; branch: string; entryTime: number; tags: FeelContextTags }[] = [];
    for (const t of kv.trades) {
      const idx = timeToIdx.get(t.entryTime);
      if (idx == null || idx < 60) continue;
      // Dùng đúng nến đóng trước khi khớp (`idx - 1`) để 100% zero-lookahead
      const tags = evaluateFeelContextAt(candles.slice(Math.max(0, idx - 600), idx), Math.min(idx - 1, 599), t.direction);
      taggedKv.push({ grossR: t.grossR, netR: t.netR, branch: t.branch, entryTime: t.entryTime, tags });
    }
    console.log(`\n▸ KIỂM CHỨNG NHÃN CẢM GIÁC TRÊN CHÍNH LỆNH CỦA BOT HIỆN TẠI (key-volume.ts, ${taggedKv.length} lệnh):`);
    const fmtKv = (lbl: string, arr: typeof taggedKv) => {
      if (!arr.length) return;
      const g = sum(arr.map((x) => x.grossR));
      const nt = sum(arr.map((x) => x.netR));
      const w = arr.filter((x) => x.grossR > 0).length;
      const isG = sum(arr.filter((x) => x.entryTime < splitTime).map((x) => x.grossR));
      const oosG = sum(arr.filter((x) => x.entryTime >= splitTime).map((x) => x.grossR));
      console.log(`  ${lbl.padEnd(32)} ${String(arr.length).padStart(4)} lệnh | WR ${((100 * w) / arr.length).toFixed(0).padStart(2)}% | Gross ${g >= 0 ? "+" : ""}${g.toFixed(1).padStart(6)}R (${(g / arr.length >= 0 ? "+" : "")}${(g / arr.length).toFixed(3)}/L) | Net14 ${nt >= 0 ? "+" : ""}${nt.toFixed(1).padStart(6)}R | IS ${isG >= 0 ? "+" : ""}${isG.toFixed(1)}R / OOS ${oosG >= 0 ? "+" : ""}${oosG.toFixed(1)}R`);
    };
    fmtKv("Tất cả lệnh bot cũ", taggedKv);
    fmtKv("↳ Daily: Thuận chuỗi", taggedKv.filter((x) => x.tags.alignedDaily === true));
    fmtKv("↳ Daily: Ngược chuỗi", taggedKv.filter((x) => x.tags.alignedDaily === false));
    fmtKv("↳ Vị trí: Cái rìa Daily", taggedKv.filter((x) => x.tags.dailyZone === "rim"));
    fmtKv("↳ Vị trí: Giữa sóng Daily", taggedKv.filter((x) => x.tags.dailyZone === "mid"));
    fmtKv("↳ Cấu trúc: SỆ / DỒN", taggedKv.filter((x) => x.tags.saggingOrPressing));
    fmtKv("↳ Cấu trúc: V-shape ngược", taggedKv.filter((x) => x.tags.vShapeAgainst));
    fmtKv("↳ Phiên Á (00-07 UTC)", taggedKv.filter((x) => x.tags.session === "asia"));
    fmtKv("↳ Phiên Âu (07-12 UTC)", taggedKv.filter((x) => x.tags.session === "london"));
    fmtKv("↳ Phiên Mỹ (12-21 UTC)", taggedKv.filter((x) => x.tags.session === "ny"));
    fmtKv("↳ Ngoài giờ (21-24 UTC)", taggedKv.filter((x) => x.tags.session === "off"));
    fmtKv("↳ Lọc: KHÔNG sệ/V-shape + Âu/Mỹ", taggedKv.filter((x) => !x.tags.saggingOrPressing && !x.tags.vShapeAgainst && (x.tags.session === "london" || x.tags.session === "ny")));
  }
}

function main(): void {
  // 1) XAUUSDT: toàn bộ 12 tháng trên Binance (bỏ nến cuối tuần đúng luật live bot)
  const xauRaw = loadCached("xauusdt");
  const xau = xauRaw.filter((c) => !goldClosedNy(c.openTime));
  const xauMid = xau[Math.floor(xau.length / 2)].openTime;
  reportDataset("VÀNG XAUUSDT (Toàn bộ 12 tháng, bỏ cuối tuần)", "XAUUSDT", xau, xauMid);

  // 2) BTCUSDT: cửa sổ 1 năm cùng kỳ với XAUUSDT (2025-12 → 2026-12)
  const btcAll = loadCached("btcusdt");
  const xauStart = xau[0].openTime;
  const btc1y = btcAll.filter((c) => c.openTime >= xauStart);
  const btc1yMid = btc1y[Math.floor(btc1y.length / 2)].openTime;
  reportDataset("BTCUSDT — CÙNG KỲ 12 THÁNG VỚI VÀNG", "BTCUSDT", btc1y, btc1yMid);

  // 3) BTCUSDT: toàn bộ 6,3 năm (2020-09 → 2026-12, IS 2020–2023 vs OOS 2024–2026)
  const btcSplit = Date.UTC(2024, 0, 1);
  reportDataset("BTCUSDT — TOÀN BỘ 6,3 NĂM (IS 2020-23 vs OOS 2024-26)", "BTCUSDT", btcAll, btcSplit);
}

main();
