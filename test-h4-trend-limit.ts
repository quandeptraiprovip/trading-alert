/**
 * test-h4-trend-limit.ts — Sửa ENTRY ở bot Trend: lệnh thành LIMIT, volume + đòn bẩy tính lại theo entry mới.
 *
 * Sàn giả, KHÔNG import load-env, KHÔNG gọi mạng. Chạy: npm run test:h4-limit
 */

import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import type { Candle } from "./types";
import { FakeVenue } from "./fxdream-fake-venue";
import { FxDreamLive, pickLeverage } from "./fxdream-live";
import { H1_BAR_MS, M15_BAR_MS } from "./h4-trend";
import { H4TrendLive, H4TrendLiveOptions } from "./h4-trend-live";

const SILENT_TG = { botToken: "", chatId: "", enabled: false };
const RISK = 10;
const HOUR = 60 * 60_000;

/** Telegram tắt thì tin nhắn in ra console → gom lại để kiểm nội dung bạn sẽ thấy. */
const said: string[] = [];
const realLog = console.log;
console.log = (...a: unknown[]) => { said.push(a.map(String).join(" ")); };
const lastSaid = (re: RegExp): string => [...said].reverse().find((t) => re.test(t)) ?? "";

function bar(openTime: number, o: number, h: number, l: number, c: number): Candle {
  return { openTime, open: o, high: h, low: l, close: c, volume: 100, quoteVolume: 100 * c, takerBuyVolume: 50 };
}

/** Sóng H1 bật lên (hoặc xuống) ở nến cuối, rồi M15 phá kênh 6 giờ cùng chiều → C7 phát tín hiệu ở nến M15 cuối. */
function fixture(dir: "long" | "short") {
  const s = dir === "long" ? 1 : -1;
  const t0 = Date.UTC(2025, 11, 31, 18); // tín hiệu rơi vào 13:45 giờ VN, còn cách giờ tự vào ban đêm
  const h1: Candle[] = [];
  for (let i = 0; i < 340; i++) {
    const c = 100 + (i % 2 === 0 ? 0.5 : -0.5);
    h1.push(bar(t0 + i * H1_BAR_MS, 100, 101, 99, c));
  }
  h1.push(bar(t0 + 340 * H1_BAR_MS, 100, s > 0 ? 107 : 100, s > 0 ? 100 : 93, 100 + 6 * s));
  const m0 = t0 + 341 * H1_BAR_MS;
  const base = 100 + 6 * s;
  const m15: Candle[] = [];
  for (let i = 0; i < 30; i++) m15.push(bar(m0 + i * M15_BAR_MS, base, base + 0.25, base - 0.25, base + (i % 2 ? 0.1 : -0.1)));
  m15.push(bar(m0 + 30 * M15_BAR_MS, base, s > 0 ? base + 2 : base, s > 0 ? base : base - 2, base + 1.5 * s));
  return { h1, m15 };
}

function dirTmp(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "trend-limit-"));
}

/** Bot C7 đã phát tín hiệu và đang chờ duyệt. `clock.now` và hai mảng nến chỉnh được để cho thời gian trôi. */
async function pendingBot(dir: "long" | "short" = "long", over: Partial<H4TrendLiveOptions> = {}, venue = new FakeVenue()) {
  const { h1, m15 } = fixture(dir);
  const clock = { now: m15[29].openTime + M15_BAR_MS };
  venue.cur = m15[30];
  const dataDir = dirTmp();
  const opts: H4TrendLiveOptions = {
    symbol: "btcusdt", preset: "c7", venue, telegram: SILENT_TG, riskUsd: RISK, maxLeverage: 20, dataDir,
    isTradingReady: () => true, fetchCandles: async () => m15, fetchHtfCandles: async () => h1, now: () => clock.now, ...over,
  };
  const live = new H4TrendLive(opts);
  await live.start();
  clock.now = m15[30].openTime + M15_BAR_MS;
  await live.tick();
  const p = live.getState().proposal!;
  assert(p?.status === "pending" && p.dir === dir, `fixture ${dir} phải phát tín hiệu`);
  return { live, venue, clock, h1, m15, opts, dataDir, p };
}

