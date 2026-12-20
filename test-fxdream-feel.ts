/**
 * test-fxdream-feel.ts — Kiểm định zero-lookahead, Inside Bar Swing Gate, 3 nhánh cảm giác mới,
 * và cơ chế quản trị lệnh của `fxdream-feel.ts`.
 *
 * Chạy: ./node_modules/.bin/ts-node --transpile-only test-fxdream-feel.ts
 */

import assert from "assert";
import fs from "fs";
import path from "path";
import { Candle, TF_MS } from "./types";
import {
  DEFAULT_FEEL_PARAMS,
  detectFeelSignals,
  feelParamsFor,
  findInsideBarSwings,
  runFeelBacktest,
} from "./fxdream-feel";

const M15 = TF_MS["15m"];
const T0 = Date.UTC(2026, 0, 1, 0, 0);

function bar(i: number, open: number, high: number, low: number, close: number, volume = 100): Candle {
  return { openTime: T0 + i * M15, open, high, low, close, volume };
}

function testInsideBarSwingGate(): void {
  // 1) Swing High thường (nến phải phá luôn đáy nến giữa -> duyệt ngay tại i = 2)
  const normal: Candle[] = [
    bar(0, 100, 102, 99, 101),
    bar(1, 101, 106, 100, 104), // mid high = 106, low = 100
    bar(2, 104, 105, 98, 99),   // KHÔNG phải inside bar (low 98 < 100)
  ];
  const s1 = findInsideBarSwings(normal).filter((s) => s.type === "high");
  assert.strictEqual(s1.length, 1);
  assert.strictEqual(s1[0].index, 1);
  assert.strictEqual(s1[0].confirmIndex, 2);

  // 2) Inside Bar ở nến phải → phá biên TRÊN trước → LOẠI (swing giả!)
  const falseSwing: Candle[] = [
    bar(0, 100, 102, 99, 101),
    bar(1, 101, 106, 100, 105), // mid [100, 106]
    bar(2, 105, 105.5, 101, 103), // Inside bar
    bar(3, 103, 104, 101.5, 102), // vẫn trong range
    bar(4, 102, 108, 102, 107),   // phá high 106 trước -> LOẠI
    bar(5, 107, 107, 95, 96),     // sau này có rơi cũng không được duyệt lại
  ];
  const s2 = findInsideBarSwings(falseSwing).filter((s) => s.type === "high" && s.index === 1);
  assert.strictEqual(s2.length, 0, "Swing High có Inside Bar nhưng phá lên trước phải bị loại");

  // 3) Inside Bar ở nến phải → đóng phá biên DƯỚI trước → DUYỆT tại chính nến phá (i = 4)
  const confirmedInside: Candle[] = [
    bar(0, 100, 102, 99, 101),
    bar(1, 101, 106, 100, 105),   // mid [100, 106]
    bar(2, 105, 105.5, 101, 103), // Inside bar
    bar(3, 103, 104, 99.5, 101),  // chỉ quét râu dưới 100, close vẫn >= 100 -> chưa duyệt!
    bar(4, 101, 102, 98, 99),     // close 99 < 100 -> DUYỆT tại index 4
  ];
  const s3 = findInsideBarSwings(confirmedInside).filter((s) => s.type === "high" && s.index === 1);
  assert.strictEqual(s3.length, 1);
  assert.strictEqual(s3[0].confirmIndex, 4, "Phải chờ đóng dưới low[mid] mới duyệt");
  console.log("✅ testInsideBarSwingGate passed");
}

