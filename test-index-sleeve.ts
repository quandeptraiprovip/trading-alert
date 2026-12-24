/** test-index-sleeve.ts — Luật giữ SPY/QQQ trên trang /chi-so.html. Không gọi mạng. Chạy: npm run test:index-sleeve */

import assert from "assert";
import { DailyBar, parseYahooDaily, runIndexRule } from "./index-sleeve";

const ok = (name: string): void => console.log(`  [OK] ${name}`);
const day = (i: number): string => new Date(Date.UTC(2020, 0, 1) + i * 86_400_000).toISOString().slice(0, 10);

const bars: DailyBar[] = [];
let price = 100;
let seed = 7;
for (let i = 0; i < 1500; i++) {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  const open = price * (1 + (seed / 2147483648 - 0.5) * 0.004);
  price = open * (1 + Math.sin(i / 120) * 0.004 + (seed / 2147483648 - 0.5) * 0.02);
  bars.push({ date: day(i), open, high: Math.max(open, price) * 1.002, low: Math.min(open, price) * 0.998, close: price });
}

const full = runIndexRule("SPY", bars);
assert.ok(full.trades.length >= 3, "dữ liệu giả phải sinh vài lệnh");
const mean = (i: number): number => bars.slice(i - 199, i + 1).reduce((a, b) => a + b.close, 0) / 200;
for (const t of full.trades) {
  const i = bars.findIndex((b) => b.date === t.entryDate);
  assert.strictEqual(t.entry, bars[i].open);
  assert.ok(bars[i - 1].close > mean(i - 1), "phiên trước khi vào phải đóng trên đường 200");
  if (!t.exitDate) continue;
  const j = bars.findIndex((b) => b.date === t.exitDate);
  assert.strictEqual(t.exit, bars[j].open);
  assert.ok(bars[j - 1].close <= mean(j - 1), "phiên trước khi ra phải đóng dưới đường 200");
  for (let k = i; k < j - 1; k++) assert.ok(bars[k].close > mean(k), "đang giữ thì phiên nào cũng đóng trên đường 200");
}
ok("vào/ra ở giá mở cửa ngay sau phiên cho tín hiệu");

for (let n = 201; n < bars.length; n += 37) {
  const cut = runIndexRule("SPY", bars.slice(0, n));
  assert.deepStrictEqual(cut.trades.filter((t) => t.exitDate), full.trades.filter((t) => t.exitDate && t.exitDate <= bars[n - 1].date));
  assert.strictEqual(cut.hold, bars[n - 1].close > mean(n - 1));
}
ok("cắt dữ liệu ở bất kỳ ngày nào cũng ra đúng các lệnh cũ (không nhìn trước)");

const start = Date.UTC(2026, 11, 23, 14, 30) / 1000;
const yahoo = {
  chart: { result: [{
    meta: { gmtoffset: -18000, currentTradingPeriod: { regular: { start, end: start + 23400 } } },
    timestamp: [start - 86400, start],
    indicators: { quote: [{ open: [10, 11], high: [12, 12], low: [9, 10], close: [10, 11] }], adjclose: [{ adjclose: [5, 11] }] },
  }] },
};
assert.deepStrictEqual(parseYahooDaily(yahoo, start + 3600), [{ date: "2026-12-22", open: 5, high: 6, low: 4.5, close: 5 }]);
assert.strictEqual(parseYahooDaily(yahoo, start + 23400).length, 2);
ok("bỏ phiên đang chạy dở, chỉnh giá theo cổ tức");
console.log("Xong.");