/** Thêm một nến M15 kế tiếp, cho sàn chạy qua nến đó và đẩy đồng hồ tới lúc nến đóng. */
function next(b: { m15: Candle[]; venue: FakeVenue; clock: { now: number } }, o: number, h: number, l: number, c: number): void {
  const k = bar(b.m15[b.m15.length - 1].openTime + M15_BAR_MS, o, h, l, c);
  b.m15.push(k);
  b.venue.step(k);
  b.clock.now = k.openTime + M15_BAR_MS;
}

async function edit(live: H4TrendLive, text: string): Promise<void> {
  await live.startEdit(live.getState().proposal!.id);
  assert.strictEqual(await live.handleText(text), true, `bot phải nhận "${text}"`);
}

function journal(dataDir: string): any[] {
  return fs.readFileSync(path.join(dataDir, "trend-c7-btcusdt-journal.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
}

async function testEditRecalculates() {
  const b = await pendingBot();
  const { live, p } = b;
  const before = { stop: p.stop, qty: b.venue.roundQty("", RISK / (p.entry - b.venue.roundPrice("", p.stop))), lev: pickLeverage((p.entry - p.stop) / p.entry, 20) };
  await edit(live, "entry 105");
  assert.strictEqual(p.entry, 105);
  assert.strictEqual(p.editedEntry, true);
  assert.strictEqual(p.stop, before.stop, "chỉ sửa entry thì SL giữ nguyên giá");
  assert.strictEqual(p.expiresAt, p.createdAt + 4 * HOUR, "LIMIT sống 4 giờ kể từ tín hiệu");

  const stop = b.venue.roundPrice("", p.stop);
  const qty = b.venue.roundQty("", RISK / (105 - stop));
  const lev = pickLeverage((105 - stop) / 105, 20);
  assert(qty > before.qty && lev > before.lev, `entry gần SL hơn → volume và đòn bẩy phải tăng (${before.qty}@${before.lev}x → ${qty}@${lev}x)`);
  const cap = lastSaid(/LIMIT 105\.00/);
  assert(cap.includes(`~${qty} BTC · ${lev}x`), `ảnh mới phải ghi volume + đòn bẩy mới:\n${cap}`);
  assert(cap.length < 1024, `chú thích ảnh quá dài (${cap.length})`);
  assert(!/đã qua mức LIMIT/.test(cap), "giá đang trên mức LIMIT thì không cảnh báo khớp ngay");

  const reply = await live.decide(p.id, true);
  assert(reply.startsWith("Đã đặt LIMIT"), reply);
  assert.strictEqual(b.venue.pos, 0, "chưa về tới giá thì chưa có vị thế");
  assert.strictEqual(b.venue.leverage, lev, "sàn phải nhận đúng đòn bẩy tính lại");
  assert.deepStrictEqual([b.venue.orders[0].side, b.venue.orders[0].qty, b.venue.orders[0].price], ["BUY", qty, 105]);
  assert(/LIMIT đang chờ khớp: LONG/.test(live.statusText()), live.statusText());

  // Đang chờ LIMIT thì tín hiệu mới không được đè lên.
  next(b, 107.5, 109.2, 107.4, 109);
  await live.tick();
  assert.strictEqual(live.getState().proposal!.id, p.id);
  assert.strictEqual(b.venue.orders.length, 1);

  // Giá về 105 → khớp → SL đặt ngay trong lượt kiểm tra đó.
  const closedBefore = live.getState().lastClosedBarTime;
  next(b, 107, 107, 104.6, 105.2);
  assert(b.venue.pos > 0, "LIMIT phải khớp ở nến này");
  let asked = 0;
  const realGet = b.venue.getPosition.bind(b.venue);
  b.venue.getPosition = async () => { asked++; return realGet(); };
  await live.tick();
  assert.strictEqual(asked, 0, "lượt vừa khớp không được đối chiếu số vị thế (sàn cập nhật chậm → tưởng đã đóng, gỡ mất SL)");
  const pos = live.getState().position!;
  assert.deepStrictEqual([pos.entry, pos.qty, pos.initialStop], [105, qty, stop]);
  assert(Math.abs(pos.riskUsd! - RISK) < 0.1, `rủi ro thật phải ~$${RISK}, nhận ${pos.riskUsd}`);
  assert.strictEqual(pos.lastEvaluatedBarTime, closedBefore, "chỉ chấm nến từ lúc khớp, không tính ngược lúc còn chờ");
  assert.strictEqual(live.getState().working, null);
  assert.deepStrictEqual(b.venue.algos.map((a) => [a.orderType, a.side, Number(a.triggerPrice)]), [["STOP_MARKET", "SELL", stop]]);
  assert(/LIMIT ĐÃ KHỚP/.test(lastSaid(/LIMIT ĐÃ KHỚP/)));

  // Sau đó quản lý như lệnh thường: sóng H1 còn thì giữ, chạm SL thì đóng.
  await live.tick();
  assert(live.getState().position && b.venue.algos.length === 1 && !live.getState().foreignLocked);
  next(b, 105, 105, 90, 91);
  await live.tick();
  assert.strictEqual(live.getState().position, null);
  assert.deepStrictEqual(journal(b.dataDir).map((e) => e.event), ["proposed", "limit-placed", "opened", "closed"]);
}

async function testShortWithStopAndTarget() {
  const b = await pendingBot("short");
  const { live, p } = b;
  await edit(live, "entry 94.5 sl 96 tp 88");
  assert.deepStrictEqual([p.entry, p.stop, p.target], [94.5, 96, 88]);
  await live.decide(p.id, true);
  const o = b.venue.orders[0];
  assert.deepStrictEqual([o.side, o.price, o.qty], ["SELL", 94.5, b.venue.roundQty("", RISK / 1.5)]);
  assert.strictEqual(b.venue.leverage, pickLeverage(1.5 / 94.5, 20));
  next(b, 93, 94.8, 92.9, 94);
  await live.tick();
  assert.strictEqual(live.getState().position!.entry, 94.5);
  assert.deepStrictEqual(b.venue.algos.map((a) => [a.orderType, a.side, Number(a.triggerPrice)]), [["STOP_MARKET", "BUY", 96], ["TAKE_PROFIT_MARKET", "BUY", 88]]);
}

async function testBadPrices() {
  const b = await pendingBot();
  const { live, p } = b;
  const orig = JSON.stringify([p.entry, p.stop, p.target, p.expiresAt]);
  for (const text of ["entry 1070 sl 1060", "entry 90", "entry 105 sl 106", "entry 105 tp 104", "entry 105 sl 104.95"]) {
    await edit(live, text);
    assert.strictEqual(JSON.stringify([p.entry, p.stop, p.target, p.expiresAt]), orig, `"${text}" phải bị từ chối`);
    assert(!p.editedEntry);
  }
  // Đòn bẩy luôn để thanh lý xa hơn SL, với mọi entry hợp lệ.
  for (const e of [103.2, 104, 106, 107.4]) {
    await edit(live, `entry ${e}`);
    const frac = (p.entry - p.stop) / p.entry;
    const lev = Number(/ · (\d+)x \(ký quỹ/.exec(lastSaid(new RegExp(`LIMIT ${e.toFixed(2)}`)))![1]);
    assert(lev <= 20 && 1 / lev - 0.01 >= 1.5 * frac - 1e-9, `entry ${e}: ${lev}x thanh lý quá gần SL`);
  }
}

async function testCrossedFillsAtOnce() {
  const b = await pendingBot();
  const { live, venue, p } = b;
  await edit(live, "entry 108");
  assert(/đã qua mức LIMIT/.test(lastSaid(/LIMIT 108\.00/)), "LONG đặt trên giá hiện tại phải cảnh báo khớp ngay");
  const place = venue.limitOrder.bind(venue);
  venue.limitOrder = async (...a: Parameters<typeof place>) => { const r = await place(...a); venue.step(venue.cur); return r; };
  const reply = await live.decide(p.id, true);
  assert(/LIMIT ĐÃ KHỚP/.test(reply), reply);
  assert(live.getState().position && venue.algos.length === 1, "khớp ngay thì SL phải có ngay trong lượt bấm nút");
}

async function testStopFailureClosesAtOnce() {
  const b = await pendingBot();
  await edit(b.live, "entry 105");
  await b.live.decide(b.p.id, true);
  b.venue.stopMarketClose = async () => { throw new Error("ALGO_REJECTED"); };
  next(b, 107, 107, 104.6, 105.2);
  await b.live.tick();
  const st = b.live.getState();
  assert.strictEqual(b.venue.pos, 0, "đặt SL lỗi → phải đóng khẩn cấp");
  assert.deepStrictEqual([st.position, st.working, st.proposal!.status], [null, null, "failed"]);
}

async function testPartialFill() {
  const b = await pendingBot();
  await edit(b.live, "entry 105");
  await b.live.decide(b.p.id, true);
  const o = b.venue.orders[0];
  Object.assign(o, { status: "PARTIALLY_FILLED", executedQty: 1.5, avgPrice: 105 });
  b.venue.pos = 1.5;
  b.venue.entry = 105;
  await b.live.tick();
  assert.strictEqual(b.venue.orders.length, 0, "phần chưa khớp phải được huỷ");
  assert.strictEqual(b.live.getState().position!.qty, 1.5);
  assert.strictEqual(b.venue.algos.length, 1, "phần đã khớp phải có SL ngay");
  assert(/MỘT PHẦN \(1\.5\//.test(lastSaid(/MỘT PHẦN/)));
}

async function testExpiryThenNewSignal() {
  const b = await pendingBot();
  const { live, p } = b;
  const exitBefore = live.getState().lastExitBarTime;
  await edit(live, "entry 105");
  await live.decide(p.id, true);
  for (let i = 0; i < 16; i++) next(b, 107.5, 107.7, 107.3, 107.5);
  assert(b.clock.now >= p.expiresAt);
  await live.tick();
  assert.strictEqual(b.venue.orders.length, 0, "hết 4 giờ phải huỷ trên sàn");
  assert.deepStrictEqual([live.getState().working, p.status], [null, "expired"]);
  assert.strictEqual(live.getState().lastExitBarTime, exitBefore, "chưa vào lệnh thì không tính thời gian nghỉ");
  assert(/Đã huỷ LIMIT 105\.00: hết hạn/.test(lastSaid(/Đã huỷ LIMIT/)));
  next(b, 107.5, 110, 107.4, 109.8);
  await live.tick();
  const p2 = live.getState().proposal!;
  assert(p2.id !== p.id && p2.status === "pending" && !p2.editedEntry, "tín hiệu mới phải được gửi như thường (vào MARKET)");
}

/** Sóng H1 kết thúc khi LIMIT chưa khớp → huỷ, không để khớp vào một con sóng đã hết. */
async function testWaveEndCancels() {
  for (const approve of [true, false]) {
    const b = await pendingBot();
    const { live, p } = b;
    await edit(live, "entry 105");
    if (approve) await live.decide(p.id, true);
    for (let i = 0; i < 8; i++) next(b, 107.5, 107.7, 107.3, 107.5);
    for (let k = 0; k < 9; k++) b.h1.push(bar(b.h1[b.h1.length - 1].openTime + H1_BAR_MS, 106, 106.5, 105.5, 106));
    await live.tick();
    assert.strictEqual(approve ? b.venue.orders.length : p.status, approve ? 1 : "pending", "sóng còn thì LIMIT còn");
    b.h1.push(bar(b.h1[b.h1.length - 1].openTime + H1_BAR_MS, 106, 106, 90, 91));
    while (b.clock.now < b.h1[b.h1.length - 1].openTime + H1_BAR_MS) next(b, 107.5, 107.7, 107.3, 107.5);
    if (b.clock.now >= p.expiresAt) p.expiresAt = live.getState().working ? (live.getState().working!.expiresAt = b.clock.now + HOUR) : b.clock.now + HOUR;
    await live.tick();
    assert.deepStrictEqual([b.venue.orders.length, live.getState().working, p.status], [0, null, "expired"]);
    if (approve) assert(/sóng H1 đã hết/.test(lastSaid(/Đã huỷ LIMIT/)));
  }
}

async function testNetworkLossAndRejection() {
  // a) Gửi lệnh bị timeout nhưng lệnh ĐÃ lên sàn → vẫn theo dõi, khớp vẫn có SL.
  {
    const b = await pendingBot();
    await edit(b.live, "entry 105");
    const place = b.venue.limitOrder.bind(b.venue);
    b.venue.limitOrder = async (...a: Parameters<typeof place>) => { await place(...a); throw new Error("timeout of 15000ms exceeded"); };
    await b.live.decide(b.p.id, true);
    assert(b.live.getState().working, "chưa rõ thì phải giữ theo dõi");
    next(b, 107, 107, 104.6, 105.2);
    await b.live.tick();
    assert(b.live.getState().position && b.venue.algos.length === 1);
  }
  // b) Timeout và lệnh KHÔNG lên sàn → sau 30 giây báo, cho thử lại; thử lại dùng mã lệnh khác.
  {
    const b = await pendingBot();
    await edit(b.live, "entry 105");
    const place = b.venue.limitOrder.bind(b.venue);
    b.venue.limitOrder = async () => { throw new Error("socket hang up"); };
    await b.live.decide(b.p.id, true);
    const id1 = b.live.getState().working!.clientId;
    b.clock.now += 10_000;
    await b.live.tick();
    assert(b.live.getState().working, "10 giây thì còn quá sớm để kết luận");
    b.clock.now += 25_000;
    await b.live.tick();
    assert.deepStrictEqual([b.live.getState().working, b.p.status, b.p.retryable], [null, "failed", true]);
    const used: string[] = [];
    b.venue.limitOrder = async (...a: Parameters<typeof place>) => { used.push(a[4]!); return place(...a); };
    await b.live.decide(b.p.id, true);
    assert(used.length === 1 && used[0] !== id1 && used[0].length <= 36 && b.venue.orders.length === 1);
  }
  // c) Sàn từ chối rõ ràng → không treo, cho sửa giá rồi thử lại.
  {
    const b = await pendingBot();
    await edit(b.live, "entry 105");
    const place = b.venue.limitOrder.bind(b.venue);
    b.venue.limitOrder = async () => { throw Object.assign(new Error("Binance -2019: Margin is insufficient."), { response: { status: 400, data: { code: -2019 } } }); };
    await b.live.decide(b.p.id, true);
    assert.deepStrictEqual([b.live.getState().working, b.p.status, b.p.retryable], [null, "failed", true]);
    b.venue.limitOrder = place;
    await edit(b.live, "entry 104.5");
    await b.live.decide(b.p.id, true);
    assert.strictEqual(b.venue.orders[0].price, 104.5);
  }
}

async function testRestart() {
  const b = await pendingBot();
  await edit(b.live, "entry 105");
  await b.live.decide(b.p.id, true);
  const lev = b.venue.leverage;

  // Khởi động lại mà không giao dịch được → phải cảnh báo, giữ nguyên theo dõi.
  const off = new H4TrendLive({ ...b.opts, venue: null, isTradingReady: () => false });
  await off.start();
  assert(/KHÔNG có SL/.test(said[said.length - 1]) && off.getState().working);

  // LIMIT khớp trong lúc bot tắt; preflight đặt lại đòn bẩy 10x → bật lên phải trả đòn bẩy và đặt SL.
  next(b, 107, 107, 104.6, 105.2);
  b.venue.leverage = 10;
  const again = new H4TrendLive(b.opts);
  await again.start();
  assert.strictEqual(b.venue.leverage, lev);
  assert(again.getState().position && b.venue.algos.length === 1 && !again.getState().foreignLocked);

  // File trạng thái cũ (chưa có `working`) vẫn đọc được.
  const f = path.join(b.dataDir, "trend-c7-btcusdt-state.json");
  const old = JSON.parse(fs.readFileSync(f, "utf8"));
  delete old.working;
  fs.writeFileSync(f, JSON.stringify(old));
  const legacy = new H4TrendLive(b.opts);
  assert.strictEqual(legacy.getState().working, null);
  await legacy.start();
  await legacy.tick();
  assert(legacy.getState().position);
}

async function testOutsideActions() {
  // Bạn tự huỷ LIMIT trên Binance.
  {
    const b = await pendingBot();
    await edit(b.live, "entry 105");
    await b.live.decide(b.p.id, true);
    await b.venue.cancelOrder("", b.venue.orders[0].orderId);
    await b.live.tick();
    assert.deepStrictEqual([b.live.getState().working, b.p.status], [null, "expired"]);
    assert(/huỷ ngoài bot/.test(lastSaid(/huỷ ngoài bot/)));
  }
  // Bạn tự mở lệnh khác cùng mã khi LIMIT đang chờ → rút LIMIT, khoá như vị thế lạ, không đụng lệnh của bạn.
  {
    const b = await pendingBot();
    await edit(b.live, "entry 105");
    await b.live.decide(b.p.id, true);
    b.venue.pos = -0.7;
    b.venue.entry = 107;
    await b.live.tick();
    await b.live.tick();
    assert.strictEqual(b.venue.orders.length, 0);
    assert.strictEqual(b.venue.pos, -0.7);
    assert.deepStrictEqual([b.live.getState().working, b.live.getState().position, b.live.getState().foreignLocked], [null, null, true]);
  }
}

/** Nối dây như dual-bot.ts: LIMIT của bot Trend đang chờ thì FX Dream nhường mã đó, không báo nhầm "lệnh lạ". */
async function testPeerLock() {
  const venue = new FakeVenue();
  let c7: H4TrendLive | null = null;
  const fx = new FxDreamLive({
    symbol: "btcusdt", venue, telegram: SILENT_TG, riskUsd: RISK, maxLeverage: 20, dataDir: dirTmp(), stateName: "fx",
    isTradingReady: () => true, fetchClosed: async () => fixture("long").m15,
    peerHolding: () => {
      const st = c7?.getState();
      if (st?.position) return "bot Trend đang giữ vị thế";
      if (st?.working) return "bot Trend đang có lệnh chờ LIMIT";
      return null;
    },
  } as ConstructorParameters<typeof FxDreamLive>[0]);
  const b = await pendingBot("long", {}, venue);
  c7 = b.live;
  await edit(b.live, "entry 105");
  await b.live.decide(b.p.id, true);
  await fx.start();
  assert(!/Sàn còn|Đóng tay/.test(fx.statusText()), `FX Dream không được khoá vì LIMIT của bot Trend:\n${fx.statusText()}`);

  // Bot kia hỏi đồng bộ ngay lúc LIMIT vừa khớp → vẫn đặt SL, không coi là vị thế lạ.
  next(b, 107, 107, 104.6, 105.2);
  await b.live.syncFromExchange();
  assert(b.live.getState().position && venue.algos.length === 1 && !b.live.getState().foreignLocked);
}

async function main() {
  const tests = [
    testEditRecalculates, testShortWithStopAndTarget, testBadPrices, testCrossedFillsAtOnce, testStopFailureClosesAtOnce, testPartialFill,
    testExpiryThenNewSignal, testWaveEndCancels, testNetworkLossAndRejection, testRestart, testOutsideActions, testPeerLock,
  ];
  for (const t of tests) {
    await t();
    realLog(`  [OK] ${t.name}`);
  }
  realLog("Trend LIMIT (sửa entry): ALL OK");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