function testSecondLegEdgeSynthetic(): void {
  // Dựng 80 nến bình ổn quanh 100 → Pha 1 xả hoảng loạn xuống 94 kèm vol to → Pha 2 tích lũy 8 nến quanh 94.5-95.5 vol dịu → Pha 3 dìm 93.7 kèm vol hấp thụ rồi đóng giật lại 95.3
  const cs: Candle[] = [];
  for (let i = 0; i < 80; i++) {
    const base = 100 + Math.sin(i * 0.3) * 0.4;
    cs.push(bar(i, base, base + 0.5, base - 0.5, base + 0.1, 100));
  }
  // Pha 1: xả mạnh trong 3 nến (80..82) từ ~100.5 về 94.0 (drop 6.5 >> 2.8 * ATR ~ 1.0)
  cs.push(bar(80, 100.2, 100.3, 98.0, 98.2, 260));
  cs.push(bar(81, 98.2, 98.3, 95.5, 95.8, 340));
  cs.push(bar(82, 95.8, 96.0, 94.0, 94.8, 420)); // shockExtreme = 94.0, shockOrigin = 100.5
  // Pha 2: 8 nến tích lũy dày & vol dịu dần (83..90) trong [94.3, 95.6]
  for (let k = 0; k < 8; k++) {
    const idx = 83 + k;
    cs.push(bar(idx, 94.9, 95.5, 94.4, 95.0, 90 - k * 4));
  }
  // Pha 3: nến 91 dìm thủng rìa 94.0 xuống 93.4 kèm vol hấp thụ 220, rút râu đóng giật lên 95.3
  cs.push(bar(91, 95.0, 95.5, 93.4, 95.3, 220));
  // Thêm 30 nến sau đó chạy lên TP 100.5
  for (let k = 0; k < 30; k++) {
    const idx = 92 + k;
    const p = 95.3 + k * 0.25;
    cs.push(bar(idx, p, p + 0.4, p - 0.2, p + 0.25, 110));
  }

  const sigs = detectFeelSignals(cs, {
    ...DEFAULT_FEEL_PARAMS,
    enabledBranches: ["second-leg-edge"],
    minStopPct: 0.001,
    maxStopPct: 0.05,
  });
  assert.ok(sigs.length >= 1, `Kỳ vọng phát hiện second-leg-edge, nhận được ${sigs.length}`);
  assert.strictEqual(sigs[0].branch, "second-leg-edge");
  assert.strictEqual(sigs[0].dir, "long");
  assert.strictEqual(sigs[0].index, 91);

  const bt = runFeelBacktest("SYN", cs, {
    ...DEFAULT_FEEL_PARAMS,
    enabledBranches: ["second-leg-edge"],
    exitMode: "fixed",
    minStopPct: 0.001,
    maxStopPct: 0.05,
  });
  assert.strictEqual(bt.trades.length, 1);
  assert.strictEqual(bt.trades[0].reason, "target");
  assert.ok(bt.trades[0].grossR > 2, `Kỳ vọng R > 2, nhận ${bt.trades[0].grossR}`);
  console.log("✅ testSecondLegEdgeSynthetic passed");
}

function testExitModesHoldSlVsBe(): void {
  // Tạo chuỗi nến sao cho sau khi chạm +1.6R (partialAtR=1.5), giá nhây quay lại ĐÚNG entry rồi mới vọt tới TP (+3.5R):
  // - `be-2r-swing` (partialAtR=2) chưa chốt ở 1.6R → ở đây ta cho chạm +2.1R rồi quay về đúng entry rồi lên +3.5R:
  //   · `be-2r-swing` chốt 50% ở 2R, kéo SL về entry → bị đá BE ở nến nhây!
  //   · `fx-hold-sl` chốt 50% ở 1.5R, GIỮ SL gốc → sống qua cú nhây về entry rồi ăn trọn TP 3.5R!
  const cs: Candle[] = [];
  for (let i = 0; i < 80; i++) {
    const base = 100 + Math.sin(i * 0.3) * 0.4;
    cs.push(bar(i, base, base + 0.5, base - 0.5, base + 0.1, 100));
  }
  cs.push(bar(80, 100.2, 100.3, 98.0, 98.2, 260));
  cs.push(bar(81, 98.2, 98.3, 95.5, 95.8, 340));
  cs.push(bar(82, 95.8, 96.0, 94.0, 94.8, 420));
  for (let k = 0; k < 8; k++) cs.push(bar(83 + k, 94.9, 95.5, 94.4, 95.0, 80));
  cs.push(bar(91, 95.0, 95.5, 93.6, 95.3, 240)); // signal tại 91, entry tại 92 open = 95.3, SL ~ 93.45, risk ~ 1.85, TP ~ 100.5
  // 92: mở 95.3, chạy lên 99.2 (+2.1R) → cả 1.5R và 2R đều chạm
  cs.push(bar(92, 95.3, 99.2, 95.2, 98.8, 120));
  // 93: cú nhây đạp xuống 95.0 (xuyên entry 95.3 nhưng còn xa SL gốc 93.45!)
  cs.push(bar(93, 98.8, 98.9, 95.0, 96.5, 110));
  // 94: bật vọt chạm TP 100.5
  cs.push(bar(94, 96.5, 101.0, 96.4, 100.8, 150));
  for (let k = 0; k < 30; k++) cs.push(bar(95 + k, 100.8, 101.2, 100.4, 100.9, 100));

  const pBase = { ...DEFAULT_FEEL_PARAMS, enabledBranches: ["second-leg-edge"] as any, minStopPct: 0.001, maxStopPct: 0.05 };
  const beRes = runFeelBacktest("SYN", cs, { ...pBase, exitMode: "be-2r-swing" });
  const holdRes = runFeelBacktest("SYN", cs, { ...pBase, exitMode: "fx-hold-sl" });

  assert.strictEqual(beRes.trades.length, 1);
  assert.strictEqual(holdRes.trades.length, 1);
  assert.strictEqual(beRes.trades[0].reason, "positive-stop", "be-2r-swing phải bị đá BE ở nến nhây");
  assert.strictEqual(holdRes.trades[0].reason, "target", "fx-hold-sl phải sống qua nến nhây và chạm TP");
  assert.ok(holdRes.trades[0].grossR > beRes.trades[0].grossR, "fx-hold-sl phải lãi cao hơn khi giá nhây về entry");

  // Kiểm tra thêm `fx-anti-nhay`: thay bar 92..94 bằng kịch bản vào xong không chạy mà đóng sệ qua -0.5R rồi mới chạm SL
  const csNhay = cs.slice(0, 92);
  csNhay.push(bar(92, 95.3, 95.8, 95.1, 95.4, 90));  // MFE nhỏ (<0.8R)
  csNhay.push(bar(93, 95.4, 95.5, 94.0, 94.2, 120)); // đóng 94.2 < 95.3 - 0.5*1.85 (~94.37) -> anti-nhay cắt sớm!
  csNhay.push(bar(94, 94.2, 94.3, 92.0, 92.2, 150)); // bar sau mới thủng SL gốc 93.45
  for (let k = 0; k < 30; k++) csNhay.push(bar(95 + k, 92.2, 92.5, 91.8, 92.0, 100));

  const fixedNhay = runFeelBacktest("SYN", csNhay, { ...pBase, exitMode: "fixed" });
  const antiNhay = runFeelBacktest("SYN", csNhay, { ...pBase, exitMode: "fx-anti-nhay" });
  assert.strictEqual(fixedNhay.trades[0].reason, "stop");
  assert.strictEqual(antiNhay.trades[0].reason, "anti-nhay");
  assert.ok(antiNhay.trades[0].grossR > fixedNhay.trades[0].grossR, "fx-anti-nhay phải giảm lỗ so với ngồi chờ full SL");
  console.log("✅ testExitModesHoldSlVsBe (+ fx-anti-nhay) passed");
}

