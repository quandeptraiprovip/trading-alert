/**
 * index-sleeve.ts — Luật "giữ chỉ số Mỹ" (SPY, QQQ) cho trang /chi-so.html, chỉ để xem.
 *
 * Luật: phiên đóng cửa trên đường trung bình 200 phiên thì giữ, đóng dưới thì đứng ngoài;
 * vào và ra ở giá mở cửa phiên kế. KHÔNG đặt lệnh, không đọc khoá sàn.
 * Kiểm định: planning/less-big-winner-preregistration-2026-12-24.md
 *
 * Dùng giá ETF (Yahoo) vì mã trên Binance mới có từ 4/2026, chưa đủ 200 phiên.
 */

import axios from "axios";

export const INDEX_SYMBOLS = ["SPY", "QQQ"] as const;
export type IndexSymbol = (typeof INDEX_SYMBOLS)[number];
const SMA_LEN = 200;
const HISTORY_START = Date.UTC(2006, 0, 1) / 1000;
const CACHE_MS = 10 * 60_000;

/** Nến ngày đã chỉnh cổ tức. `date` là ngày phiên theo giờ New York. */
export interface DailyBar { date: string; open: number; high: number; low: number; close: number }

export interface IndexTrade {
  entryDate: string;
  entry: number;
  /** null = đang giữ, hoặc đã có tín hiệu ra nhưng phiên kế chưa mở. */
  exitDate: string | null;
  exit: number;
  /** % lời lỗ, chưa trừ phí; lệnh đang giữ tính tới giá đóng cuối. */
  pct: number;
}

export interface IndexSleeve {
  symbol: IndexSymbol;
  bars: DailyBar[];
  sma: (number | null)[];
  trades: IndexTrade[];
  /** Luật muốn gì sau phiên cuối đã đóng. */
  hold: boolean;
  /** Ngày phiên đầu tiên của trạng thái hiện tại. */
  since: string;
}

/** Yahoo trả cả phiên đang chạy dở; tín hiệu chỉ tính trên phiên đã đóng nên bỏ phiên đó. */
export function parseYahooDaily(body: any, nowSec: number): DailyBar[] {
  const result = body?.chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  const adj = result?.indicators?.adjclose?.[0]?.adjclose;
  if (!result?.timestamp || !quote || !adj) throw new Error("Yahoo không trả đủ dữ liệu nến ngày");
  const session = result.meta.currentTradingPeriod.regular;
  const bars: DailyBar[] = [];
  result.timestamp.forEach((ts: number, i: number) => {
    if (ts >= session.start && nowSec < session.end) return;
    const [open, high, low, close] = [quote.open[i], quote.high[i], quote.low[i], quote.close[i]];
    if (![open, high, low, close, adj[i]].every((v) => Number.isFinite(v) && v > 0)) return;
    const k = adj[i] / close;
    const date = new Date((ts + result.meta.gmtoffset) * 1000).toISOString().slice(0, 10);
    bars.push({ date, open: open * k, high: high * k, low: low * k, close: adj[i] });
  });
  return bars;
}

export function runIndexRule(symbol: IndexSymbol, bars: DailyBar[]): IndexSleeve {
  if (bars.length <= SMA_LEN) throw new Error(`${symbol}: chưa đủ ${SMA_LEN} phiên`);
  const sma: (number | null)[] = [];
  const trades: IndexTrade[] = [];
  let sum = 0;
  let open: { date: string; price: number } | null = null;
  let want = false;
  let since = bars[SMA_LEN - 1].date;
  bars.forEach((bar, i) => {
    // Khớp ở giá mở cửa theo tín hiệu của phiên trước.
    if (want && !open) open = { date: bar.date, price: bar.open };
    else if (!want && open) {
      trades.push({ entryDate: open.date, entry: open.price, exitDate: bar.date, exit: bar.open, pct: (bar.open / open.price - 1) * 100 });
      open = null;
    }
    sum += bar.close - (i >= SMA_LEN ? bars[i - SMA_LEN].close : 0);
    const avg = i >= SMA_LEN - 1 ? sum / SMA_LEN : null;
    sma.push(avg);
    if (avg != null && bar.close > avg !== want) {
      want = !want;
      since = bar.date;
    }
  });
  const pending = open as { date: string; price: number } | null;
  if (pending) {
    const last = bars[bars.length - 1].close;
    trades.push({ entryDate: pending.date, entry: pending.price, exitDate: null, exit: last, pct: (last / pending.price - 1) * 100 });
  }
  return { symbol, bars, sma, trades, hold: want, since };
}

const cache = new Map<IndexSymbol, { at: number; value: IndexSleeve }>();

export async function loadIndexSleeve(raw: string | null): Promise<IndexSleeve> {
  const symbol = INDEX_SYMBOLS.find((s) => s === raw?.toUpperCase());
  if (!symbol) throw new Error("Chỉ có SPY và QQQ");
  const hit = cache.get(symbol);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  const nowSec = Math.floor(Date.now() / 1000);
  const { data } = await axios.get(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`, {
    params: { period1: HISTORY_START, period2: nowSec, interval: "1d", events: "div,split" },
    headers: { "User-Agent": "Mozilla/5.0" },
    timeout: 15_000,
  });
  const value = runIndexRule(symbol, parseYahooDaily(data, nowSec));
  cache.set(symbol, { at: Date.now(), value });
  return value;
}
