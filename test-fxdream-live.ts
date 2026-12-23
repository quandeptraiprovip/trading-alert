/**
 * test-fxdream-live.ts — Luồng bot FX Dream có hỏi ý, chạy trên SÀN GIẢ và nến giả lập.
 *
 * KHÔNG import load-env: env sạch, Telegram tắt, không đụng key thật. State ghi vào thư mục tạm.
 * Run: npm run test:fxdream-live
 */
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import { FxDreamLive, FxDreamLiveOptions, isNightVn, parseEditText, parsePrice, pickLeverage } from "./fxdream-live";
import { positiveStopPrice } from "./fxdream-context";
import { buildMegaEventCalendar, detectEventKeyAtLatest, etDateToUtcMs, nextMegaEvents } from "./fxdream-event-key";
import { FakeVenue } from "./fxdream-fake-venue";
import { KEY_VOLUME_CONFIG } from "./key-volume";
import { buildProposalSvg, renderPng } from "./fxdream-image";
import { Candle, TF_MS } from "./types";

type Bar = { open: number; high: number; low: number; close: number; volume?: number };
const M15 = TF_MS["15m"];
const BELOW: Bar = { open: 99.3, high: 99.5, low: 99.1, close: 99.4 };

/**
 * Cùng hình với fixture nhánh 4 của test-key-volume.ts: key 100 ở nến 100, nến 701 râu chạm key
 * thành đỉnh phản ứng 100,3, nến xanh 704 lên đỉnh thấp hơn 99,75, nến 705 xác nhận.
 */
function fixture(base: number, tail: Bar[]): Candle[] {
  const bars: Bar[] = [];
  for (let i = 0; i < 700; i++) {
    bars.push(i === 100 ? { open: 100.0, high: 100.1, low: 99.0, close: 99.2, volume: 2000 } : BELOW);
  }
  // Đáy cấu trúc lớn trong cửa sổ quét làm mục tiêu cho lệnh SHORT
  bars[500] = { open: 99.3, high: 99.5, low: 90.0, close: 99.4 };
  bars.push(
    { open: 99.4, high: 99.9, low: 99.35, close: 99.85 },
    { open: 99.85, high: 100.3, low: 99.8, close: 99.95 },
    { open: 99.95, high: 100.0, low: 99.4, close: 99.45 },
    { open: 99.45, high: 99.5, low: 99.2, close: 99.3 },
    { open: 99.3, high: 99.75, low: 99.25, close: 99.7 },
    { open: 99.7, high: 99.72, low: 99.1, close: 99.15 },
    ...tail,
  );
  return bars.map((b, i) => ({
    openTime: base + i * M15, open: b.open, high: b.high, low: b.low, close: b.close,
    volume: b.volume ?? 100, quoteVolume: b.volume ?? 100, takerBuyVolume: (b.volume ?? 100) / 2,
  }));
}
const CONFIRM = 705;

const PARAMS = {
  ...KEY_VOLUME_CONFIG,
  minRR: 0,
  requireStructuralTarget: false,
  requireKeyMaturation: false,
  enableSweepBranch: false,
  enableVolumeReversalBranch: false,
  enableKeyTrapBranch: false,
};