function testZeroLookaheadOnRealData(): void {
  const file = path.join(process.cwd(), ".cache", "klines", "futures", "btcusdt_15m.json");
  if (!fs.existsSync(file)) {
    console.log("⚠️ Bỏ qua testZeroLookaheadOnRealData (thiếu cache BTC)");
    return;
  }
  const all = JSON.parse(fs.readFileSync(file, "utf8")) as Candle[];
  const sample = all.slice(-3000); // ~31 ngày M15 thật
  const params = feelParamsFor("BTCUSDT", {
    enabledBranches: ["wick-unfilled-rush", "wick-filled-control", "second-leg-edge", "daily-rim-reclaim", "vol-define-retest"],
  });
  const fullSigs = detectFeelSignals(sample, params);
  assert.ok(fullSigs.length > 0, "Phải có tín hiệu trên 3000 nến BTC thật để kiểm tra bất biến tiền tố");

  // Cắt ở nhiều mốc T khác nhau (bao gồm chính mốc có tín hiệu) và khẳng định tập tín hiệu <= T TRÙNG KHỚP 100%!
  const cutoffs = [800, 1500, 2200, fullSigs[Math.floor(fullSigs.length / 2)].index, fullSigs[fullSigs.length - 1].index];
  for (const T of cutoffs) {
    const prefixSigs = detectFeelSignals(sample.slice(0, T + 1), params);
    const expected = fullSigs.filter((s) => s.index <= T);
    assert.strictEqual(
      prefixSigs.length,
      expected.length,
      `Lookahead leak tại T=${T}: prefix=${prefixSigs.length} vs full=${expected.length}`,
    );
    for (let k = 0; k < expected.length; k++) {
      assert.strictEqual(prefixSigs[k].id, expected[k].id);
      assert.strictEqual(prefixSigs[k].stop, expected[k].stop);
      assert.strictEqual(prefixSigs[k].target, expected[k].target);
      assert.deepStrictEqual(prefixSigs[k].tags, expected[k].tags);
    }
  }
  console.log(`✅ testZeroLookaheadOnRealData passed (${fullSigs.length} signals checked across ${cutoffs.length} cutoffs)`);
}

testInsideBarSwingGate();
testSecondLegEdgeSynthetic();
testExitModesHoldSlVsBe();
testZeroLookaheadOnRealData();
console.log("\n🎉 ALL fxdream-feel TESTS PASSED!");