/** Chạy bot từ nến `startAt` tới hết `candles`; `onPending` quyết định từng đề nghị. */
async function replay(
  candles: Candle[],
  startAt: number,
  onPending: (fx: FxDreamLive, id: string) => Promise<void>,
  setup?: (venue: FakeVenue, dir: string) => void,
  params = PARAMS,
  extra: Pick<FxDreamLiveOptions, "symbol" | "stateName" | "marketClosed"> = { symbol: "test" },
) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-test-"));
  const venue = new FakeVenue();
  let idx = startAt;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  setup?.(venue, dir);
  const fx = new FxDreamLive({
    ...extra, venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  const log = console.log;
  console.log = () => {};
  try {
    await fx.start();
    for (idx = startAt + 1; idx < candles.length; idx++) {
      venue.step(candles[idx]);
      clock = candles[idx].openTime + M15 + 5000;
      await fx.tick();
      for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await onPending(fx, p.id);
      const trail = fx.snapshot().position?.trailAsk;
      if (trail) await onPending(fx, trail.id);
    }
  } finally {
    console.log = log;
  }
  const journalFile = path.join(dir, `${extra.stateName ?? "fxdream"}-trades.jsonl`);
  const journal = fs.existsSync(journalFile)
    ? fs.readFileSync(journalFile, "utf8").trim().split("\n").map((l) => JSON.parse(l))
    : [];
  return { fx, venue, journal, dir };
}

// Giờ VN ban ngày: nến 0 mở lúc 07:00 VN ⇒ nến xác nhận đóng 15:30 VN.
const DAY = 0;
// Dịch 9h30 ⇒ nến xác nhận đóng 01:00 VN.
const NIGHT = 9.5 * 3600_000;

const TAIL: Bar[] = [
  { open: 99.15, high: 99.35, low: 99.1, close: 99.2 }, // hồi chạm mép 99,3 → khớp
  { open: 99.2, high: 99.25, low: 97.0, close: 97.3 }, // chạm +2R (97,17) → chốt 50%
  { open: 97.3, high: 99.4, low: 97.2, close: 99.35 }, // quay lên chạm SL đã dời về giá vào
  BELOW,
];

const POS_SL = Math.round(positiveStopPrice(99.3, "short") * 100) / 100; // 99.12 (cộng bù phí 0.18%)

async function testApproveFillPartialBreakeven(): Promise<void> {
  const candles = fixture(DAY, TAIL);
  assert.equal(isNightVn(candles[CONFIRM].openTime + M15), false);
  const { fx, venue, journal } = await replay(candles, CONFIRM - 1, (f, id) => f.decide(id, true));
  const p = fx.snapshot().proposals[0];
  assert.ok(p, "nến xác nhận đỉnh thấp hơn phải sinh đề nghị");
  assert.equal(p.kind, "limit");
  assert.equal(p.dir, "short");
  assert.equal(p.branch, "key-lower-high");
  assert.equal(p.entry, 99.3, "LIMIT ở mép dưới thân nến xanh");
  assert.equal(p.auto, false, "ban ngày phải hỏi");
  assert.equal(p.status, "approved");
  assert.ok(p.copilot, "đề nghị phải đính kèm thẻ bối cảnh Copilot (Daily/MB/Key/Biên độ/SL 2×)");
  assert.ok(p.copilot!.wideStop > p.stop, "SL 2× né râu của SHORT phải cao hơn SL gốc");
  const opened = journal.find((e) => e.event === "opened");
  assert.ok(opened, "LIMIT phải khớp và mở vị thế");
  assert.equal(opened.entry, 99.3);
  assert.ok(opened.stop > 100.3, "SL ngoài đỉnh phản ứng");
  assert.ok(opened.riskUsd > 4.5 && opened.riskUsd < 5.1, `lệnh bạn duyệt: rủi ro đủ $5, được ${opened.riskUsd}`);
  const closed = journal.find((e) => e.event === "closed");
  assert.ok(closed, "vị thế phải đóng");
  assert.equal(closed.reason, "SL dương sau khi chốt 50%");
  assert.ok(closed.grossR > 1.05 && closed.grossR < 1.15, `chốt 50% ở 2R + 50% thoát ở SL dương ${POS_SL} ≈ +1,08R, được ${closed.grossR}`);
  assert.equal(venue.pos, 0);
  assert.equal(fx.snapshot().position, null);
}

/** Khớp, chốt 50% ở 2R, rồi swing đỉnh 98,0 xác nhận ở nến cuối → đề nghị dời SL về ~98,08. */
const TRAIL_SETUP: Bar[] = [
  { open: 99.15, high: 99.35, low: 99.1, close: 99.2 }, // khớp LIMIT 99.3
  { open: 99.2, high: 97.5, low: 97.0, close: 97.3 }, // chạm 2R -> chốt 50%
  { open: 97.3, high: 97.6, low: 97.1, close: 97.2 },
  { open: 97.2, high: 98.0, low: 97.1, close: 97.5 }, // đỉnh swing 98.0 (> 97.6 và > 97.5)
  { open: 97.5, high: 97.7, low: 97.2, close: 97.3 }, // nến phải 1
  { open: 97.3, high: 97.5, low: 97.0, close: 97.1 }, // nến phải 2 -> xác nhận đỉnh -> đề nghị dời SL ~98.08
];
const TRAIL_TAIL: Bar[] = [
  ...TRAIL_SETUP,
  { open: 97.1, high: 98.5, low: 97.0, close: 98.4 }, // chạm trailing stop
  BELOW,
];
const isTrail = (id: string) => id.includes("_sl");
/** 1R của lệnh SHORT trong fixture (SL ~100,36 − vào 99,3) và kết quả khi runner thoát ở ~98,08. */
const RISK = 1.0645;
const TRAIL_R = 1 + 0.5 * (99.3 - 98.079) / RISK;

/** ✅ Dời SL ngay khi được hỏi: SL dời trước nến kế tiếp. */
async function testLiveSwingTrailingStop(): Promise<void> {
  const candles = fixture(DAY, TRAIL_TAIL);
  const { fx, venue, journal } = await replay(candles, CONFIRM - 1, (f, id) => f.decide(id, true));
  const closed = journal.find((e) => e.event === "closed");
  assert.ok(closed, "vị thế phải đóng ở trailing stop");
  assert.equal(closed.reason, "Trailing SL sau khi chốt 50%");
  assert.ok(closed.grossR > 1.3, `ăn 50% ở 2R và runner thoát ở ~98.08 (> entry 99.3) -> grossR = ${closed.grossR} > 1.3R`);
  assert.equal(venue.pos, 0);
  assert.equal(fx.snapshot().position, null);
}

/** User 18/10/26: ban ngày hỏi trước khi dời; 15 phút không trả lời thì bot tự dời. */
async function testTrailAutoMovesAfter15Min(): Promise<void> {
  const tail: Bar[] = [
    ...TRAIL_SETUP,
    { open: 97.1, high: 97.6, low: 97.0, close: 97.3 }, // chưa chạm 98.08, chưa chạm SL cũ 99.3
    { open: 97.3, high: 98.5, low: 97.2, close: 98.4 }, // chạm SL đã tự dời
    BELOW,
  ];
  const slWhileAsking: number[] = [];
  const { fx, journal } = await replay(fixture(DAY, tail), CONFIRM - 1, async (f, id) => {
    if (isTrail(id)) slWhileAsking.push(f.snapshot().position!.slNow);
    else await f.decide(id, true);
  });
  assert.deepEqual(slWhileAsking, [POS_SL], "hỏi đúng một lần, SL chưa dời trong lúc chờ (đang ở SL dương)");
  const closed = journal.find((e) => e.event === "closed");
  assert.ok(closed, "vị thế phải đóng ở SL đã tự dời");
  assert.equal(closed.reason, "Trailing SL sau khi chốt 50%");
  assert.ok(Math.abs(closed.grossR - TRAIL_R) < 0.02, `50% ở 2R + 50% thoát ở ~98,08 ≈ ${TRAIL_R.toFixed(2)}R, được ${closed.grossR}`);
  assert.equal(fx.snapshot().position, null);
}

/** ❌ Giữ SL cũ: không dời, cùng swing đó không hỏi lại ở nến sau. */
async function testTrailRejectKeepsStop(): Promise<void> {
  let asks = 0;
  const { journal } = await replay(fixture(DAY, TRAIL_TAIL), CONFIRM - 1, async (f, id) => {
    if (!isTrail(id)) return f.decide(id, true);
    asks++;
    await f.decide(id, false);
    assert.equal(f.snapshot().position!.slNow, POS_SL);
    assert.equal(f.snapshot().position!.trailAsk, null);
  });
  assert.equal(asks, 1, "swing đã bị từ chối không được hỏi lại");
  const closed = journal.find((e) => e.event === "closed");
  assert.equal(closed.reason, "SL dương sau khi chốt 50%", "giữ SL ở SL dương");
}

/** ✏️ Sửa: gõ SL khác thì dời đúng giá đó; SL sai phía giá bị từ chối. */
async function testTrailEdit(): Promise<void> {
  const { fx, journal } = await replay(fixture(DAY, TRAIL_TAIL), CONFIRM - 1, async (f, id) => {
    if (!isTrail(id)) return f.decide(id, true);
    await f.startEdit(id);
    assert.equal(f.snapshot().editingId, id);
    assert.equal(await f.handleText("sl 96"), true);
    assert.equal(f.snapshot().position!.slNow, POS_SL, "SL của SHORT dưới giá hiện tại bị từ chối");
    assert.equal(f.snapshot().editingId, id, "vẫn đang sửa");
    assert.equal(await f.handleText("sl 98,3"), true);
    assert.equal(f.snapshot().position!.slNow, 98.3);
    assert.equal(f.snapshot().position!.trailAsk, null);
    assert.equal(f.snapshot().editingId, null);
  });
  const closed = journal.find((e) => e.event === "closed");
  assert.equal(closed.reason, "Trailing SL sau khi chốt 50%");
  const r = 1 + 0.5 * (99.3 - 98.3) / RISK;
  assert.ok(Math.abs(closed.grossR - r) < 0.02, `50% ở 2R + 50% thoát ở 98,3 ≈ ${r.toFixed(2)}R, được ${closed.grossR}`);
  assert.equal(fx.snapshot().position, null);
}

/** User 18/10/26: 00:00–06:00 dời SL trailing ngay, không hỏi. */
async function testTrailNightMovesWithoutAsking(): Promise<void> {
  let asks = 0;
  const { journal } = await replay(fixture(NIGHT, TRAIL_TAIL), CONFIRM - 1, async (f, id) => {
    if (isTrail(id)) asks++;
    else await f.decide(id, true);
  });
  assert.equal(asks, 0, "ban đêm không hỏi");
  const closed = journal.find((e) => e.event === "closed");
  assert.equal(closed.reason, "Trailing SL sau khi chốt 50%");
  assert.ok(Math.abs(closed.grossR - TRAIL_R) < 0.02, `50% ở 2R + 50% thoát ở ~98,08 ≈ ${TRAIL_R.toFixed(2)}R, được ${closed.grossR}`);
}

async function testRejectPlacesNothing(): Promise<void> {
  const { fx, venue, journal } = await replay(fixture(DAY, TAIL), CONFIRM - 1, (f, id) => f.decide(id, false));
  assert.equal(fx.snapshot().proposals[0].status, "rejected");
  assert.equal(venue.fills.length, 0, "bỏ qua thì không có lệnh nào");
  assert.equal(journal.length, 0);
}

async function testNightAutoEnters(): Promise<void> {
  const candles = fixture(NIGHT, TAIL);
  assert.equal(isNightVn(candles[CONFIRM].openTime + M15), true);
  let asked = 0;
  const { fx, journal } = await replay(candles, CONFIRM - 1, async () => { asked++; });
  assert.equal(asked, 0, "00:00–06:00 không hỏi");
  const p = fx.snapshot().proposals[0];
  assert.equal(p.auto, true);
  assert.equal(p.status, "approved");
  const opened = journal.find((e) => e.event === "opened");
  assert.ok(opened, "tự vào lệnh");
  assert.ok(opened.riskUsd > 2 && opened.riskUsd < 2.6, `tự vào ban đêm: nửa rủi ro $2,5, được ${opened.riskUsd}`);
}

/** User 06/10/26: ban đêm mà TP < 1R thì KHÔNG tự vào — hỏi như ban ngày, duyệt thì đủ $5. */
async function testNightThinTargetAsks(): Promise<void> {
  let asked = 0;
  const { fx, journal } = await replay(fixture(NIGHT, TAIL), CONFIRM - 1, async (f, id) => {
    asked++;
    await f.decide(id, true);
  }, undefined, { ...PARAMS, finalTargetR: 0.5, targetMode: "capped-r" });
  const p = fx.snapshot().proposals[0];
  assert.ok(Math.abs(p.target - p.entry) < Math.abs(p.entry - p.stop), "fixture phải có TP < 1R");
  assert.equal(p.auto, false, "TP < 1R ban đêm không được tự vào");
  assert.equal(asked, 1, "phải hỏi ý");
  const opened = journal.find((e) => e.event === "opened");
  assert.ok(opened && opened.riskUsd > 4.5, "bạn duyệt thì rủi ro đủ $5");
}

/** Ổ đầy (06/10/26): ghi state lỗi không được làm bot bỏ dở việc huỷ LIMIT hết hạn. */
async function testLimitExpiresWhenDiskFull(): Promise<void> {
  const AWAY: Bar = { open: 99.0, high: 99.1, low: 98.9, close: 99.0 };
  const { fx, venue, journal } = await replay(
    fixture(DAY, Array(20).fill(AWAY)),
    CONFIRM - 1,
    (f, id) => f.decide(id, true),
    (_v, dir) => fs.mkdirSync(path.join(dir, "fxdream-state.json.tmp")), // writeFileSync → EISDIR
  );
  assert.equal(fx.snapshot().proposals[0].status, "approved");
  assert.ok(journal.some((e) => e.event === "limit-placed"), "LIMIT phải được đặt");
  assert.ok(journal.some((e) => e.event === "limit-expired"), "hết 16 nến phải huỷ LIMIT dù không ghi được state");
  assert.equal(venue.orders.length, 0, "không còn lệnh chờ trên sàn");
  assert.equal(fx.snapshot().working, null);
  assert.equal(venue.fills.length, 0);
}

async function testForeignPositionBlocks(): Promise<void> {
  const { fx, venue } = await replay(fixture(DAY, TAIL), CONFIRM - 1, (f, id) => f.decide(id, true), (v) => {
    v.pos = 0.5;
    v.entry = 99;
  });
  assert.ok(fx.blocked, "vị thế lạ trên sàn phải khoá bot");
  assert.equal(fx.snapshot().proposals[0].status, "skipped");
  assert.equal(venue.orders.length + venue.fills.length, 0, "không đụng vào vị thế lạ");
}

async function testUnansweredProposalExpires(): Promise<void> {
  // Đề nghị không được trả lời thì hết hạn, không vào.
  const { fx, venue } = await replay(fixture(DAY, [...TAIL, BELOW, BELOW, BELOW, ...Array(16).fill(BELOW)]), CONFIRM - 1, async () => {});
  assert.equal(fx.snapshot().proposals[0].status, "expired");
  assert.equal(venue.fills.length, 0);
}

function testParsePrice(): void {
  assert.equal(parsePrice("78900"), 78900);
  assert.equal(parsePrice("78,900.5"), 78900.5);
  assert.equal(parsePrice("78.900,5"), 78900.5);
  assert.equal(parsePrice("78900,5"), 78900.5);
  assert.equal(parsePrice("78.900"), 78900, "một dấu chấm + đúng 3 số = phân cách nghìn");
  assert.equal(parsePrice("99.35"), 99.35);
  assert.equal(parsePrice("abc"), null);
  assert.deepEqual(parseEditText("sl 79400 tp 78300"), { stop: 79400, target: 78300 });
  assert.deepEqual(parseEditText("Vào: 78.850,5"), { entry: 78850.5 });
  assert.deepEqual(parseEditText("entry=78850 SL=79,400"), { entry: 78850, stop: 79400 });
  // Giá vàng (2 số lẻ).
  assert.equal(parsePrice("4172.35"), 4172.35);
  assert.equal(parsePrice("4.172,35"), 4172.35);
  assert.equal(parsePrice("4172,3"), 4172.3);
  assert.deepEqual(parseEditText("sl 4155,8 tp 4262.4 entry 4,172.35"), { stop: 4155.8, target: 4262.4, entry: 4172.35 });
  assert.equal(parseEditText("ok"), null);
}

/** ✏️ Sửa SL/TP rồi ✅: lệnh vào đúng giá đã sửa, chốt 50% tính lại theo R mới. */
async function testEditThenApprove(): Promise<void> {
  let step = 0;
  const { fx, journal } = await replay(fixture(DAY, TAIL), CONFIRM - 1, async (f, id) => {
    if (step++ > 0) return;
    await f.startEdit(id);
    assert.equal(await f.handleText("sl 99.1 tp 96"), true);
    const bad = f.snapshot().proposals.find((x) => x.id === id)!;
    assert.equal(bad.stop, f.snapshot().proposals[0].stop, "SL dưới entry của lệnh SHORT bị từ chối, giữ nguyên");
    assert.equal(bad.edited, undefined);
    // Gõ nhầm (thiếu chữ số): TP 9,7 vẫn đúng thứ tự TP < entry của SHORT nhưng lệch >20% giá → từ chối.
    assert.equal(await f.handleText("tp 9.7"), true);
    assert.equal(f.snapshot().proposals[0].edited, undefined, "giá lệch >20% so với giá hiện tại bị từ chối");
    assert.equal(await f.handleText("sl 100,5 tp 96"), true);
    await f.decide(id, true);
  });
  const p = fx.snapshot().proposals[0];
  assert.equal(p.stop, 100.5);
  assert.equal(p.target, 96);
  assert.deepEqual(p.edited, ["sl", "tp"]);
  assert.ok(Math.abs(p.partial! - 96.9) < 1e-9, "2R tính lại từ SL mới: 99,3 − 2 * 1,2");
  assert.equal(fx.snapshot().editingId, null);
  const opened = journal.find((e) => e.event === "opened");
  assert.ok(opened, "duyệt sau khi sửa phải vào lệnh");
  assert.equal(opened.stop, 100.5);
  assert.equal(opened.target, 96);
}

/** Đòn bẩy cao nhất mà thanh lý (≈ 1/đòn bẩy − 1%) vẫn cách entry ≥ 1,5× khoảng SL, trần 20x. */
function testPickLeverage(): void {
  assert.equal(pickLeverage(0.003, 20), 20, "SL sát → chạm trần");
  assert.equal(pickLeverage(0.047, 20), 12);
  assert.equal(pickLeverage(0.1, 20), 6, "SL xa nhất cho phép (10%)");
  assert.equal(pickLeverage(0.9, 20), 1);
  for (const sf of [0.001, 0.005, 0.02, 0.05, 0.1]) {
    const lev = pickLeverage(sf, 20);
    assert.ok(lev <= 20 && 1 / lev - 0.01 >= 1.5 * sf, `SL ${sf}: thanh lý phải xa hơn SL, được ${lev}x`);
  }
}

/**
 * User 07/10/26: lệnh vào ở giá đóng không còn trần lệch 0,3R — giá chưa vượt SL là vào, khối lượng
 * và đòn bẩy tính theo khoảng SL từ giá thật. Fixture chỉ sinh LIMIT nên đổi đề nghị thành MARKET.
 */
async function testMarketDriftEntersUntilStop(): Promise<void> {
  const asMarket = (stop: number) => async (f: FxDreamLive, id: string) => {
    const p = f.snapshot().proposals.find((x) => x.id === id)!;
    // Giá hiện tại 99,15 (đóng nến xác nhận). SHORT dự tính 98,5, SL 99,22 ⇒ giá đã trôi 0,9R về phía SL.
    Object.assign(p, { kind: "market", entry: 98.5, stop, target: 94, partial: 98.5 - (stop - 98.5) });
    await f.decide(id, true);
  };
  const drift = await replay(fixture(DAY, TAIL), CONFIRM - 1, asMarket(99.22));
  const opened = drift.journal.find((e) => e.event === "opened");
  assert.ok(opened, "lệch 0,9R vẫn phải vào lệnh");
  assert.equal(opened.entry, 99.15, "khớp ở giá thật");
  assert.ok(opened.riskUsd > 4.9 && opened.riskUsd <= 5, `rủi ro tính từ giá thật vẫn $5, được ${opened.riskUsd}`);
  assert.equal(drift.venue.leverage, pickLeverage(0.07 / 99.15, 20), "đòn bẩy theo khoảng SL thật");

  const past = await replay(fixture(DAY, TAIL), CONFIRM - 1, asMarket(99.1));
  assert.equal(past.fx.snapshot().proposals[0].status, "failed", "giá đã qua SL thì không vào");
  assert.equal(past.venue.fills.length, 0);
}

/** User 06/10/26: sửa SL sát hay xa thì rủi ro vẫn $5 — khối lượng và đòn bẩy tự tính lại. */
async function testEditKeepsRisk(): Promise<void> {
  for (const [sl, lev] of [["99.6", 20], ["104", 12]] as const) {
    let step = 0;
    const { venue, journal } = await replay(fixture(DAY, TAIL), CONFIRM - 1, async (f, id) => {
      if (step++ > 0) return;
      await f.startEdit(id);
      assert.equal(await f.handleText(`sl ${sl}`), true);
      await f.decide(id, true);
    });
    const opened = journal.find((e) => e.event === "opened");
    assert.ok(opened, `SL ${sl}: phải vào lệnh`);
    assert.equal(opened.stop, +sl);
    assert.ok(opened.riskUsd > 4.9 && opened.riskUsd <= 5, `SL ${sl}: rủi ro vẫn $5, được ${opened.riskUsd}`);
    assert.equal(venue.leverage, lev, `SL ${sl}: đòn bẩy ${lev}x`);
  }
}

/** Không ở chế độ sửa thì tin nhắn chữ không bị FX Dream nuốt. */
async function testTextIgnoredWhenNotEditing(): Promise<void> {
  let used: boolean | null = null;
  await replay(fixture(DAY, TAIL), CONFIRM - 1, async (f, id) => {
    if (used !== null) return;
    used = await f.handleText("sl 100");
    await f.decide(id, false);
  });
  assert.equal(used, false);
}

/** Sàn báo lỗi lúc đặt LIMIT → đề nghị "failed" nhưng còn thử lại được; ✅ lần hai đặt lệnh bình thường. */
async function testRetryAfterVenueError(): Promise<void> {
  let calls = 0;
  const { fx, journal } = await replay(fixture(DAY, TAIL), CONFIRM - 1, async (f, id) => {
    await f.decide(id, true);
    const p = f.snapshot().proposals.find((x) => x.id === id)!;
    assert.equal(p.status, "failed");
    assert.equal(p.retryable, true, "lỗi sàn phải cho thử lại");
    assert.match(p.note!, /lỗi sàn: Timestamp/);
    await f.decide(id, true);
  }, (v) => {
    const orig = v.limitOrder.bind(v);
    v.limitOrder = async (...args: Parameters<FakeVenue["limitOrder"]>) => {
      if (calls++ === 0) throw new Error("Timestamp for this request is outside of the recvWindow");
      return orig(...args);
    };
  });
  assert.equal(calls, 2);
  const p = fx.snapshot().proposals[0];
  assert.equal(p.status, "approved");
  assert.ok(journal.some((e) => e.event === "opened"), "thử lại phải vào lệnh");
}

/** Báo lỗi nhưng lệnh THẬT ra đã lên sàn (timeout): thử lại phải khoá, không đặt lệnh thứ hai. */
async function testRetryDoesNotDoubleOrder(): Promise<void> {
  let calls = 0;
  const { fx, venue } = await replay(fixture(DAY, TAIL), CONFIRM - 1, async (f, id) => {
    await f.decide(id, true);
    await f.decide(id, true);
  }, (v) => {
    const orig = v.limitOrder.bind(v);
    v.limitOrder = async (...args: Parameters<FakeVenue["limitOrder"]>) => {
      calls++;
      await orig(...args);
      throw new Error("timeout of 10000ms exceeded");
    };
  });
  assert.equal(calls, 1, "không được gửi lệnh lần hai");
  assert.ok(fx.blocked, "lệnh lạ trên sàn phải khoá bot");
  const p = fx.snapshot().proposals[0];
  assert.equal(p.status, "failed");
  assert.equal(p.retryable, false);
  assert.ok(venue.orders.length + venue.fills.length <= 1);
}

/** Lỗi sàn mà không thử lại: quá hạn đề nghị thì mất quyền thử lại, bấm nút cũ không đặt lệnh. */
async function testRetryExpires(): Promise<void> {
  let first = true;
  const { fx } = await replay(fixture(DAY, Array(21).fill(BELOW)), CONFIRM - 1, async (f, id) => {
    if (!first) return;
    first = false;
    await f.decide(id, true);
  }, (v) => {
    v.limitOrder = async () => { throw new Error("Service unavailable"); };
  });
  const p = fx.snapshot().proposals[0];
  assert.equal(p.status, "failed");
  assert.equal(p.retryable, false, "quá hạn đề nghị thì hết thử lại");
  await fx.decide(p.id, true);
  assert.equal(fx.snapshot().proposals[0].status, "failed", "bấm nút cũ sau hạn không đặt lệnh");
}

/**
 * Vàng (06/10/26): instance thứ hai cùng thư mục dữ liệu phải có file state/journal RIÊNG và id
 * đề nghị mang tiền tố mã — nếu không, BTC và vàng ghi đè state của nhau, nút bấm vào nhầm mã.
 */
async function testSecondSymbolSeparateStateAndIds(): Promise<void> {
  const { fx, journal, dir } = await replay(fixture(DAY, TAIL), CONFIRM - 1, (f, id) => f.decide(id, true), undefined, PARAMS,
    { symbol: "xauusdt", stateName: "fxdream-xauusdt" });
  const p = fx.snapshot().proposals[0];
  assert.ok(p.id.startsWith("xau"), `id phải có tiền tố mã, được ${p.id}`);
  assert.ok(fx.owns(p.id));
  assert.equal(fx.owns(p.id.replace(/^xau/, "btc")), false, "id của mã khác không thuộc instance này");
  assert.ok(fs.existsSync(path.join(dir, "fxdream-xauusdt-state.json")));
  assert.equal(fs.existsSync(path.join(dir, "fxdream-state.json")), false, "không được đụng file state của BTC");
  assert.ok(journal.some((e) => e.event === "opened"), "journal riêng của vàng phải ghi lệnh");
}

/** Bot truyền `marketClosed: undefined` cho BTC (06/10/26: từng làm bot sập lúc khởi động). */
async function testUndefinedOptionsKeepDefaults(): Promise<void> {
  const { fx } = await replay(fixture(DAY, TAIL), CONFIRM - 1, (f, id) => f.decide(id, true), undefined, PARAMS,
    { symbol: "btcusdt", stateName: undefined, marketClosed: undefined });
  assert.ok(fx.snapshot().proposals[0]?.id.startsWith("btc"), "BTC không có giờ đóng cửa vẫn phải ra đề nghị");
}

/** Bấm ✏️ ở mã khác: chế độ sửa ở mã này tắt, tin chữ không còn bị nó bắt. */
async function testCancelEdit(): Promise<void> {
  let used: boolean | null = null;
  await replay(fixture(DAY, TAIL), CONFIRM - 1, async (f, id) => {
    if (used !== null) return;
    await f.startEdit(id);
    await f.cancelEdit();
    assert.equal(f.snapshot().editingId, null);
    used = await f.handleText("sl 100,5");
    await f.decide(id, false);
  });
  assert.equal(used, false);
}

/**
 * Vàng: nến lúc thị trường đóng cửa bị bỏ khỏi engine, và tín hiệu trong giờ đầu sau khi mở cửa
 * lại (05:00 sáng thứ Hai VN rơi vào khung tự vào ban đêm) phải HỎI chứ không tự vào.
 */
async function testReopenHourAsksAndClosedBarsDropped(): Promise<void> {
  const GAP = 49 * 3600_000; // như một cuối tuần vàng
  const base = fixture(NIGHT, TAIL);
  // Chèn 10 nến "cuối tuần" (sẽ bị bỏ) ngay trước nến xác nhận, rồi dời nến xác nhận về sau khoảng đóng cửa.
  const closedFrom = base[CONFIRM - 1].openTime + M15;
  const closedTo = closedFrom + GAP;
  const weekend: Candle[] = Array.from({ length: 10 }, (_, k) => ({
    openTime: closedFrom + k * M15, open: 120, high: 130, low: 110, close: 120, volume: 99999, quoteVolume: 99999, takerBuyVolume: 1,
  }));
  const after = base.slice(CONFIRM).map((c) => ({ ...c, openTime: c.openTime + GAP }));
  const candles = [...base.slice(0, CONFIRM), ...weekend, ...after];
  const confirmBar = candles[CONFIRM + weekend.length];
  assert.equal(isNightVn(confirmBar.openTime + M15), true, "fixture: nến xác nhận đóng giữa đêm");
  let asked = 0;
  const { fx, journal } = await replay(candles, CONFIRM - 1, async (f, id) => {
    asked++;
    await f.decide(id, true);
  }, undefined, PARAMS, { symbol: "xauusdt", stateName: "fxdream-xauusdt", marketClosed: (ms) => ms >= closedFrom && ms < closedTo });
  const p = fx.snapshot().proposals[0];
  assert.ok(p, "bỏ nến cuối tuần thì mẫu hình vẫn nối liền, phải ra tín hiệu ở nến đầu tiên sau mở cửa");
  assert.equal(p.createdAt, confirmBar.openTime + M15);
  assert.equal(p.auto, false, "giờ đầu sau mở cửa không được tự vào dù là ban đêm");
  assert.equal(asked, 1);
  const opened = journal.find((e) => e.event === "opened");
  assert.ok(opened && opened.riskUsd > 4.5, "bạn duyệt thì rủi ro đủ $5");
}

/** /bias khoá chiều (kể cả ban đêm); thuận /bias thì ban đêm VẪN tự vào như yêu cầu user. */
async function testBiasFiltersAndKeepsNightAuto(): Promise<void> {
  // 1) Đặt /bias long → tín hiệu SHORT ban đêm phải bị bỏ qua, không tự vào.
  const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-bias1-"));
  const venue1 = new FakeVenue();
  const candles = fixture(NIGHT, TAIL);
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue1.cur = candles[idx];
  const fx1 = new FxDreamLive({
    symbol: "btcusdt", venue: venue1, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir1, isTradingReady: () => true, params: PARAMS, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx1.start();
  await fx1.setBias("long");
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue1.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx1.tick();
  }
  assert.equal(fx1.snapshot().proposals[0]?.status, "skipped", "SHORT phải bị bỏ qua khi /bias long");
  assert.equal(venue1.fills.length, 0, "không được tự vào lệnh ngược /bias dù là ban đêm");

  // 2) Đặt /bias short → tín hiệu SHORT ban đêm VẪN TỰ VÀO với nửa rủi ro ($2.5).
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-bias2-"));
  const venue2 = new FakeVenue();
  idx = CONFIRM - 1;
  clock = candles[idx].openTime + M15 + 5000;
  venue2.cur = candles[idx];
  const fx2 = new FxDreamLive({
    symbol: "btcusdt", venue: venue2, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir2, isTradingReady: () => true, params: PARAMS, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx2.start();
  await fx2.setBias("short");
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue2.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx2.tick();
  }
  assert.equal(fx2.snapshot().proposals[0]?.auto, true, "ban đêm thuận /bias vẫn tự vào");
  assert.equal(fx2.snapshot().proposals[0]?.status, "approved");
  assert.ok(venue2.fills.length > 0, "ban đêm thuận /bias phải khớp lệnh thật");
}

/** RBkUWzoStvg: nến M15 đóng vượt ngược qua Key khi chưa dính Hard SL → bắn nút ✂️ Cắt sớm → cắt lỗ nhỏ hơn -1R. */
async function testEarlyCutOnCloseBeyondKey(): Promise<void> {
  const tail: Bar[] = [
    { open: 99.15, high: 99.35, low: 99.1, close: 99.2 },   // khớp SHORT 99.3 (Key = 100.0, SL ~100.36)
    { open: 99.2, high: 100.18, low: 99.15, close: 100.12 }, // đóng 100.12 > Key 100.0 (chưa chạm SL ~100.36)
    BELOW,
  ];
  const candles = fixture(DAY, tail);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-cut-"));
  const venue = new FakeVenue();
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "test", venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params: PARAMS, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx.start();
  let sawEarlyCut = false;
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx.tick();
    for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await fx.decide(p.id, true);
    const mgmt = fx.snapshot().position?.mgmtAsk;
    if (mgmt && mgmt.kind === "early-cut") {
      sawEarlyCut = true;
      await fx.decideMgmt(mgmt.id, "c");
    }
  }
  assert.equal(sawEarlyCut, true, "đóng nến ngược qua Key phải bắn cảnh báo cắt sớm");
  assert.equal(venue.pos, 0, "bấm ✂️ Cắt sớm phải đóng sạch vị thế");
  assert.equal(fx.snapshot().position, null);
  const journal = fs.readFileSync(path.join(dir, "fxdream-trades.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const closed = journal.find((e) => e.event === "closed");
  assert.equal(closed?.reason, "bạn cắt sớm chủ động");
  assert.ok(closed.grossR < 0 && closed.grossR > -0.95, `cắt sớm lỗ nhỏ hơn -1R, được ${closed.grossR}`);
}

/** #37: giá nhây 6 nến chưa đạt +0.5R rồi đóng âm → bắn cảnh báo nhây; bấm ✅ Giữ SL gốc thì huỷ cảnh báo và giữ lệnh. */
async function testAntiNhayAndKeep(): Promise<void> {
  const flat: Bar = { open: 99.3, high: 99.6, low: 99.0, close: 99.45 };
  const tail: Bar[] = [
    { open: 99.15, high: 99.35, low: 99.1, close: 99.2 }, // khớp SHORT 99.3
    flat, flat, flat, flat, flat, flat, // 6 nến nhây (maxFavorable ~0.28R < 0.5R, đóng 99.45 âm)
  ];
  const candles = fixture(DAY, tail);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-nhay-"));
  const venue = new FakeVenue();
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "test", venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params: PARAMS, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx.start();
  let sawNhay = false;
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx.tick();
    for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await fx.decide(p.id, true);
    const mgmt = fx.snapshot().position?.mgmtAsk;
    if (mgmt && mgmt.kind === "nhay") {
      sawNhay = true;
      await fx.decideMgmt(mgmt.id, "k");
    }
  }
  assert.equal(sawNhay, true, "sau 6 nến nhây phải bắn cảnh báo #37");
  assert.ok(fx.snapshot().position != null, "bấm Giữ SL gốc phải giữ nguyên vị thế");
  assert.equal(fx.snapshot().position!.mgmtAsk, null);
}

/** RBkUWzoStvg: 22:30 VN lệnh đang lãi chưa khoá SL dương → nhắc + bấm 🔒 SL dương dời SL về POS_SL. */
async function testSleep2230LockSlDuong(): Promise<void> {
  // DAY: nến 705 mở 16:15 → đóng 16:30 VN -> dịch +5h30 (5.5h) để nến 705 đóng 22:00 VN, 706 đóng 22:15 VN, 707 đóng 22:30 VN!
  const PRE_SLEEP_SHIFT = 5.5 * 3600_000;
  const tail: Bar[] = [
    { open: 99.15, high: 99.35, low: 99.1, close: 99.2 }, // nến 706 (đóng 22:15 VN): khớp SHORT 99.3
    { open: 99.2, high: 99.2, low: 98.4, close: 98.5 },   // nến 707 (đóng 22:30 VN): lãi tốt, có thể khoá SL dương 99.12
  ];
  const candles = fixture(PRE_SLEEP_SHIFT, tail);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-sleep-"));
  const venue = new FakeVenue();
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "test", venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params: PARAMS, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx.start();
  let sawSleep = false;
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx.tick();
    for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await fx.decide(p.id, true);
    const mgmt = fx.snapshot().position?.mgmtAsk;
    if (mgmt && mgmt.kind === "sleep") {
      sawSleep = true;
      assert.ok(mgmt.posSl != null, "đang lãi phải gợi ý mức SL dương");
      await fx.decideMgmt(mgmt.id, "b");
    }
  }
  assert.equal(sawSleep, true, "đúng 22:30 VN phải bắn nhắc trước khi ngủ");
  assert.equal(Math.round(fx.snapshot().position!.slNow * 100) / 100, POS_SL, "bấm 🔒 phải dời SL về SL dương");
}

/** /night strict: ban đêm ngược chuỗi Daily sẽ hỏi thay vì tự vào; /night all thì tự vào lại như cũ. */
async function testNightStrictFilter(): Promise<void> {
  const candles = fixture(NIGHT, TAIL);
  // 1) nightStrictDefault = true: fixture có Daily xanh (ngược SHORT) -> KHÔNG tự vào, hỏi ý.
  const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-ns1-"));
  const venue1 = new FakeVenue();
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue1.cur = candles[idx];
  const fx1 = new FxDreamLive({
    symbol: "btcusdt", venue: venue1, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir1, isTradingReady: () => true, params: PARAMS, now: () => clock,
    nightStrictDefault: true,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx1.start();
  idx = CONFIRM;
  venue1.step(candles[idx]);
  clock = candles[idx].openTime + M15 + 5000;
  await fx1.tick();
  assert.equal(fx1.snapshot().proposals[0]?.auto, false, "/night strict phải chuyển kèo ngược Daily sang hỏi ý");
  assert.equal(fx1.snapshot().proposals[0]?.status, "pending");
  assert.equal(venue1.fills.length, 0);

  // 2) Tắt strict (/night all) -> vẫn tự vào ban đêm như cũ.
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-ns2-"));
  const venue2 = new FakeVenue();
  idx = CONFIRM - 1;
  clock = candles[idx].openTime + M15 + 5000;
  venue2.cur = candles[idx];
  const fx2 = new FxDreamLive({
    symbol: "btcusdt", venue: venue2, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir2, isTradingReady: () => true, params: PARAMS, now: () => clock,
    nightStrictDefault: true,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx2.start();
  await fx2.setNightStrict(false);
  idx = CONFIRM;
  venue2.step(candles[idx]);
  clock = candles[idx].openTime + M15 + 5000;
  await fx2.tick();
  assert.equal(fx2.snapshot().proposals[0]?.auto, true, "/night all phải tự vào ban đêm");
  assert.equal(fx2.snapshot().proposals[0]?.status, "approved");
}

/** #37 (/slduong on): phá tạo LL1 đầu tiên + lãi >= 0.5R (chưa tới 2R chốt phần 1) → tự khoá SL Dương 99.12. */
async function testAutoSlDuongOnLl1(): Promise<void> {
  const tail: Bar[] = [
    { open: 99.15, high: 99.35, low: 99.1, close: 99.2 }, // khớp SHORT 99.3 (recent 8-bar low = 99.1)
    { open: 99.2, high: 99.2, low: 98.5, close: 98.6 },   // đóng 98.6 < 99.1 (LL1) & lãi ~0.66R >= 0.5R -> tự khoá SL Dương!
    { open: 98.6, high: 99.25, low: 98.55, close: 99.2 }, // quay lên chạm SL Dương 99.12 (không mất -1R!)
    BELOW,
  ];
  const candles = fixture(DAY, tail);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-ll1-"));
  const venue = new FakeVenue();
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "test", venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params: PARAMS, now: () => clock,
    autoSlDuongLl1Default: true,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx.start();
  let lockedAtBar = false;
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx.tick();
    for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await fx.decide(p.id, true);
    if (fx.snapshot().position?.slDuongLocked) {
      lockedAtBar = true;
      assert.equal(Math.round(fx.snapshot().position!.slNow * 100) / 100, POS_SL, "SL phải dời đúng về SL Dương 99.12");
    }
  }
  assert.equal(lockedAtBar, true, "phá LL1 + lãi >= 0.5R phải tự khoá SL Dương");
  assert.equal(venue.pos, 0, "nến quay lên phải chạm SL Dương và đóng");
  const journal = fs.readFileSync(path.join(dir, "fxdream-trades.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const closed = journal.find((e) => e.event === "closed");
  assert.ok(closed && closed.grossR > 0, `thoát ở SL Dương phải lãi dương, được ${closed?.grossR}`);
}

/** Shadow Outcome Tracker + /stats: ghi lại lệnh bị bỏ qua (❌) và lệnh cắt sớm (✂️), đo được R tiết kiệm. */
async function testShadowStatsTracker(): Promise<void> {
  // 1) Bỏ qua kèo SHORT 99.3, nến sau tăng vọt 100.5 chạm SL -> Shadow ghi nhận -1R (bỏ đúng!).
  const tailRej: Bar[] = [
    { open: 99.2, high: 100.6, low: 99.15, close: 100.5 },
    BELOW,
  ];
  const { fx: fxRej } = await replay(fixture(DAY, tailRej), CONFIRM - 1, (f, id) => f.decide(id, false));
  const shRej = fxRej.snapshot().shadows?.find((s) => s.kind === "rejected");
  assert.ok(shRej && shRej.done && shRej.shadowR === -1, "Shadow lệnh bỏ qua chạm SL phải ghi shadowR = -1");
  assert.ok(fxRej.statsText().includes("❌ Bạn bỏ qua (Shadow): 1L"), "statsText phải in thống kê lệnh bỏ qua");

  // 2) Cắt sớm ở 100.12 (-0.77R), nến sau tăng tiếp 100.6 chạm Hard SL (-1.0R) -> /stats báo TIẾT KIỆM +0.23R!
  const tailCut: Bar[] = [
    { open: 99.15, high: 99.35, low: 99.1, close: 99.2 },   // khớp SHORT 99.3
    { open: 99.2, high: 100.18, low: 99.15, close: 100.12 }, // đóng > Key 100 -> cắt sớm -0.77R
    { open: 100.12, high: 100.6, low: 100.0, close: 100.5 }, // nến sau chạm Hard SL 100.36 -> shadowR = -1R
  ];
  const candles = fixture(DAY, tailCut);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-shcut-"));
  const venue = new FakeVenue();
  let idx = CONFIRM - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "test", venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params: PARAMS, now: () => clock,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx.start();
  for (idx = CONFIRM; idx < candles.length; idx++) {
    venue.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx.tick();
    for (const p of fx.snapshot().proposals.filter((x) => x.status === "pending")) await fx.decide(p.id, true);
    const mgmt = fx.snapshot().position?.mgmtAsk;
    if (mgmt && mgmt.kind === "early-cut") await fx.decideMgmt(mgmt.id, "c");
  }
  const shCut = fx.snapshot().shadows?.find((s) => s.kind === "early-cut");
  assert.ok(shCut && shCut.done && shCut.shadowR === -1 && (shCut.actualR ?? -2) > -0.9, "Shadow cắt sớm phải lưu cả actualR lẫn shadowR = -1");
  assert.ok(fx.statsText().includes("TIẾT KIỆM +"), `statsText phải báo số R tiết kiệm được, nhận:\n${fx.statsText()}`);
}

/** Kiểm tra lịch FOMC/CPI/NFP (EST/EDT + override event-calendar.json) & bộ phát hiện zero-lookahead. */
function testEventKeyCalendarAndDetector(): void {
  // Kiểm tra chính xác giờ mùa đông (EST = UTC-5) và giờ mùa hè (EDT = UTC-4).
  assert.equal(etDateToUtcMs("2027-01-27", 14, 0), Date.UTC(2027, 0, 27, 19, 0), "FOMC mùa đông 14:00 EST = 19:00 UTC");
  assert.equal(etDateToUtcMs("2027-06-09", 14, 0), Date.UTC(2027, 5, 9, 18, 0), "FOMC mùa hè 14:00 EDT = 18:00 UTC");
  assert.equal(etDateToUtcMs("2027-05-12", 8, 30), Date.UTC(2027, 4, 12, 12, 30), "CPI mùa hè 08:30 EDT = 12:30 UTC");
  assert.equal(etDateToUtcMs("2027-01-13", 8, 30), Date.UTC(2027, 0, 13, 13, 30), "CPI mùa đông 08:30 EST = 13:30 UTC");

  const upcoming2027 = nextMegaEvents(Date.UTC(2027, 0, 1), 3);
  assert.equal(upcoming2027.length, 3);
  assert.equal(upcoming2027[0].type, "NFP", "01/01/2027 -> tin MEGA đầu tiên là NFP 08/01/2027");
  assert.equal(upcoming2027[1].type, "CPI", "tin thứ 2 là CPI 13/01/2027");
  assert.equal(upcoming2027[2].type, "FOMC", "tin thứ 3 là FOMC 27/01/2027");

  // Đối chiếu lịch BLS: những ngày CPI/NFP từng ghi sai.
  const daysOf = (type: string) => new Set(buildMegaEventCalendar().filter((e) => e.type === type).map((e) => new Date(e.time).toISOString().slice(0, 10)));
  const cpiDays = daysOf("CPI");
  for (const [right, wrong] of [["2020-02-13", "2020-02-12"], ["2025-05-13", "2025-05-15"], ["2025-06-11", "2025-06-18"], ["2025-08-12", "2025-08-13"], ["2025-09-11", "2025-09-10"]])
    assert.ok(cpiDays.has(right) && !cpiDays.has(wrong), `CPI phải là ${right}, không phải ${wrong}`);
  const nfpDays = daysOf("NFP");
  for (const [right, wrong] of [["2024-03-08", "2024-03-01"], ["2025-11-20", "2025-11-07"], ["2026-02-11", "2026-02-06"], ["2027-10-08", "2027-10-01"]])
    assert.ok(nfpDays.has(right) && !nfpDays.has(wrong), `NFP phải là ${right}, không phải ${wrong}`);
  assert.ok(![...nfpDays].some((d) => d.startsWith("2025-10")), "10/2025 không có NFP (chính phủ Mỹ đóng cửa)");

  // Kiểm tra override từ event-calendar.json trong dataDir.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-evcal-"));
  const customTime = Date.UTC(2031, 5, 15, 18, 0);
  fs.writeFileSync(path.join(dir, "event-calendar.json"), JSON.stringify([{ time: customTime, type: "FOMC" }]));
  const cal = buildMegaEventCalendar(dir);
  assert.ok(cal.some((e) => e.time === customTime && e.type === "FOMC"), "phải nạp được sự kiện từ event-calendar.json");

  // Kiểm tra chết Key khi nến đóng xuyên quá gốc vùng > 0.25 ATR.
  const base = Date.UTC(2026, 0, 5, 0, 0);
  const bars: Candle[] = [];
  for (let i = 0; i < 45; i++) {
    bars.push({ openTime: base + i * M15, open: 100, high: 100.2, low: 99.8, close: 100, volume: 100 });
  }
  const evIdx = 45;
  bars.push({ openTime: base + evIdx * M15, open: 100.0, high: 101.2, low: 99.95, close: 101.1, volume: 500 }); // FOMC mạnh
  bars.push({ openTime: base + 46 * M15, open: 101.1, high: 101.3, low: 100.9, close: 101.2, volume: 120 });
  bars.push({ openTime: base + 47 * M15, open: 101.2, high: 101.3, low: 99.5, close: 99.6, volume: 200 }); // đóng thủng gốc 99.95 - 0.25*ATR -> Key chết
  const ev = [{ time: bars[evIdx].openTime, type: "FOMC" as const }];
  const alive = detectEventKeyAtLatest(bars.slice(0, 47), ev);
  assert.equal(alive.activeKeys.length, 1, "Event Key phải đang sống trước khi bị đóng xuyên");
  const dead = detectEventKeyAtLatest(bars, ev);
  assert.equal(dead.activeKeys.length, 0, "đóng xuyên gốc > 0.25 ATR phải xoá Event Key");
  assert.equal(dead.signal, null);
}

/** Dựng chuỗi M15 sạch có 1 nến tin FOMC tăng mạnh -> rời vùng -> hồi vào nửa gốc & bật xanh. */
function eventKeyFixture(base: number): { candles: Candle[]; eventBarIdx: number; triggerIdx: number } {
  const mk = (i: number, o: number, h: number, l: number, c: number, v = 100): Candle => ({
    openTime: base + i * M15, open: o, high: h, low: l, close: c, volume: v, quoteVolume: v, takerBuyVolume: v / 2,
  });
  const candles: Candle[] = [];
  // 45 nến nền bình ổn (ATR ~ 0.40, median vol = 100)
  for (let i = 0; i < 45; i++) {
    candles.push(mk(i, 100.0, 100.2, 99.8, 100.0, 100));
  }
  const eventBarIdx = 45;
  // Nến tin FOMC: range = 1.15 (>= 1.1*ATR), body = 1.0 (>= 35% range), vol = 500 (>= 1.8*100)
  // origin-half LONG: zoneLow = 99.95, zoneHigh = (100.0 + 101.0) / 2 = 100.50
  candles.push(mk(45, 100.0, 101.1, 99.95, 101.0, 500));
  candles.push(mk(46, 101.0, 101.25, 100.9, 101.15, 110));
  // Rời vùng >= 0.8 ATR (zoneHigh 100.50 + 0.8*0.44 ≈ 100.85; close 101.40 -> departed = true)
  candles.push(mk(47, 101.15, 101.5, 101.1, 101.4, 110));
  // Giữ phía trên đủ cooldown >= 4 nến từ eventBarIdx (49 - 45 = 4)
  candles.push(mk(48, 101.4, 101.45, 101.0, 101.1, 100));
  const triggerIdx = 49;
  // Hồi chạm nửa gốc [99.95, 100.50] (low = 100.20) và đóng nến xanh bật ra > 100.50 (close = 100.80)
  // stop ≈ 99.95 - 0.2*0.45 ≈ 99.86 -> risk ≈ 0.94 (0.93% ∈ [0.2%, 3.0%]), TP 3R ≈ 103.62
  candles.push(mk(49, 100.4, 100.85, 100.2, 100.8, 130));
  // Nến 50: phá đỉnh 8 nến trước (101.5) với lãi ~+0.85R -> kiểm tra EventKey KHÔNG tự dời SL Dương LL1/HH1!
  candles.push(mk(50, 100.8, 101.7, 100.75, 101.6, 110));
  // Nến 51: nhúng về sát entry (100.6 < SL Dương 100.98) — nếu bị dời SL sớm đã bị đá văng, nhưng Fixed 3R vẫn sống!
  candles.push(mk(51, 101.6, 101.65, 100.6, 101.2, 100));
  // Nến 52: vọt thẳng chạm TP 3R (~103.62+) -> chốt trọn +3R!
  candles.push(mk(52, 101.2, 104.2, 101.15, 104.0, 140));
  candles.push(mk(53, 104.0, 104.1, 103.9, 104.0, 100));
  return { candles, eventBarIdx, triggerIdx };
}

/** Luồng sống nhánh 5 🔥 Event Key: nhận diện -> /events -> vẽ PNG -> duyệt -> KHÔNG tự dời SL LL1 / KHÔNG chốt non -> ăn trọn Fixed 3R. */
async function testEventKeyLiveFixed3RAndNoEarlyLl1(): Promise<void> {
  // Base 00:00 UTC (07:00 VN): trigger bar 49 đóng lúc ~19:30 VN (ban ngày -> hỏi ý).
  const { candles, eventBarIdx, triggerIdx } = eventKeyFixture(Date.UTC(2026, 2, 10, 0, 0));
  const extraEvents = [{ time: candles[eventBarIdx].openTime, type: "FOMC" as const }];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-evlive-"));
  const venue = new FakeVenue();
  const noStdParams = {
    ...PARAMS,
    enableLowerHighBranch: false,
  };
  let idx = triggerIdx - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "btcusdt",
    venue,
    telegram: { enabled: false, botToken: "", chatId: "" },
    riskUsd: 5,
    maxLeverage: 20,
    dataDir: dir,
    isTradingReady: () => true,
    params: noStdParams,
    now: () => clock,
    autoSlDuongLl1Default: true,
    enableEventKeyBranch: true,
    extraEvents,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });

  await fx.start();
  // Sau start() (trước nến retest), /events và /status phải báo ngay Event Key FOMC đang canh!
  assert.ok(fx.eventsText().includes("FOMC") && fx.eventsText().includes("đã rời vùng"), `eventsText phải hiện Event Key đang canh:\n${fx.eventsText()}`);
  assert.ok(fx.statusText().includes("🔥 Event Key đang canh: FOMC LONG"), `statusText phải tóm tắt Event Key:\n${fx.statusText()}`);

  let sawTriggerProposal = false;
  for (idx = triggerIdx; idx < candles.length; idx++) {
    venue.step(candles[idx]);
    clock = candles[idx].openTime + M15 + 5000;
    await fx.tick();
    const pending = fx.snapshot().proposals.filter((x) => x.status === "pending");
    if (idx === triggerIdx) {
      assert.equal(pending.length, 1, "nến retest vùng gốc FOMC phải bắn đúng 1 đề nghị");
      const p = pending[0];
      sawTriggerProposal = true;
      assert.equal(p.branch, "event-key");
      assert.equal(p.kind, "market");
      assert.equal(p.dir, "long");
      assert.equal(p.partial, null, "Event Key phải giữ Fixed 3R (partial = null)");
      assert.equal(p.eventMeta?.type, "FOMC");
      assert.equal(p.eventMeta?.touchNumber, 1);
      const risk = p.entry - p.stop;
      assert.ok(Math.abs((p.target - p.entry) / risk - 3) < 1e-6, "TP Event Key phải đúng 3.0R");
      // Kiểm tra duyệt lệnh
      await fx.decide(p.id, true);
      assert.ok(fx.snapshot().position, "duyệt Event Key phải mở vị thế ngay");
      assert.equal(fx.snapshot().position!.partialQty, 0, "không được đặt lệnh chốt non cho Event Key");
    }
    if (idx === triggerIdx + 1) {
      // Nến 50 phá đỉnh 8 nến (+0.85R): với autoSlDuongLl1Default = true, EventKey VẪN không tự dời SL Dương!
      const pos = fx.snapshot().position;
      assert.ok(pos, "vị thế phải vẫn đang mở sau nến 50");
      assert.equal(pos.slDuongLocked, false, "nhánh event-key không được tự khoá SL Dương ở HH1/LL1");
      assert.equal(pos.slNow, pos.stop, "SL phải giữ nguyên ở mức gốc");
    }
    if (idx === triggerIdx + 2) {
      // Nến 51 nhúng về 100.6 (dưới entry 100.8 nhưng trên hard SL ~99.86) -> vị thế vẫn sống!
      assert.ok(fx.snapshot().position, "Fixed 3R không bị đá sớm khi giá nhúng nhẹ về entry");
    }
  }
  assert.equal(sawTriggerProposal, true);
  assert.equal(venue.pos, 0, "nến 52 chạm TP 3R phải đóng vị thế");
  const journal = fs.readFileSync(path.join(dir, "fxdream-trades.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
  const closed = journal.find((e) => e.event === "closed");
  assert.ok(closed && closed.grossR > 2.8, `Event Key ăn trọn Fixed 3R phải đạt ~+3R, nhận ${closed?.grossR}`);
}

/** Ban đêm 00:00–06:00 VN + /night strict: Event Key vẫn tự vào (kể cả ngược Daily), nhưng vẫn tôn trọng /bias. */
async function testEventKeyNightAutoAndBiasRespect(): Promise<void> {
  // Base 09:00 UTC (16:00 VN): nến 49 (49*15p = 12h15p sau) đóng lúc ~04:30 VN (giờ đêm 00:00–06:00!).
  const { candles, eventBarIdx, triggerIdx } = eventKeyFixture(Date.UTC(2026, 2, 10, 9, 0));
  assert.equal(isNightVn(candles[triggerIdx].openTime + M15), true, "fixture phải đóng đúng giờ đêm VN");
  const extraEvents = [{ time: candles[eventBarIdx].openTime, type: "FOMC" as const }];
  const noStdParams = { ...PARAMS, enableLowerHighBranch: false };

  // 1) /night strict + /bias both -> ban đêm TỰ VÀO Event Key với nửa rủi ro ($2.5).
  const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-evnight1-"));
  const venue1 = new FakeVenue();
  let idx = triggerIdx - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue1.cur = candles[idx];
  const fx1 = new FxDreamLive({
    symbol: "btcusdt", venue: venue1, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir1, isTradingReady: () => true, params: noStdParams, now: () => clock,
    nightStrictDefault: true, enableEventKeyBranch: true, extraEvents,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx1.start();
  idx = triggerIdx;
  venue1.step(candles[idx]);
  clock = candles[idx].openTime + M15 + 5000;
  await fx1.tick();
  const p1 = fx1.snapshot().proposals[0];
  assert.ok(p1 && p1.branch === "event-key" && p1.auto === true && p1.status === "approved", "Event Key ban đêm phải tự vào dù bật /night strict");
  assert.ok(fx1.snapshot().position && fx1.snapshot().position!.riskUsd <= 2.6, "tự vào ban đêm phải dùng nửa rủi ro ($2.5)");

  // 2) /bias short -> chặn kèo LONG Event Key (kể cả ban đêm) & ghi Shadow bias-skip.
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-evnight2-"));
  const venue2 = new FakeVenue();
  idx = triggerIdx - 1;
  clock = candles[idx].openTime + M15 + 5000;
  venue2.cur = candles[idx];
  const fx2 = new FxDreamLive({
    symbol: "btcusdt", venue: venue2, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir2, isTradingReady: () => true, params: noStdParams, now: () => clock,
    nightStrictDefault: true, enableEventKeyBranch: true, extraEvents,
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx2.start();
  await fx2.setBias("short");
  idx = triggerIdx;
  venue2.step(candles[idx]);
  clock = candles[idx].openTime + M15 + 5000;
  await fx2.tick();
  const p2 = fx2.snapshot().proposals[0];
  assert.ok(p2 && p2.branch === "event-key" && p2.status === "skipped", "/bias short phải chặn Event Key LONG");
  assert.equal(venue2.pos, 0);
  assert.ok(fx2.snapshot().shadows?.some((s) => s.kind === "bias-skip"), "phải ghi Shadow bias-skip");
}

/** Khi bot kia đang giữ lệnh trên cùng mã: vẫn gửi đề nghị lên duyệt tay (không tự vào kể cả ban đêm), đóng lệnh cũ xong bấm ✅ là vào được ngay. */
async function testBusyStillSendsManualApproval(): Promise<void> {
  const { candles, eventBarIdx, triggerIdx } = eventKeyFixture(Date.UTC(2026, 2, 10, 9, 0)); // 04:30 VN (ban đêm)
  assert.equal(isNightVn(candles[triggerIdx].openTime + M15), true);
  const extraEvents = [{ time: candles[eventBarIdx].openTime, type: "FOMC" as const }];
  const noStdParams = { ...PARAMS, enableLowerHighBranch: false };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fxdream-busy-ask-"));
  const venue = new FakeVenue();
  let peerOpen = true;
  let idx = triggerIdx - 1;
  let clock = candles[idx].openTime + M15 + 5000;
  venue.cur = candles[idx];
  const fx = new FxDreamLive({
    symbol: "btcusdt", venue, telegram: { enabled: false, botToken: "", chatId: "" }, riskUsd: 5, maxLeverage: 20,
    dataDir: dir, isTradingReady: () => true, params: noStdParams, now: () => clock,
    enableEventKeyBranch: true, extraEvents,
    peerHolding: () => (peerOpen ? "bot Trend C7 đang giữ vị thế" : null),
    fetchClosed: async (n) => candles.slice(Math.max(0, idx + 1 - n), idx + 1),
  });
  await fx.start();
  idx = triggerIdx;
  venue.step(candles[idx]);
  clock = candles[idx].openTime + M15 + 5000;
  await fx.tick();

  const p = fx.snapshot().proposals[0];
  assert.ok(p, "đang có lệnh ở bot kia vẫn phải gửi đề nghị mới");
  assert.equal(p.status, "pending", "phải ở trạng thái pending có nút duyệt tay");
  assert.equal(p.auto, false, "đang có lệnh ở bot kia không được tự vào ban đêm");

  // Bấm ✅ khi lệnh cũ vẫn chưa đóng -> giữ pending, không vào đè!
  await fx.decide(p.id, true);
  assert.equal(fx.snapshot().proposals[0].status, "pending", "chưa đóng lệnh cũ thì giữ nguyên đề nghị pending");
  assert.equal(venue.pos, 0);

  // Đóng lệnh cũ xong bấm ✅ lại -> vào lệnh mới ngay!
  peerOpen = false;
  await fx.decide(p.id, true);
  assert.equal(fx.snapshot().proposals[0].status, "approved", "đóng lệnh cũ xong bấm ✅ phải vào lệnh thành công");
  assert.ok(fx.snapshot().position, "phải mở vị thế mới sau khi lệnh cũ đã đóng");
}

function testImageRenders(): void {
  const candles = fixture(DAY, TAIL).slice(-96);
  const svg = buildProposalSvg({
    candles, dir: "short", title: "SHORT TEST · Đỉnh thấp dần sau key", subtitle: "thử",
    keyPrice: 100, otherKeys: [], box: { low: 99.3, high: 99.7, startTime: candles[90].openTime, endTime: candles[90].openTime },
    entry: 99.3, stop: 100.36, target: 94, partial: 98.24, marks: [], signalTime: candles[91].openTime, footer: ["a", "b"],
  });
  assert.ok(svg.startsWith("<svg") && svg.includes("Đỉnh thấp dần"));
  assert.ok(svg.includes("VOL (vàng = ≥2× trung vị)"), "ảnh phải có panel cột Volume");
  assert.ok(svg.includes("Chốt 50%"), "ảnh phải hiện nhãn chốt một phần đúng cấu hình");
  const png = renderPng(svg);
  assert.ok(png && png.length > 1000 && png.subarray(1, 4).toString() === "PNG", "resvg phải ra PNG");

  // Kiểm tra vẽ ảnh Event Key có khung vùng gốc dài từ mép trái (không bị cắt nhãn).
  const evSvg = buildProposalSvg({
    candles, dir: "long", title: "LONG BTCUSDT · 🔥 Event Key FOMC", subtitle: "vào MARKET (Phát 1/2)",
    keyPrice: 99.2, otherKeys: [],
    box: { low: 99.1, high: 99.5, startTime: candles[0].openTime, endTime: candles[91].openTime, label: "🔥 FOMC gốc" },
    entry: 99.6, stop: 99.0, target: 101.4, partial: null, marks: [], signalTime: candles[91].openTime, footer: ["a", "b"],
  });
  assert.ok(evSvg.includes("🔥 FOMC gốc") && evSvg.includes('text-anchor="start"'), "nhãn box sát mép trái phải vẽ vào trong không bị cắt");
  const evPng = renderPng(evSvg);
  assert.ok(evPng && evPng.length > 1000 && evPng.subarray(1, 4).toString() === "PNG");
}

(async () => {
  await testApproveFillPartialBreakeven();
  await testLiveSwingTrailingStop();
  await testTrailAutoMovesAfter15Min();
  await testTrailRejectKeepsStop();
  await testTrailEdit();
  await testTrailNightMovesWithoutAsking();
  await testRejectPlacesNothing();
  await testNightAutoEnters();
  await testNightThinTargetAsks();
  await testLimitExpiresWhenDiskFull();
  await testForeignPositionBlocks();
  await testUnansweredProposalExpires();
  testParsePrice();
  await testEditThenApprove();
  testPickLeverage();
  await testMarketDriftEntersUntilStop();
  await testEditKeepsRisk();
  await testTextIgnoredWhenNotEditing();
  await testRetryAfterVenueError();
  await testRetryDoesNotDoubleOrder();
  await testRetryExpires();
  await testSecondSymbolSeparateStateAndIds();
  await testCancelEdit();
  await testUndefinedOptionsKeepDefaults();
  await testReopenHourAsksAndClosedBarsDropped();
  await testBiasFiltersAndKeepsNightAuto();
  await testEarlyCutOnCloseBeyondKey();
  await testAntiNhayAndKeep();
  await testSleep2230LockSlDuong();
  await testNightStrictFilter();
  await testAutoSlDuongOnLl1();
  await testShadowStatsTracker();
  testEventKeyCalendarAndDetector();
  await testEventKeyLiveFixed3RAndNoEarlyLl1();
  await testEventKeyNightAutoAndBiasRespect();
  await testBusyStillSendsManualApproval();
  testImageRenders();
  console.log("FX Dream live tests: OK");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
