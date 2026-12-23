/**
 * h4-trend-live.ts — State machine chạy THẬT bộ 3 chiến lược Trend Donchian đã kiểm chứng 6 cổng
 * trên Binance Futures (BTCUSDT + XAUUSDT), gửi ảnh chart + nút duyệt Telegram (✅/✏️/❌),
 * sau khi vào lệnh TỰ ĐỘNG quản lý SL & thoát lệnh:
 *
 *   - `h1` (A2 — mặc định): H1 7d/14d (168/336/224, SL 3×ATR), hạn duyệt 1h.
 *   - `c7` (MTF H1→M15)   : H1 7d/14d định hướng → vào M15 phá vỡ 6h (SL 2×ATR_H1) → thoát khi sóng H1 hết, hạn duyệt 30p.
 *   - `h4` (H4 T90/180)   : H4 15d/30d (90/180/120, SL 3×ATR), hạn duyệt 4h.
 *
 * An toàn thực chiến (dùng chung cả 3 preset):
 *   · Ban ngày (06:00–24:00 VN): bắt buộc hỏi ý duyệt Telegram (✅ Vào lệnh / ✏️ Sửa giá / ❌ Bỏ qua).
 *   · Đêm khuya (00:00–06:00 VN): TỰ VÀO với 1/2 volume (1/2 rủi ro), trừ giờ đầu Vàng vừa mở lại sau cuối tuần.
 *   · Đòn bẩy tự chọn qua `pickLeverage` (thanh lý luôn cách entry ≥ 1.5×SL + 1%) và tự tính lại đòn bẩy + volume khi sửa entry/SL/TP.
 *   · Sửa entry → lệnh thành LIMIT ở giá đó, sống 4 giờ kể từ tín hiệu (C7: huỷ sớm khi sóng H1 hết). Khớp → SL đặt ngay lượt kiểm tra kế tiếp.
 *   · Đặt MARKET xong đặt ngay `STOP_MARKET` cứng (và TP cố định nếu bạn đặt tay); đặt SL lỗi → ĐÓNG KHẨN CẤP ngay.
 *   · Siết Chandelier SHORT: đặt SL mới TRƯỚC, huỷ SL cũ SAU — không có 1 giây hở SL.
 *   · Khoá vị thế lạ trên sàn + hàng đợi `serial` tránh tick và nút bấm đụng nhau.
 */

import fs from "fs";
import path from "path";
import axios from "axios";
import { atomicWriteFileSync } from "./atomic-file";
import type { Candle } from "./types";
import { FxVenue, isNightVn, MAX_EDIT_DEVIATION, parseEditText, parsePrice, pickLeverage } from "./fxdream-live";
import {
  barMsOf,
  C7_MTF_CONFIG,
  computeAtrH4,
  computeHtfCompass,
  evaluateC7Entry,
  evaluateC7PositionBar,
  evaluateH4Entry,
  evaluateH4PositionBar,
  H1_TREND_CONFIG,
  H4_TREND_CONFIG,
  H4Direction,
  H4EntrySignal,
  H4TrendConfig,
  lookupCompassAt,
  M15_BAR_MS,
  minBarsRequired,
  MtfC7Config,
  TrendPreset,
} from "./h4-trend";
import { buildH4ChartSvg, renderPng } from "./h4-trend-image";
import {
  answerTelegramCallback,
  editTelegramCaption,
  editTelegramText,
  formatSymbol,
  formatTimeVn,
  InlineButton,
  sendTelegram,
  sendTelegramButtons,
  sendTelegramPhoto,
  TelegramCallback,
  TelegramConfig,
} from "./telegram";

export type H4ProposalStatus = "pending" | "approved" | "rejected" | "expired" | "failed";

export interface H4Proposal {
  id: string;
  dir: H4Direction;
  entry: number;
  stop: number;
  /** TP cố định tuỳ chọn do bạn đặt khi sửa tay (null/undefined = chạy đuôi tự động không trần TP). */
  target?: number | null;
  atr: number;
  breakLevel: number;
  midLevel: number;
  /** Mốc openTime của nến tín hiệu (H4, H1 hoặc M15 tuỳ preset). */
  signalTime: number;
  /** Peak của nến tín hiệu (high cho LONG, low cho SHORT). */
  signalPeak: number;
  /** Lúc nến tín hiệu đóng (= signalTime + entryBarMs). */
  createdAt: number;
  /** Hạn duyệt (4h cho H4, 1h cho H1/A2, 30p cho C7). */
  expiresAt: number;
  /** true nếu là lệnh đêm khuya (00:00–06:00 VN) tự vào với 1/2 volume. */
  auto?: boolean;
  messageId: number | null;
  hasPhoto: boolean;
  status: H4ProposalStatus;
  /** Bạn đã sửa entry → vào bằng LIMIT ở `entry` thay vì MARKET. */
  editedEntry?: boolean;
  editedStop?: boolean;
  editedTarget?: boolean;
  retryable?: boolean;
  note?: string;
}

export interface H4LivePosition {
  proposalId: string;
  dir: H4Direction;
  qty: number;
  entry: number;
  initialStop: number;
  stopNow: number;
  stopAlgoId: number;
  /** TP cố định trên sàn nếu bạn đặt tay lúc duyệt (null = chạy đuôi theo hệ thống). */
  target?: number | null;
  tpAlgoId?: number | null;
  /** Rủi ro $ thực tế của lệnh này (ban đêm = riskUsd / 2). */
  riskUsd?: number;
  autoNight?: boolean;
  entryBarTime: number;
  openedAt: number;
  peak: number;
  ratchetMid: number;
  barsHeld: number;
  lastEvaluatedBarTime: number;
}

/** LIMIT đang chờ khớp (sau khi bạn sửa entry rồi duyệt). Chiều, SL, TP lấy từ `proposal` — đã đặt thì không sửa được nữa. */
export interface H4Working {
  /** Mã lệnh tự đặt, lưu TRƯỚC khi gửi: mất mạng hay bot tắt giữa chừng vẫn tra lại được lệnh trên sàn. */
  clientId: string;
  qty: number;
  price: number;
  leverage: number;
  placedAt: number;
  expiresAt: number;
}

interface H4State {
  version: 1;
  symbol: string;
  preset: TrendPreset;
  lastClosedBarTime: number;
  /** Mốc openTime của nến đã đóng vị thế gần nhất (dùng đếm nến nghỉ cooldown chính xác cả qua cuối tuần Vàng). */
  lastExitBarTime: number;
  proposal: H4Proposal | null;
  working: H4Working | null;
  position: H4LivePosition | null;
  editingProposalId: string | null;
  foreignLocked: boolean;
}

export interface H4TrendLiveOptions {
  symbol: string;
  venue: FxVenue | null;
  telegram: TelegramConfig;
  riskUsd: number;
  maxLeverage?: number;
  dataDir: string;
  stateName?: string;
  /** Preset chạy: `"h1"` (A2), `"c7"` (H1→M15), hoặc `"h4"` (mặc định giữ tương thích ngược khi không truyền). */
  preset?: TrendPreset;
  /** Cấu hình cho chế độ đơn khung (`h1` hoặc `h4`). */
  cfg?: H4TrendConfig;
  /** Cấu hình cho chế độ đa khung (`c7`). */
  c7Cfg?: MtfC7Config;
  isTradingReady?: () => boolean;
  marketClosed?: (openTimeMs: number) => boolean;
  /** Inject luồng nến khung vào lệnh (4h / 1h / 15m) cho test/replay — không gọi mạng. */
  fetchCandles?: () => Promise<Candle[]>;
  /** Inject luồng nến khung lớn H1 cho chế độ `c7` trong test/replay — không gọi mạng. */
  fetchHtfCandles?: () => Promise<Candle[]>;
  now?: () => number;
  /** Tự vào lệnh đêm khuya (00:00–06:00 VN) với 1/2 volume (mặc định true). */
  autoNightEntry?: boolean;
  /** Kiểm tra bot chạy chung tài khoản (vd FX Dream) có đang giữ vị thế/lệnh chờ trên cùng mã không. */
  peerHolding?: () => string | null;
  /** Đồng bộ lại trạng thái bot chạy chung với sàn trước khi thực thi (vd sau khi bạn tự đóng lệnh cũ). */
  syncPeer?: () => Promise<void>;
}

const FAPI_KLINES_URL = "https://fapi.binance.com/fapi/v1/klines";
/** Sau khi thị trường Vàng mở cửa lại sau cuối tuần, giờ đầu luôn hỏi tay (không tự vào ban đêm). */
const REOPEN_ASK_MS = 60 * 60_000;
/** Sửa entry → LIMIT sống 4 giờ kể từ tín hiệu (như FX Dream). */
const LIMIT_LIFE_MS = 4 * 60 * 60_000;
/** Binance đòi hạn tự huỷ trên sàn (GTD) cách hiện tại hơn 600 giây. */
const GTD_MIN_MS = 11 * 60_000;
/** Gửi LIMIT mà sàn không trả lời: chừng này sau vẫn không tra ra lệnh thì coi như nó không lên sàn. */
const LIMIT_LOOKUP_GRACE_MS = 30_000;

/** Sàn trả lời rõ là KHÔNG nhận lệnh. Mất mạng, timeout, 408, 5xx, -1006/-1007 thì chưa biết lệnh đã lên hay chưa. */
function orderRejected(err: any): boolean {
  const status = err?.response?.status;
  const code = err?.response?.data?.code;
  return status >= 400 && status < 500 && status !== 408 && code !== -1006 && code !== -1007;
}

function fmtPrice(n: number): string {
  const digits = Math.abs(n) >= 10_000 ? 1 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function plainPrice(n: number): string {
  return String(Number(n.toFixed(Math.abs(n) >= 10_000 ? 1 : 2)));
}

function defaultFetchKlines(
  symbol: string,
  interval: "15m" | "1h" | "4h",
  limit: number,
  nowFn: () => number,
): Promise<Candle[]> {
  const tfMs = barMsOf(interval);
  return axios.get(FAPI_KLINES_URL, {
    params: { symbol: symbol.toUpperCase(), interval, limit },
    timeout: 20_000,
  }).then((res) => {
    const nowMs = nowFn();
    return (res.data as any[])
      .map((k: any[]) => ({
        openTime: Number(k[0]),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
        volume: parseFloat(k[5]),
        quoteVolume: parseFloat(k[7]),
        takerBuyVolume: parseFloat(k[9]),
      }))
      .filter((c) => c.openTime + tfMs <= nowMs)
      .sort((a, b) => a.openTime - b.openTime);
  });
}

function resolvePreset(opts: H4TrendLiveOptions): TrendPreset {
  if (opts.preset) return opts.preset;
  if (opts.c7Cfg) return "c7";
  if (opts.cfg?.tf === "1h") return "h1";
  return "h4";
}

function defaultStateName(preset: TrendPreset, symbol: string): string {
  if (preset === "h4") return `h4-trend-${symbol}`;
  return `trend-${preset}-${symbol}`;
}

export class H4TrendLive {
  readonly symbol: string;
  readonly symbolUpper: string;
  readonly idPrefix: string;
  readonly preset: TrendPreset;
  readonly cfg: H4TrendConfig;
  readonly c7Cfg: MtfC7Config;
  readonly entryTf: "15m" | "1h" | "4h";
  readonly entryBarMs: number;
  readonly expiryMs: number;
  lastDataAt = 0;

  private readonly venue: FxVenue | null;
  private readonly tg: TelegramConfig;
  private readonly riskUsd: number;
  private readonly maxLeverage: number;
  private readonly isTradingReady: () => boolean;
  private readonly marketClosed?: (openTimeMs: number) => boolean;
  private readonly fetchCandlesFn: () => Promise<Candle[]>;
  private readonly fetchHtfCandlesFn: (() => Promise<Candle[]>) | null;
  private readonly now: () => number;
  private readonly autoNightEntry: boolean;
  private readonly peerHolding: () => string | null;
  private readonly syncPeer: () => Promise<void>;
  private readonly statePath: string;
  private readonly journalPath: string;

  private state: H4State;
  private cachedCandles: Candle[] = [];
  private bootAt = 0;
  private tickQueued = false;
  private lock: Promise<void> = Promise.resolve();

  constructor(opts: H4TrendLiveOptions) {
    this.symbol = opts.symbol.toLowerCase();
    this.symbolUpper = this.symbol.toUpperCase();
    this.idPrefix = this.symbol.replace(/usdt$/i, "") || this.symbol;
    this.preset = resolvePreset(opts);
    this.cfg = opts.cfg ?? (this.preset === "h1" ? H1_TREND_CONFIG : H4_TREND_CONFIG);
    this.c7Cfg = opts.c7Cfg ?? C7_MTF_CONFIG;

    this.entryTf = this.preset === "c7" ? "15m" : this.cfg.tf;
    this.entryBarMs = barMsOf(this.entryTf);
    this.expiryMs = this.preset === "c7" ? 2 * M15_BAR_MS : this.entryBarMs;

    this.venue = opts.venue;
    this.tg = opts.telegram;
    this.riskUsd = opts.riskUsd;
    this.maxLeverage = opts.maxLeverage ?? 20;
    this.isTradingReady = opts.isTradingReady ?? (() => Boolean(opts.venue));
    this.marketClosed = opts.marketClosed;
    this.now = opts.now ?? (() => Date.now());
    this.autoNightEntry = opts.autoNightEntry ?? true;
    this.peerHolding = opts.peerHolding ?? (() => null);
    this.syncPeer = opts.syncPeer ?? (async () => {});

    // Limit đủ dư để giữ đủ kênh + ATR + warm-up la bàn ngay cả sau khi bỏ nến cuối tuần Vàng.
    const entryLimit = this.entryTf === "1h" ? 1000 : this.entryTf === "4h" ? 420 : 300;
    this.fetchCandlesFn = opts.fetchCandles ?? (() => defaultFetchKlines(this.symbolUpper, this.entryTf, entryLimit, this.now));
    this.fetchHtfCandlesFn = this.preset === "c7"
      ? (opts.fetchHtfCandles ?? (() => defaultFetchKlines(this.symbolUpper, this.c7Cfg.htf.tf, 1000, this.now)))
      : null;

    const name = opts.stateName ?? defaultStateName(this.preset, this.symbol);
    this.statePath = path.join(opts.dataDir, `${name}-state.json`);
    this.journalPath = path.join(opts.dataDir, `${name}-journal.jsonl`);
    this.state = this.loadState();
  }

  private get label(): string {
    if (this.preset === "h1") return "H1 Trend (A2)";
    if (this.preset === "c7") return "MTF Trend (C7)";
    return "H4 Trend";
  }

  private get tfTag(): string {
    return this.entryTf === "15m" ? "M15" : this.entryTf === "1h" ? "H1" : "H4";
  }

  private get cooldownBars(): number {
    return this.preset === "c7" ? this.c7Cfg.m15CooldownBars : this.cfg.cooldownBars;
  }

  private get maxHoldBars(): number {
    return this.preset === "c7" ? this.c7Cfg.m15MaxHoldBars : this.cfg.maxHoldBars;
  }

  private get minStopPct(): number {
    return this.preset === "c7" ? this.c7Cfg.minStopPct : this.cfg.minStopPct;
  }

  private get maxStopPct(): number {
    return this.preset === "c7" ? this.c7Cfg.maxStopPct : this.cfg.maxStopPct;
  }

  /** Xếp hàng tuần tự mọi thao tác đổi state — tick nến và bấm nút/gõ giá không bao giờ đụng nhau. */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lock.then(fn, fn);
    this.lock = run.then(() => undefined, () => undefined);
    return run;
  }

  /** Rủi ro $ của đề nghị: tự vào đêm khuya (00:00–06:00 VN) dùng đúng 1/2 volume bình thường. */
  private riskUsdFor(p: Pick<H4Proposal, "auto">): number {
    return p.auto ? this.riskUsd / 2 : this.riskUsd;
  }

  /** Tính khối lượng, đòn bẩy an toàn (thanh lý xa hơn SL) và ký quỹ theo entry/SL hiện tại. */
  private calcSizing(entry: number, stop: number, riskUsd: number): {
    stopPct: number;
    riskPerUnit: number;
    qty: number;
    leverage: number;
    margin: number;
  } {
    const roundedStop = this.venue ? this.venue.roundPrice(this.symbolUpper, stop) : stop;
    const riskPerUnit = Math.abs(entry - roundedStop);
    const stopPct = entry > 0 ? riskPerUnit / entry : 0;
    const rawQty = riskPerUnit > 0 ? riskUsd / riskPerUnit : 0;
    const qty = this.venue ? this.venue.roundQty(this.symbolUpper, rawQty) : Number(rawQty.toFixed(4));
    const leverage = stopPct > 0 ? pickLeverage(stopPct, this.maxLeverage) : 1;
    const margin = leverage > 0 ? (qty * entry) / leverage : 0;
    return { stopPct, riskPerUnit, qty, leverage, margin };
  }

  owns(id: string): boolean {
    return id.startsWith(`${this.idPrefix}_`) || this.state.proposal?.id === id;
  }

  getState(): Readonly<H4State> {
    return this.state;
  }

  private loadState(): H4State {
    const empty: H4State = {
      version: 1,
      symbol: this.symbolUpper,
      preset: this.preset,
      lastClosedBarTime: 0,
      lastExitBarTime: 0,
      proposal: null,
      working: null,
      position: null,
      editingProposalId: null,
      foreignLocked: false,
    };
    try {
      if (!fs.existsSync(this.statePath)) return empty;
      const raw = JSON.parse(fs.readFileSync(this.statePath, "utf8")) as Partial<H4State>;
      return { ...empty, ...raw, version: 1, symbol: this.symbolUpper, preset: this.preset };
    } catch (err) {
      console.error(`[${this.label} ${this.symbolUpper}] đọc state lỗi, tạo mới:`, err);
      return empty;
    }
  }

  private saveState(): void {
    try {
      fs.mkdirSync(path.dirname(this.statePath), { recursive: true });
      atomicWriteFileSync(this.statePath, JSON.stringify(this.state, null, 2));
    } catch (err) {
      console.error(`[${this.label} ${this.symbolUpper}] lưu state lỗi:`, err);
    }
  }

  private logJournal(event: string, data: Record<string, unknown>): void {
    try {
      fs.mkdirSync(path.dirname(this.journalPath), { recursive: true });
      fs.appendFileSync(this.journalPath, JSON.stringify({ ts: this.now(), preset: this.preset, symbol: this.symbolUpper, event, ...data }) + "\n");
    } catch (err) {
      console.error(`[${this.label} ${this.symbolUpper}] ghi journal lỗi:`, err);
    }
  }

  async start(): Promise<void> {
    this.bootAt = this.now();
    // Khởi động lần đầu (state chưa có mốc nến): không replay nến cũ trong quá khứ.
    if (this.state.lastClosedBarTime === 0) {
      this.state.lastClosedBarTime = Math.floor(this.bootAt / this.entryBarMs) * this.entryBarMs - this.entryBarMs;
      this.saveState();
    }
    if (this.venue && this.isTradingReady()) {
      if (this.state.working) {
        // Preflight vừa đặt lại đòn bẩy mặc định cho mã này → trả về đúng mức đã tính cho LIMIT đang chờ.
        await this.venue.setLeverage(this.symbolUpper, this.state.working.leverage)
          .catch((err) => console.warn(`[${this.label} ${this.symbolUpper}] đặt lại đòn bẩy cho LIMIT lỗi:`, err));
      }
      await this.reconcileWithExchange();
    } else if (this.state.working) {
      await sendTelegram(this.tg, `⚠️ ${this.label} ${this.symbolUpper}: còn LIMIT ${fmtPrice(this.state.working.price)} chờ trên sàn mà bot không giao dịch được — khớp sẽ KHÔNG có SL. Huỷ tay trên Binance.`, undefined);
    }
  }

  private cleanBars(raw: Candle[]): Candle[] {
    return raw
      .filter((c) => Number.isFinite(c.close) && c.high >= c.low && (!this.marketClosed || !this.marketClosed(c.openTime)))
      .sort((a, b) => a.openTime - b.openTime);
  }

  private async loadEntryBars(): Promise<Candle[]> {
    const clean = this.cleanBars(await this.fetchCandlesFn());
    this.lastDataAt = this.now();
    this.cachedCandles = clean;
    return clean;
  }

  /** Đếm số nến active sau mốc `lastExitBarTime` tới `barOpenTime` — khớp 100% chỉ số backtest kể cả qua cuối tuần Vàng. */
  private cooldownPassed(candles: Candle[], barOpenTime: number): boolean {
    const need = this.cooldownBars;
    if (need <= 0 || this.state.lastExitBarTime <= 0) return true;
    if (barOpenTime <= this.state.lastExitBarTime) return false;
    if (candles.length > 0 && candles[0].openTime > this.state.lastExitBarTime) {
      return candles.length >= need;
    }
    let count = 0;
    for (let i = candles.length - 1; i >= 0; i--) {
      const t = candles[i].openTime;
      if (t > barOpenTime) continue;
      if (t <= this.state.lastExitBarTime) break;
      count++;
      if (count >= need) return true;
    }
    return count >= need;
  }

  /** Đồng bộ nhanh vị thế với sàn — dùng cho bot chạy chung gọi trước khi mở lệnh mới. */
  syncFromExchange(): Promise<void> {
    return this.serial(async () => {
      if (this.venue && this.isTradingReady()) {
        await this.reconcileWithExchange();
      }
    });
  }

  async tick(): Promise<void> {
    if (this.tickQueued) return;
    this.tickQueued = true;
    try {
      await this.serial(() => this.tickInner());
    } finally {
      this.tickQueued = false;
    }
  }

  private async tickInner(): Promise<void> {
    // LIMIT đang chờ xét TRƯỚC khi lấy nến: đã khớp là phải có SL ngay, kể cả khi API nến đang lỗi.
    // Vừa khớp thì dừng lượt này: số vị thế trên sàn có thể cập nhật chậm hơn trạng thái lệnh, đối chiếu ngay dễ tưởng đã đóng rồi gỡ mất SL.
    const waiting = this.state.working != null;
    if (waiting) {
      await this.manageWorking();
      if (this.state.position) return;
    }

    const candles = await this.loadEntryBars();
    const htfCandles = this.fetchHtfCandlesFn ? this.cleanBars(await this.fetchHtfCandlesFn()) : null;

    if (this.preset === "c7") {
      if (candles.length < this.c7Cfg.m15BreakBars + 1) return;
      if (!htfCandles || htfCandles.length < minBarsRequired(this.c7Cfg.htf)) return;
    } else if (candles.length < minBarsRequired(this.cfg)) {
      return;
    }

    // 1. Hết hạn đề nghị đang chờ (hoặc hết hạn thử lại) nếu đã quá hạn duyệt
    if (this.state.proposal && (this.state.proposal.status === "pending" || (this.state.proposal.status === "failed" && this.state.proposal.retryable)) && this.now() >= this.state.proposal.expiresAt) {
      await this.expireProposal(this.state.proposal);
    }

    // 2. Đối chiếu vị thế với sàn (xem SL/TP cứng đã khớp chưa, hoặc có vị thế lạ không)
    if (this.venue && this.isTradingReady()) {
      await this.reconcileWithExchange();
    }

    const lastIdx = candles.length - 1;
    const lastBar = candles[lastIdx];
    const compass = this.preset === "c7" && htfCandles ? computeHtfCompass(htfCandles, this.c7Cfg.htf) : null;

    // C7: entry sửa tay mà sóng H1 đã hết/đổi chiều → lý do vào lệnh không còn, bỏ LIMIT (đang chờ khớp hoặc chờ duyệt).
    const lim = this.state.proposal?.editedEntry ? this.state.proposal : null;
    const wave = compass && lim ? lookupCompassAt(compass, lastBar.openTime + M15_BAR_MS) : null;
    if (lim && wave && wave.bias !== (lim.dir === "long" ? 1 : -1)) {
      const why = "sóng H1 đã hết hoặc đổi chiều";
      if (this.state.working) await this.manageWorking(why);
      else if (lim.status === "pending" || (lim.status === "failed" && lim.retryable)) await this.expireProposal(lim, why);
    }
    if (waiting && this.state.position) return; // LIMIT vừa khớp trong lượt này (xem đầu hàm)

    // 3. Nếu đang giữ vị thế: xử lý TỪNG nến mới đóng (theo đúng thứ tự thời gian)
    if (this.state.position) {
      const atr = this.preset === "c7" ? null : computeAtrH4(candles, this.cfg.atrPeriod);
      for (let i = 0; i < candles.length; i++) {
        const pos = this.state.position;
        if (!pos) break;
        const bar = candles[i];
        if (bar.openTime <= pos.lastEvaluatedBarTime) continue;

        if (this.venue && this.isTradingReady()) {
          const ex = await this.venue.getPosition(this.symbolUpper);
          if (Math.abs(ex.positionAmt) < 1e-12) {
            await this.handleExchangeStoppedOut(pos, bar.openTime);
            break;
          }
        }

        const stateIn = {
          dir: pos.dir,
          entryBarTime: pos.entryBarTime,
          stopNow: pos.stopNow,
          peak: pos.peak,
          ratchetMid: pos.ratchetMid,
          barsHeld: pos.barsHeld,
        };

        const upd = this.preset === "c7"
          ? evaluateC7PositionBar(lookupCompassAt(compass!, bar.openTime + M15_BAR_MS), stateIn, this.c7Cfg)
          : evaluateH4PositionBar(candles, i, stateIn, this.cfg, atr!);

        pos.peak = upd.peak;
        pos.ratchetMid = upd.ratchetMid;
        pos.barsHeld = upd.barsHeld;

        if (upd.closeSignal) {
          const closed = await this.closeManagedPosition(pos, upd.closeSignal, bar.openTime, bar.close);
          if (!closed) {
            this.saveState();
            return;
          }
          break;
        }

        if (upd.slUpdated && this.venue && this.isTradingReady()) {
          const rounded = this.venue.roundPrice(this.symbolUpper, upd.stopNow);
          if (rounded < pos.stopNow) {
            await this.tightenShortStop(pos, rounded);
          }
        } else if (upd.slUpdated) {
          pos.stopNow = upd.stopNow;
        }

        pos.lastEvaluatedBarTime = bar.openTime;
        this.saveState();
      }
    }

    // 4. Nếu đang phẳng & có nến MỚI đóng → chấm tín hiệu vào lệnh ở đúng nến mới đóng đó
    if (lastBar.openTime > this.state.lastClosedBarTime) {
      const prevSeen = this.state.lastClosedBarTime;
      this.state.lastClosedBarTime = lastBar.openTime;
      this.saveState();

      const canPropose =
        !this.state.position
        && !this.state.working
        && !this.state.foreignLocked
        && this.cooldownPassed(candles, lastBar.openTime)
        && (!this.state.proposal || this.state.proposal.status !== "pending")
        && lastBar.openTime > prevSeen;

      if (canPropose) {
        const sig = this.preset === "c7"
          ? evaluateC7Entry(candles, lastIdx, lookupCompassAt(compass!, lastBar.openTime + M15_BAR_MS), this.c7Cfg)
          : evaluateH4Entry(candles, lastIdx, this.cfg);
        if (sig) {
          await this.propose(sig, candles);
        }
      }
    }
  }

  private async reconcileWithExchange(): Promise<void> {
    if (!this.venue) return;
    try {
      if (this.state.working) {
        await this.manageWorking();
        if (this.state.position) return;
      }
      const exPos = await this.venue.getPosition(this.symbolUpper);
      const hasEx = Math.abs(exPos.positionAmt) > 1e-12;
      if (this.state.position && !hasEx) {
        await this.handleExchangeStoppedOut(
          this.state.position,
          this.cachedCandles[this.cachedCandles.length - 1]?.openTime ?? this.now(),
        );
      } else if (!this.state.position && hasEx) {
        if (this.state.working) {
          // LIMIT của bot vừa khớp giữa hai lần hỏi → đặt SL; còn là lệnh bạn tự mở thì rút LIMIT để không chồng lên.
          await this.manageWorking("sàn đang có vị thế khác cùng mã");
          return;
        }
        if (this.peerHolding()) {
          if (this.state.foreignLocked) {
            this.state.foreignLocked = false;
            this.saveState();
          }
          return;
        }
        if (!this.state.foreignLocked) {
          this.state.foreignLocked = true;
          this.saveState();
          await sendTelegram(
            this.tg,
            `⚠️ ${this.label} ${this.symbolUpper}: phát hiện vị thế lạ trên sàn (${exPos.positionAmt > 0 ? "LONG" : "SHORT"} ${Math.abs(exPos.positionAmt)} @ ${fmtPrice(exPos.entryPrice)}). Tạm khoá mở mới để không đè lệnh.`,
            undefined,
          );
        }
      } else if (!hasEx && this.state.foreignLocked) {
        this.state.foreignLocked = false;
        this.saveState();
      }
    } catch (err) {
      console.error(`[${this.label} ${this.symbolUpper}] reconcile lỗi:`, err);
    }
  }

  private async handleExchangeStoppedOut(pos: H4LivePosition, barOpenTime: number): Promise<void> {
    let realizedUsd = 0;
    let avgExit = pos.stopNow;
    if (this.venue) {
      try {
        await this.venue.cancelAllAlgoOpenOrders(this.symbolUpper);
      } catch { /* best-effort */ }
      try {
        const fills = await this.venue.getUserTrades(this.symbolUpper, pos.openedAt - 5_000, 50);
        const closeSide = pos.dir === "long" ? "SELL" : "BUY";
        const closeFills = fills.filter((f) => f.side === closeSide);
        if (closeFills.length > 0) {
          realizedUsd = closeFills.reduce((s, f) => s + f.realizedPnl - f.commission, 0);
          const totQty = closeFills.reduce((s, f) => s + f.qty, 0);
          if (totQty > 0) avgExit = closeFills.reduce((s, f) => s + f.price * f.qty, 0) / totQty;
        }
      } catch { /* fallback ước tính */ }
    }
    const risk = Math.abs(pos.entry - pos.initialStop);
    const estR = risk > 0 ? (pos.dir === "long" ? avgExit - pos.entry : pos.entry - avgExit) / risk : 0;
    const hitTp = pos.target != null && Math.abs(avgExit - pos.target) < Math.abs(avgExit - pos.stopNow);
    const isProfit = estR > 0;
    const reason = hitTp ? "tp" : isProfit ? "chandelier-profit-sl" : "stop";

    this.logJournal("closed", {
      proposalId: pos.proposalId,
      dir: pos.dir,
      reason,
      entry: pos.entry,
      exit: avgExit,
      estR: Number(estR.toFixed(3)),
      realizedUsd: Number(realizedUsd.toFixed(2)),
      barsHeld: pos.barsHeld,
    });

    this.state.position = null;
    this.state.lastExitBarTime = barOpenTime;
    this.saveState();

    const icon = hitTp ? "🎯" : isProfit ? "✅" : "🛑";
    const reasonLabel = hitTp ? "Chạm TP cố định" : isProfit ? "SL Chandelier dương" : "Dính SL";
    await sendTelegram(
      this.tg,
      `${icon} ${this.label} ${formatSymbol(this.symbol)} ĐÓNG (${reasonLabel})\n` +
      `Hướng: ${pos.dir.toUpperCase()} · Vào ${fmtPrice(pos.entry)} → Ra ${fmtPrice(avgExit)}\n` +
      `Kết quả: ${estR >= 0 ? "+" : ""}${estR.toFixed(2)}R · PnL ${realizedUsd >= 0 ? "+" : ""}$${realizedUsd.toFixed(2)} · Giữ ${pos.barsHeld} nến ${this.tfTag}`,
      undefined,
    );
  }

  private async closeManagedPosition(
    pos: H4LivePosition,
    reason: "mid-exit" | "htf-exit" | "time-stop",
    barOpenTime: number,
    barClose: number,
  ): Promise<boolean> {
    const closeSide = pos.dir === "long" ? "SELL" : "BUY";
    let avgExit = barClose;
    let realizedUsd = 0;

    if (this.venue && this.isTradingReady()) {
      try {
        const res = await this.venue.marketClose(this.symbolUpper, closeSide, pos.qty);
        if (res.avgPrice > 0) avgExit = res.avgPrice;
      } catch (err) {
        console.error(`[${this.label} ${this.symbolUpper}] đóng vị thế (${reason}) lỗi:`, err);
        this.logJournal("error", { action: "close", reason, msg: err instanceof Error ? err.message : String(err) });
        await sendTelegram(this.tg, `⚠️ ${this.label} ${this.symbolUpper}: lỗi đóng lệnh (${reason}) — SL cứng vẫn đang bảo vệ, bot sẽ thử lại.`, undefined);
        return false;
      }
      try {
        await this.venue.cancelAllAlgoOpenOrders(this.symbolUpper);
      } catch {
        try { await this.venue.cancelAlgoOrder(pos.stopAlgoId); } catch { /* ignore */ }
        if (pos.tpAlgoId != null) {
          try { await this.venue.cancelAlgoOrder(pos.tpAlgoId); } catch { /* ignore */ }
        }
      }
      try {
        const fills = await this.venue.getUserTrades(this.symbolUpper, pos.openedAt - 5_000, 50);
        const closeFills = fills.filter((f) => f.side === closeSide);
        if (closeFills.length > 0) realizedUsd = closeFills.reduce((s, f) => s + f.realizedPnl - f.commission, 0);
      } catch { /* ignore */ }
    }

    const risk = Math.abs(pos.entry - pos.initialStop);
    const estR = risk > 0 ? (pos.dir === "long" ? avgExit - pos.entry : pos.entry - avgExit) / risk : 0;
    this.logJournal("closed", {
      proposalId: pos.proposalId,
      dir: pos.dir,
      reason,
      entry: pos.entry,
      exit: avgExit,
      estR: Number(estR.toFixed(3)),
      realizedUsd: Number(realizedUsd.toFixed(2)),
      barsHeld: pos.barsHeld,
      ratchetMid: pos.ratchetMid,
    });

    this.state.position = null;
    this.state.lastExitBarTime = barOpenTime;
    this.saveState();

    const whyLabel = reason === "htf-exit"
      ? "Sóng H1 (7d/14d) đã kết thúc hoặc đổi chiều"
      : reason === "mid-exit"
        ? `Nến ${this.tfTag} đóng dưới MID (${fmtPrice(pos.ratchetMid)})`
        : `Đủ thời hạn giữ ${this.maxHoldBars} nến ${this.tfTag}`;
    await sendTelegram(
      this.tg,
      `${estR >= 0 ? "🏁" : "🛑"} ${this.label} ${formatSymbol(this.symbol)} ĐÓNG (${reason})\n` +
      `${whyLabel}\n` +
      `Hướng: ${pos.dir.toUpperCase()} · Vào ${fmtPrice(pos.entry)} → Ra ${fmtPrice(avgExit)}\n` +
      `Kết quả: ${estR >= 0 ? "+" : ""}${estR.toFixed(2)}R · PnL ${realizedUsd >= 0 ? "+" : ""}$${realizedUsd.toFixed(2)} · Giữ ${pos.barsHeld} nến ${this.tfTag}`,
      undefined,
    );
    return true;
  }

  /** Siết SL Chandelier SHORT: đặt SL mới TRƯỚC, huỷ SL cũ SAU — không có giây nào hở SL. */
  private async tightenShortStop(pos: H4LivePosition, newStop: number): Promise<void> {
    if (!this.venue) return;
    const oldAlgoId = pos.stopAlgoId;
    const oldStop = pos.stopNow;
    try {
      const newAlgoId = await this.venue.stopMarketClose(
        this.symbolUpper,
        "BUY",
        newStop,
        `trsl_${this.preset}_${pos.proposalId}_${pos.barsHeld}`.slice(0, 36),
      );
      pos.stopAlgoId = newAlgoId;
      pos.stopNow = newStop;
      this.saveState();
      try {
        await this.venue.cancelAlgoOrder(oldAlgoId);
      } catch (err) {
        console.warn(`[${this.label} ${this.symbolUpper}] huỷ SL cũ #${oldAlgoId} lỗi (SL mới #${newAlgoId} đã bật):`, err);
      }
      this.logJournal("sl_updated", { proposalId: pos.proposalId, oldStop, newStop, barsHeld: pos.barsHeld });
      await sendTelegram(
        this.tg,
        `🔒 ${this.label} ${formatSymbol(this.symbol)} dời SL Chandelier SHORT\n${fmtPrice(oldStop)} → ${fmtPrice(newStop)} (giữ ${pos.barsHeld} nến ${this.tfTag})`,
        undefined,
      );
    } catch (err) {
      console.error(`[${this.label} ${this.symbolUpper}] đặt SL Chandelier mới lỗi (giữ nguyên SL cũ ${oldStop}):`, err);
      this.logJournal("error", { action: "tighten-sl", newStop, msg: err instanceof Error ? err.message : String(err) });
    }
  }

  private async propose(sig: H4EntrySignal, candles: Candle[]): Promise<void> {
    const id = `${this.idPrefix}_${Math.floor(sig.openTime / 1000).toString(36)}`;
    const createdAt = sig.openTime + this.entryBarMs;
    const bar = candles[sig.index];
    const night = isNightVn(createdAt);
    const justOpened = this.marketClosed ? this.marketClosed(sig.openTime - REOPEN_ASK_MS) : false;
    const peerBusy = this.peerHolding();
    // Khi bot kia đang giữ lệnh trên cùng mã → KHÔNG tự vào ban đêm, vẫn đưa lên duyệt tay để bạn xem xét.
    const canAutoNight = this.autoNightEntry && night && !justOpened && !peerBusy && this.venue != null && this.isTradingReady();

    const proposal: H4Proposal = {
      id,
      dir: sig.dir,
      entry: sig.entry,
      stop: sig.stop,
      target: null,
      atr: sig.atr,
      breakLevel: sig.breakLevel,
      midLevel: sig.midLevel,
      signalTime: sig.openTime,
      signalPeak: sig.dir === "long" ? bar.high : bar.low,
      createdAt,
      expiresAt: createdAt + this.expiryMs,
      auto: canAutoNight,
      messageId: null,
      hasPhoto: false,
      status: "pending",
    };

    this.state.proposal = proposal;
    this.state.editingProposalId = null;
    this.saveState();
    this.logJournal("proposed", {
      id: proposal.id,
      dir: proposal.dir,
      entry: proposal.entry,
      stop: proposal.stop,
      stopPct: Number((sig.stopPct * 100).toFixed(2)),
      breakLevel: proposal.breakLevel,
      midLevel: proposal.midLevel,
      auto: canAutoNight,
    });

    if (canAutoNight) {
      const exec = await this.executeProposal(proposal);
      const retryBtns = proposal.status === "failed" && proposal.retryable
        ? this.proposalButtons(proposal.id, true)
        : undefined;
      const { msgId, hasPhoto } = await this.sendProposalMessage(
        proposal,
        candles,
        `🌙 00:00–06:00 — TỰ VÀO (1/2 volume), không hỏi.\n${exec.statusLine}`,
        retryBtns,
      );
      proposal.messageId = msgId;
      proposal.hasPhoto = hasPhoto;
      this.saveState();
      return;
    }

    const prefix = peerBusy
      ? `⚠️ Đang có lệnh (${peerBusy}) — vẫn gửi để bạn xem xét (không tự vào). Đóng/huỷ lệnh cũ trên sàn trước rồi bấm ✅ nếu muốn vào.`
      : night && justOpened
        ? "🌙 Giờ đêm nhưng thị trường vừa mở cửa lại — KHÔNG tự vào, hỏi ý bạn."
        : undefined;
    const { msgId, hasPhoto } = await this.sendProposalMessage(proposal, candles, prefix, this.proposalButtons(proposal.id));
    proposal.messageId = msgId;
    proposal.hasPhoto = hasPhoto;
    this.saveState();
  }

  private proposalButtons(id: string, retry = false): InlineButton[] {
    return [
      { text: retry ? "🔁 Thử lại" : "✅ Vào lệnh", data: `h4:y:${id}` },
      { text: "✏️ Sửa giá", data: `h4:e:${id}` },
      { text: "❌ Bỏ qua", data: `h4:n:${id}` },
    ];
  }

  private proposalCaption(p: H4Proposal, statusLine?: string): string {
    const riskUsd = this.riskUsdFor(p);
    const sz = this.calcSizing(p.entry, p.stop, riskUsd);
    const slPct = sz.stopPct * 100;
    const asset = this.symbolUpper.replace(/USDT$/i, "");
    const tpStr = p.target != null && sz.riskPerUnit > 0
      ? ` · TP cố định ${fmtPrice(p.target)} (+${(Math.abs(p.target - p.entry) / sz.riskPerUnit).toFixed(2)}R${p.editedTarget ? ", đã sửa tay" : ""})`
      : "";
    let header: string;
    let sigLine: string;
    let exitLabel: string;

    if (this.preset === "c7") {
      const h = (this.c7Cfg.m15BreakBars * 15) / 60;
      header = `${p.dir === "long" ? "🟢 LONG" : "🔴 SHORT"} ${formatSymbol(this.symbol)} · C7 (H1→M15)`;
      sigLine = `Tín hiệu: Sóng H1 7d/14d thuận ${p.dir.toUpperCase()} + M15 phá kênh ${this.c7Cfg.m15BreakBars} nến (${h}h) tại ${fmtPrice(p.breakLevel)}`;
      exitLabel = `Thoát tự động: đóng khi sóng H1 kết thúc/đổi chiều (SL cứng ${this.c7Cfg.slH1AtrMult}×ATR_H1)`;
    } else if (this.preset === "h1") {
      const dL = Math.round(this.cfg.longEntryBars / 24);
      const dS = Math.round(this.cfg.shortEntryBars / 24);
      const dM = (this.cfg.longExitBars / 24).toFixed(1);
      header = `${p.dir === "long" ? "🟢 LONG" : "🔴 SHORT"} ${formatSymbol(this.symbol)} · A2 (H1 ${dL}d/${dS}d)`;
      sigLine = p.dir === "long"
        ? `Tín hiệu: vượt đỉnh đóng ${this.cfg.longEntryBars} nến H1 (${dL}d) tại ${fmtPrice(p.breakLevel)}`
        : `Tín hiệu: thủng đáy đóng ${this.cfg.shortEntryBars} nến H1 (${dS}d) tại ${fmtPrice(p.breakLevel)}`;
      exitLabel = p.dir === "long"
        ? `Thoát tự động: nến H1 đóng dưới MID ${dM}d (hiện ${fmtPrice(p.midLevel)}, chỉ dời lên)`
        : `Thoát tự động: Chandelier trail ${this.cfg.atrStopMult}×ATR (chỉ siết xuống)`;
    } else {
      header = `${p.dir === "long" ? "🟢 LONG" : "🔴 SHORT"} ${formatSymbol(this.symbol)} · H4 Trend T${this.cfg.longEntryBars}/${this.cfg.shortEntryBars}`;
      sigLine = p.dir === "long"
        ? `Tín hiệu: vượt đỉnh đóng ${this.cfg.longEntryBars} nến H4 (15d) tại ${fmtPrice(p.breakLevel)}`
        : `Tín hiệu: thủng đáy đóng ${this.cfg.shortEntryBars} nến H4 (30d) tại ${fmtPrice(p.breakLevel)}`;
      exitLabel = p.dir === "long"
        ? `Thoát tự động: nến H4 đóng dưới MID 20d (hiện ${fmtPrice(p.midLevel)}, chỉ dời lên)`
        : `Thoát tự động: Chandelier trail ${this.cfg.atrStopMult}×ATR (chỉ siết xuống)`;
    }

    const lines = [
      header,
      sigLine,
      `${p.editedEntry ? "LIMIT " : "Vào ~"}${fmtPrice(p.entry)} · SL cứng ${fmtPrice(p.stop)} (-${slPct.toFixed(2)}%${p.editedStop ? ", đã sửa tay" : ""})${tpStr}`,
      `Rủi ro: $${riskUsd}${p.auto ? " (1/2 — tự vào đêm)" : ""} · ~${sz.qty} ${asset} · ${sz.leverage}x (ký quỹ ~$${fmtPrice(sz.margin)})`,
      exitLabel,
      p.editedEntry
        ? `Lệnh chờ LIMIT ở entry bạn đặt, tự huỷ lúc ${formatTimeVn(p.expiresAt)} nếu chưa khớp`
        : `Hạn duyệt tới ${formatTimeVn(p.expiresAt)}`,
    ];
    if (statusLine) lines.push("", statusLine);
    return lines.join("\n");
  }

  private async sendProposalMessage(
    p: H4Proposal,
    candles: Candle[],
    statusLine?: string,
    buttons?: InlineButton[],
  ): Promise<{ msgId: number | null; hasPhoto: boolean }> {
    const caption = this.proposalCaption(p, statusLine);
    const riskUsd = this.riskUsdFor(p);
    const sz = this.calcSizing(p.entry, p.stop, riskUsd);
    const slPct = sz.stopPct * 100;
    const asset = this.symbolUpper.replace(/USDT$/i, "");
    const tpFoot = p.target != null && sz.riskPerUnit > 0
      ? ` | TP cố định ${fmtPrice(p.target)} (+${(Math.abs(p.target - p.entry) / sz.riskPerUnit).toFixed(2)}R)`
      : "";
    const entryFoot = `${p.editedEntry ? "LIMIT " : "Vào ~"}${fmtPrice(p.entry)}`;
    const sizingFoot = `Rủi ro $${riskUsd}${p.auto ? " (1/2 đêm)" : ""} · ~${sz.qty} ${asset} · ${sz.leverage}x (ký quỹ ~$${fmtPrice(sz.margin)})`;

    let chartInput: Parameters<typeof buildH4ChartSvg>[0];
    if (this.preset === "c7") {
      const h = (this.c7Cfg.m15BreakBars * 15) / 60;
      chartInput = {
        allCandles: candles,
        viewBars: 100,
        dir: p.dir,
        title: `${p.dir === "long" ? "LONG" : "SHORT"} ${formatSymbol(this.symbol)} · C7 (H1 7d/14d → M15 ${h}h)`,
        subtitle: `La bàn H1 thuận ${p.dir.toUpperCase()} · M15 đóng phá kênh ${this.c7Cfg.m15BreakBars} nến tại ${fmtPrice(p.breakLevel)} · ${formatTimeVn(p.createdAt)}`,
        entry: p.entry,
        stop: p.stop,
        target: p.target ?? null,
        breakLevel: p.breakLevel,
        midLevel: p.midLevel,
        midLabel: "H1 EXIT",
        longChannelBars: this.c7Cfg.m15BreakBars,
        shortChannelBars: this.c7Cfg.m15BreakBars,
        midChannelBars: 0,
        volLabel: "Volume M15",
        showHourOnAxis: true,
        signalTime: p.signalTime,
        footer: [
          `${entryFoot} | SL cứng ${fmtPrice(p.stop)} (-${slPct.toFixed(2)}%)${tpFoot} | ${sizingFoot}`,
          `Thoát tự động: đóng lệnh ngay khi sóng H1 (7d/14d, 4×ATR) kết thúc/đổi chiều | Mốc H1 hiện tại: ${p.midLevel > 0 ? fmtPrice(p.midLevel) : "—"}`,
        ],
      };
    } else if (this.preset === "h1") {
      const dL = Math.round(this.cfg.longEntryBars / 24);
      const dS = Math.round(this.cfg.shortEntryBars / 24);
      const dM = (this.cfg.longExitBars / 24).toFixed(1);
      chartInput = {
        allCandles: candles,
        viewBars: 140,
        dir: p.dir,
        title: `${p.dir === "long" ? "LONG" : "SHORT"} ${formatSymbol(this.symbol)} · A2 H1 TREND (${dL}d/${dS}d)`,
        subtitle: `Phá kênh đóng ${p.dir === "long" ? `${dL} ngày (${this.cfg.longEntryBars} H1)` : `${dS} ngày (${this.cfg.shortEntryBars} H1)`} tại ${fmtPrice(p.breakLevel)} · Nến đóng ${formatTimeVn(p.createdAt)}`,
        entry: p.entry,
        stop: p.stop,
        target: p.target ?? null,
        breakLevel: p.breakLevel,
        midLevel: p.midLevel,
        midLabel: `MID ${dM}d`,
        longChannelBars: this.cfg.longEntryBars,
        shortChannelBars: this.cfg.shortEntryBars,
        midChannelBars: this.cfg.longExitBars,
        volLabel: "Volume H1",
        showHourOnAxis: true,
        signalTime: p.signalTime,
        footer: [
          `${entryFoot} | SL cứng ${fmtPrice(p.stop)} (-${slPct.toFixed(2)}%)${tpFoot} | ${sizingFoot}`,
          p.dir === "long"
            ? `Thoát đuôi tự động: nến H1 đóng < MID ${dM}d (${fmtPrice(p.midLevel)}, chỉ dời lên) | Tối đa ${Math.round(this.cfg.maxHoldBars / 24)} ngày`
            : `Thoát đuôi tự động: Chandelier trail ${this.cfg.atrStopMult}×ATR (chỉ siết xuống) | Tối đa ${Math.round(this.cfg.maxHoldBars / 24)} ngày`,
        ],
      };
    } else {
      chartInput = {
        allCandles: candles,
        viewBars: 110,
        dir: p.dir,
        title: `${p.dir === "long" ? "LONG" : "SHORT"} ${formatSymbol(this.symbol)} · H4 TREND T${this.cfg.longEntryBars}/${this.cfg.shortEntryBars}`,
        subtitle: `Phá kênh đóng ${p.dir === "long" ? "15 ngày (90 H4)" : "30 ngày (180 H4)"} tại ${fmtPrice(p.breakLevel)} · Nến đóng ${formatTimeVn(p.createdAt)}`,
        entry: p.entry,
        stop: p.stop,
        target: p.target ?? null,
        breakLevel: p.breakLevel,
        midLevel: p.midLevel,
        midLabel: "MID 20d",
        longChannelBars: this.cfg.longEntryBars,
        shortChannelBars: this.cfg.shortEntryBars,
        midChannelBars: this.cfg.longExitBars,
        volLabel: "Volume H4",
        showHourOnAxis: false,
        signalTime: p.signalTime,
        footer: [
          `${entryFoot} | SL cứng ${fmtPrice(p.stop)} (-${slPct.toFixed(2)}%)${tpFoot} | ${sizingFoot}`,
          p.dir === "long"
            ? `Thoát đuôi tự động: nến H4 đóng < MID 20d (${fmtPrice(p.midLevel)}, chỉ dời lên) | Tối đa 60 ngày`
            : `Thoát đuôi tự động: Chandelier trail ${this.cfg.atrStopMult}×ATR (chỉ siết xuống) | Tối đa 60 ngày`,
        ],
      };
    }

    if (p.editedEntry) chartInput.entryLabel = "LIMIT";
    const svg = buildH4ChartSvg(chartInput);
    const png = renderPng(svg);
    if (png) {
      const msgId = await sendTelegramPhoto(this.tg, png, caption, buttons);
      return { msgId, hasPhoto: true };
    }
    if (buttons?.length) {
      const msgId = await sendTelegramButtons(this.tg, caption, buttons);
      return { msgId, hasPhoto: false };
    }
    await sendTelegram(this.tg, caption, undefined);
    return { msgId: null, hasPhoto: false };
  }

  private async updateProposalMsg(p: H4Proposal, statusLine: string, buttons?: InlineButton[]): Promise<void> {
    if (!p.messageId) return;
    const text = this.proposalCaption(p, statusLine);
    if (p.hasPhoto) await editTelegramCaption(this.tg, p.messageId, text, buttons);
    else await editTelegramText(this.tg, p.messageId, text);
  }

  private async expireProposal(p: H4Proposal, why?: string): Promise<void> {
    p.status = "expired";
    p.retryable = false;
    if (this.state.editingProposalId === p.id) this.state.editingProposalId = null;
    this.saveState();
    this.logJournal("expired", { id: p.id, dir: p.dir });
    await this.updateProposalMsg(p, `⌛ Hết hạn duyệt (${why ?? (p.editedEntry ? "quá 4 giờ" : this.preset === "c7" ? "quá 30 phút" : `đã sang nến ${this.tfTag} mới`)}).`);
  }

  async handleCallback(cb: TelegramCallback): Promise<void> {
    const m = /^h4:([yne]):(.+)$/.exec(cb.data);
    if (!m) {
      await answerTelegramCallback(this.tg, cb.id, "Nút không hợp lệ.");
      return;
    }
    const [, act, id] = m;
    if (act === "e") {
      const msg = await this.startEdit(id);
      await answerTelegramCallback(this.tg, cb.id, msg);
      return;
    }
    const msg = await this.decide(id, act === "y");
    await answerTelegramCallback(this.tg, cb.id, msg);
  }

  startEdit(id: string): Promise<string> {
    return this.serial(async () => {
      const p = this.state.proposal;
      if (!p || p.id !== id || (p.status !== "pending" && !(p.status === "failed" && p.retryable))) {
        return "Đề nghị không còn mở để sửa.";
      }
      this.state.editingProposalId = p.id;
      this.saveState();
      const risk = Math.abs(p.entry - p.stop);
      const exTp = p.dir === "long" ? p.entry + 3 * risk : p.entry - 3 * risk;
      const exEntry = p.dir === "long" ? p.entry - risk / 4 : p.entry + risk / 4;
      const curTp = p.target != null ? fmtPrice(p.target) : "chạy đuôi tự động";
      await sendTelegram(
        this.tg,
        [
          `✏️ Sửa giá cho ${formatSymbol(this.symbol)} ${p.dir.toUpperCase()} (${p.editedEntry ? "LIMIT " : "vào ~"}${fmtPrice(p.entry)} · SL ${fmtPrice(p.stop)} · TP ${curTp}).`,
          "Gõ một hoặc nhiều giá (sẽ tự tính lại volume & đòn bẩy), ví dụ:",
          `entry ${plainPrice(exEntry)}`,
          `entry ${plainPrice(exEntry)} sl ${plainPrice(p.stop)}`,
          `sl ${plainPrice(p.stop)} tp ${plainPrice(exTp)}`,
          `tp ${plainPrice(exTp)} (hoặc "tp 0" để bỏ TP cố định, chạy đuôi lại)`,
          "Sửa entry thì lệnh thành LIMIT ở giá đó, sống 4 giờ kể từ tín hiệu. Không gõ SL thì SL giữ nguyên giá cũ.",
          `Gõ "huy" để thôi.`,
        ].join("\n"),
        undefined,
      );
      return "Gõ giá mới vào chat.";
    });
  }

  cancelEdit(): Promise<void> {
    return this.serial(async () => {
      if (this.state.editingProposalId) {
        this.state.editingProposalId = null;
        this.saveState();
      }
    });
  }

  handleText(text: string): Promise<boolean> {
    return this.serial(async () => {
      const editId = this.state.editingProposalId;
      if (!editId) return false;
      const p = this.state.proposal;
      if (!p || p.id !== editId) {
        this.state.editingProposalId = null;
        this.saveState();
        return false;
      }
      const clean = text.trim().toLowerCase();
      if (/^(huỷ|hủy|huy|cancel)$/iu.test(clean)) {
        this.state.editingProposalId = null;
        this.saveState();
        await sendTelegram(this.tg, `Đã huỷ sửa giá cho ${formatSymbol(this.symbol)}.`, undefined);
        return true;
      }

      const clearTp = /(?:^|\s)(?:tp\s*[:=]?\s*(?:0|off|none|bo|bỏ)|(?:bo|bỏ)\s+tp)(?:\s|$)/iu.test(clean);
      const parsed = parseEditText(text);
      const bareNum = !parsed && !clearTp ? parsePrice(text) : null;
      const newEntry = parsed?.entry;
      const newStop = parsed?.stop ?? bareNum ?? undefined;
      const newTarget = clearTp ? null : parsed?.target;

      if (newEntry === undefined && newStop === undefined && newTarget === undefined) {
        await sendTelegram(this.tg, `Không hiểu giá "${text}". Ví dụ: entry ${plainPrice(p.entry)} sl ${plainPrice(p.stop)} tp ${plainPrice(p.dir === "long" ? p.entry * 1.05 : p.entry * 0.95)} — hoặc gõ "huy".`, undefined);
        return true;
      }

      const nextEntry = newEntry ?? p.entry;
      const nextStop = newStop ?? p.stop;
      const lastPx = this.cachedCandles[this.cachedCandles.length - 1]?.close ?? p.entry;
      if (newEntry !== undefined && Math.abs(newEntry - lastPx) / lastPx > MAX_EDIT_DEVIATION) {
        await sendTelegram(this.tg, `Entry ${fmtPrice(newEntry)} lệch ${((Math.abs(newEntry - lastPx) / lastPx) * 100).toFixed(0)}% so với giá hiện tại ${fmtPrice(lastPx)} — gõ nhầm? Gõ lại, hoặc gõ "huy".`, undefined);
        return true;
      }
      if (newEntry !== undefined || newStop !== undefined) {
        const validSide = p.dir === "long" ? nextStop < nextEntry : nextStop > nextEntry;
        const stopPct = Math.abs(nextEntry - nextStop) / nextEntry;
        if (!validSide || stopPct < this.minStopPct || stopPct > this.maxStopPct) {
          await sendTelegram(
            this.tg,
            `SL ${fmtPrice(nextStop)} không hợp lệ cho ${p.dir.toUpperCase()} (phải ${p.dir === "long" ? "<" : ">"} entry ${fmtPrice(nextEntry)} và cách từ ${(this.minStopPct * 100).toFixed(2)}% tới ${(this.maxStopPct * 100).toFixed(0)}%).`,
            undefined,
          );
          return true;
        }
        if (this.venue) {
          const filters = this.venue.getFilters(this.symbolUpper);
          const sz = this.calcSizing(nextEntry, nextStop, this.riskUsdFor(p));
          if (sz.qty < filters.minQty || sz.qty * nextEntry < filters.minNotional) {
            await sendTelegram(
              this.tg,
              `SL ${fmtPrice(nextStop)} quá xa: khối lượng tính lại chỉ ${sz.qty} (notional $${(sz.qty * nextEntry).toFixed(1)}) < tối thiểu của sàn.`,
              undefined,
            );
            return true;
          }
        }
      }

      const nextTarget = newTarget !== undefined ? newTarget : (p.target ?? null);
      if (nextTarget != null) {
        const validTpSide = p.dir === "long" ? nextTarget > nextEntry : nextTarget < nextEntry;
        const tpPct = Math.abs(nextTarget - nextEntry) / nextEntry;
        if (!validTpSide || tpPct < 0.001) {
          await sendTelegram(
            this.tg,
            `TP ${fmtPrice(nextTarget)} không hợp lệ cho ${p.dir.toUpperCase()} (phải ${p.dir === "long" ? ">" : "<"} entry ${fmtPrice(nextEntry)} ít nhất 0.10%).`,
            undefined,
          );
          return true;
        }
      }

      // Ảnh cũ còn ghi giá cũ → gỡ nút ở đó, kẻo bấm nhầm.
      if (this.cachedCandles.length > 0) await this.updateProposalMsg(p, "✏️ Đã sửa — xem ảnh mới bên dưới.");
      if (newEntry !== undefined) {
        p.entry = this.venue ? this.venue.roundPrice(this.symbolUpper, newEntry) : newEntry;
        p.editedEntry = true;
        p.expiresAt = Math.max(p.expiresAt, p.createdAt + LIMIT_LIFE_MS);
      }
      if (newStop !== undefined) {
        p.stop = nextStop;
        p.editedStop = true;
      }
      if (newTarget !== undefined) {
        p.target = nextTarget;
        p.editedTarget = nextTarget != null;
      }
      p.status = "pending";
      p.retryable = false;
      this.state.editingProposalId = null;
      if (this.cachedCandles.length > 0) {
        const crossed = p.editedEntry && (p.dir === "long" ? lastPx < p.entry : lastPx > p.entry);
        const { msgId, hasPhoto } = await this.sendProposalMessage(
          p,
          this.cachedCandles,
          crossed ? `⚠️ Giá hiện tại ${fmtPrice(lastPx)} đã qua mức LIMIT — đồng ý là khớp ngay ở giá thị trường.` : undefined,
          this.proposalButtons(p.id),
        );
        p.messageId = msgId;
        p.hasPhoto = hasPhoto;
      }
      this.saveState();
      return true;
    });
  }

  decide(id: string, approve: boolean): Promise<string> {
    return this.serial(async () => {
      const p = this.state.proposal;
      if (!p || p.id !== id) return "Không tìm thấy đề nghị này.";
      if (p.status !== "pending" && !(p.status === "failed" && p.retryable)) {
        return `Đề nghị đã ${p.status}.`;
      }
      if (this.state.editingProposalId === p.id) this.state.editingProposalId = null;

      if (!approve) {
        p.status = "rejected";
        p.retryable = false;
        this.saveState();
        this.logJournal("rejected", { id: p.id, dir: p.dir });
        await this.updateProposalMsg(p, "❌ Bạn đã bỏ qua đề nghị này.");
        return "Đã bỏ qua.";
      }

      if (this.now() >= p.expiresAt) {
        await this.expireProposal(p);
        return "Đề nghị đã hết hạn.";
      }
      if (this.venue && this.isTradingReady()) {
        await this.reconcileWithExchange();
      }
      await this.syncPeer();
      const stillBusy = this.state.position ? "đang có vị thế mở" : this.peerHolding();
      if (stillBusy) {
        const msg = `⚠️ Chưa vào vì ${stillBusy} trên ${this.symbolUpper}. Đóng/huỷ lệnh cũ trước rồi bấm ✅ lại.`;
        await sendTelegram(this.tg, msg, undefined);
        return msg;
      }
      if (!this.venue || !this.isTradingReady()) {
        p.status = "approved";
        p.note = "alert-only";
        this.saveState();
        this.logJournal("approved", { id: p.id, dir: p.dir, alertOnly: true });
        await this.updateProposalMsg(p, "✅ Đã duyệt (chế độ ALERT-ONLY — chưa nối sàn).");
        return "Đã ghi nhận (alert-only).";
      }

      const exec = await this.executeProposal(p);
      await this.updateProposalMsg(
        p,
        exec.statusLine,
        p.status === "failed" && p.retryable ? this.proposalButtons(p.id, true) : undefined,
      );
      return exec.reply;
    });
  }

  private failProposal(p: H4Proposal, reply: string, statusLine: string, retryable = false): { ok: boolean; reply: string; statusLine: string } {
    p.status = "failed";
    p.retryable = retryable;
    p.note = reply;
    this.saveState();
    return { ok: false, reply, statusLine };
  }

  /** Thực thi đặt lệnh lên sàn (dùng chung cho cả duyệt tay & tự vào đêm khuya 1/2 volume). Phải gọi trong `serial`. */
  private async executeProposal(p: H4Proposal): Promise<{ ok: boolean; reply: string; statusLine: string }> {
    const venue = this.venue!;
    const fail = (reply: string, statusLine: string, retryable = false) => this.failProposal(p, reply, statusLine, retryable);

    const peerBusy = this.peerHolding();
    if (peerBusy) {
      return fail(peerBusy, `⏸ Không vào: ${peerBusy} (một lệnh mỗi lúc trên cùng mã).`);
    }

    // Kiểm tra vị thế lạ trên sàn (tránh đè lệnh của bot khác)
    let exPos;
    try {
      exPos = await venue.getPosition(this.symbolUpper);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return fail("Lỗi sàn — bấm Thử lại.", `⚠️ Lỗi đọc vị thế sàn: ${msg}`, true);
    }
    if (Math.abs(exPos.positionAmt) > 1e-12) {
      this.state.foreignLocked = true;
      return fail("Sàn đang có vị thế lạ.", "⚠️ Sàn đang có vị thế lạ — từ chối mở để không đè lệnh.");
    }

    const refPrice = exPos.markPrice > 0 ? exPos.markPrice : p.entry;
    if (p.dir === "long" ? refPrice <= p.stop : refPrice >= p.stop) {
      return fail("Giá đã vượt SL.", `❌ Giá hiện tại (${fmtPrice(refPrice)}) đã vượt SL (${fmtPrice(p.stop)}) — huỷ.`);
    }
    if (p.target != null && (p.dir === "long" ? refPrice >= p.target : refPrice <= p.target)) {
      return fail("Giá đã vượt TP.", `❌ Giá hiện tại (${fmtPrice(refPrice)}) đã vượt TP (${fmtPrice(p.target)}) — huỷ.`);
    }

    const filters = venue.getFilters(this.symbolUpper);
    const roundedStop = venue.roundPrice(this.symbolUpper, p.stop);
    const targetRiskUsd = this.riskUsdFor(p);
    const plannedEntry = p.editedEntry ? p.entry : refPrice;
    const sz = this.calcSizing(plannedEntry, roundedStop, targetRiskUsd);
    if (!(sz.riskPerUnit > 0)) {
      return fail("Khoảng SL bằng 0.", "❌ Khoảng SL bằng 0.");
    }

    const qty = sz.qty;
    const notional = qty * plannedEntry;
    if (qty < filters.minQty || notional < filters.minNotional) {
      return fail(
        "Khối lượng dưới mức tối thiểu của sàn.",
        `❌ Khối lượng quá nhỏ (${qty} < min ${filters.minQty} hoặc notional $${notional.toFixed(1)} < $${filters.minNotional}). Tăng H4_TREND_RISK_USD.`,
      );
    }

    const leverage = sz.leverage;
    const margin = notional / leverage;
    try {
      const eq = await venue.getEquity();
      if (margin > eq.available * 0.95) {
        return fail(
          "Không đủ margin khả dụng.",
          `⚠️ Cần ký quỹ $${margin.toFixed(2)} (${leverage}x) > khả dụng $${eq.available.toFixed(2)}.`,
          true,
        );
      }
      await venue.setLeverage(this.symbolUpper, leverage);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return fail("Lỗi đặt đòn bẩy — bấm Thử lại.", `⚠️ Lỗi kiểm tra số dư / đòn bẩy: ${msg}`, true);
    }

    if (p.editedEntry) return this.placeLimit(p, qty, leverage);

    const openSide = p.dir === "long" ? "BUY" : "SELL";
    let fillPrice = refPrice;
    let fillQty = qty;
    try {
      const ord = await venue.marketOrder(this.symbolUpper, openSide, qty, `trin_${this.preset}_${p.id}`.slice(0, 36));
      if (ord.avgPrice > 0) fillPrice = ord.avgPrice;
      if (ord.executedQty > 0) fillQty = ord.executedQty;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logJournal("error", { id: p.id, action: "marketOrder", msg });
      return fail("Đặt lệnh lỗi — bấm Thử lại.", `⚠️ Đặt lệnh thị trường lỗi: ${msg}`, true);
    }
    return this.openFilled(p, fillQty, fillPrice, leverage);
  }

  /** Đặt LIMIT ở entry bạn sửa. `working` được lưu TRƯỚC khi gửi để không bao giờ có LIMIT khớp mà không ai đặt SL. */
  private async placeLimit(p: H4Proposal, qty: number, leverage: number): Promise<{ ok: boolean; reply: string; statusLine: string }> {
    const placedAt = this.now();
    const w: H4Working = {
      clientId: `trlm_${this.preset}_${p.id}_${placedAt.toString(36)}`.slice(0, 36),
      qty, price: p.entry, leverage, placedAt, expiresAt: p.expiresAt,
    };
    this.state.working = w;
    p.status = "approved";
    p.retryable = false;
    this.saveState();
    try {
      await this.venue!.limitOrder(this.symbolUpper, p.dir === "long" ? "BUY" : "SELL", qty, w.price, w.clientId, Math.max(w.expiresAt, placedAt + GTD_MIN_MS));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logJournal("error", { id: p.id, action: "limitOrder", msg });
      if (orderRejected(err)) {
        this.state.working = null;
        return this.failProposal(p, "Đặt LIMIT lỗi — bấm Thử lại.", `⚠️ Đặt LIMIT lỗi: ${msg}`, true);
      }
      // Chưa biết lệnh đã lên sàn hay chưa → giữ `working`, các lượt sau tra theo clientId.
      return {
        ok: true,
        reply: "Sàn chưa trả lời — bot đang kiểm tra LIMIT.",
        statusLine: `⏳ Gửi LIMIT nhưng sàn chưa trả lời (${msg}) — bot tự kiểm tra, không lên được sàn sẽ báo bạn.`,
      };
    }
    this.logJournal("limit-placed", { id: p.id, dir: p.dir, qty, price: w.price, stop: p.stop, leverage, expiresAt: w.expiresAt });

    // Giá đã qua mức LIMIT thì khớp ngay → đặt SL luôn, không đợi lượt sau.
    const done = await this.settleWorking().catch(() => null);
    if (done) return { ok: this.state.position != null, reply: done.split("\n")[0], statusLine: done };
    return {
      ok: true,
      reply: `Đã đặt LIMIT ${p.dir.toUpperCase()} @ ${fmtPrice(w.price)}`,
      statusLine: `✅ Đã đặt LIMIT ${p.dir.toUpperCase()} ${qty} @ ${fmtPrice(w.price)} (${leverage}x, ký quỹ ~$${fmtPrice((qty * w.price) / leverage)}) · khớp là bot đặt SL ${fmtPrice(p.stop)} · tự huỷ lúc ${formatTimeVn(w.expiresAt)} nếu chưa khớp. Muốn bỏ sớm: huỷ trên Binance.`,
    };
  }

  /** Theo dõi LIMIT mỗi lượt, báo Telegram khi nó có kết cục. `cancelWhy` = rút lệnh vì lý do này. */
  private async manageWorking(cancelWhy?: string): Promise<void> {
    const p = this.state.proposal;
    if (!this.state.working || !p || !this.venue || !this.isTradingReady()) return;
    const line = await this.settleWorking(cancelWhy);
    if (!line) return;
    await sendTelegram(this.tg, `📈 ${this.label} ${formatSymbol(this.symbol)}\n${line}`, undefined);
    await this.updateProposalMsg(p, line, p.status === "failed" && p.retryable ? this.proposalButtons(p.id, true) : undefined);
  }

  /**
   * Hỏi sàn LIMIT đang chờ ra sao. Trả dòng kết quả khi nó đã xong (khớp / huỷ / không lên sàn), null khi còn chờ.
   * Mới khớp một phần → huỷ phần còn lại rồi đặt SL cho phần đã khớp, không để nó trần SL chờ khớp nốt.
   */
  private async settleWorking(cancelWhy?: string): Promise<string | null> {
    const venue = this.venue!;
    const w = this.state.working!;
    const p = this.state.proposal!;
    let why = cancelWhy ?? (this.now() >= w.expiresAt ? "hết hạn, giá chưa về tới" : undefined);
    let ord = await venue.getOrderByClientId(this.symbolUpper, w.clientId);
    if (ord && (ord.status === "PARTIALLY_FILLED" || (ord.status === "NEW" && why))) {
      await venue.cancelOrder(this.symbolUpper, ord.orderId);
      ord = await venue.getOrderByClientId(this.symbolUpper, w.clientId) ?? ord;
    }
    if (ord ? ord.status === "NEW" || ord.status === "PARTIALLY_FILLED" : this.now() - w.placedAt < LIMIT_LOOKUP_GRACE_MS) return null;

    if (ord && ord.executedQty > 0) {
      const { statusLine } = await this.openFilled(p, ord.executedQty, ord.avgPrice || w.price, w.leverage);
      return `📥 LIMIT ĐÃ KHỚP${ord.executedQty < w.qty ? ` MỘT PHẦN (${ord.executedQty}/${w.qty}, phần còn lại đã huỷ)` : ""}\n${statusLine}`;
    }

    if (ord?.status === "EXPIRED") why ??= "hết hạn, giá chưa về tới"; // sàn tự huỷ trước đồng hồ của bot vài giây
    const lost = !ord && !why;
    const line = lost
      ? "⚠️ LIMIT không lên được sàn (mất mạng lúc gửi) — bấm Thử lại."
      : why
        ? `⌛ Đã huỷ LIMIT ${fmtPrice(w.price)}: ${why}.`
        : `ℹ️ LIMIT ${fmtPrice(w.price)} đã bị huỷ ngoài bot.`;
    this.state.working = null;
    p.status = lost ? "failed" : "expired";
    p.retryable = lost;
    p.note = line;
    this.saveState();
    this.logJournal("limit-expired", { id: p.id, dir: p.dir, price: w.price, why: lost ? "không lên được sàn" : why ?? "huỷ ngoài bot" });
    return line;
  }

  /** Vừa có vị thế (MARKET hoặc LIMIT khớp): đặt SL cứng, TP nếu có, rồi ghi nhận vị thế. Phải gọi trong `serial`. */
  private async openFilled(p: H4Proposal, fillQty: number, fillPrice: number, leverage: number): Promise<{ ok: boolean; reply: string; statusLine: string }> {
    const venue = this.venue!;
    const closeSide = p.dir === "long" ? "SELL" : "BUY";
    const roundedStop = venue.roundPrice(this.symbolUpper, p.stop);

    // Đặt SL cứng ngay lập tức; nếu lỗi → đóng khẩn cấp ngay (không bao giờ để vị thế trần!)
    let stopAlgoId: number;
    try {
      stopAlgoId = await venue.stopMarketClose(this.symbolUpper, closeSide, roundedStop, `trsl_${this.preset}_${p.id}`.slice(0, 36));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[${this.label} ${this.symbolUpper}] đặt SL cứng lỗi, ĐÓNG KHẨN CẤP:`, msg);
      let closedOk = false;
      try {
        await venue.marketClose(this.symbolUpper, closeSide, fillQty);
        closedOk = true;
      } catch (closeErr) {
        console.error(`[${this.label} ${this.symbolUpper}] ĐÓNG KHẨN CẤP THẤT BẠI:`, closeErr);
      }
      this.logJournal("error", { id: p.id, action: "emergency-close", slError: msg, closedOk });
      this.state.working = null;
      return this.failProposal(
        p,
        "Đặt SL lỗi — đã xử lý khẩn cấp.",
        closedOk
          ? `🚨 Đặt SL lỗi (${msg}) → ĐÃ ĐÓNG KHẨN CẤP vị thế an toàn.`
          : `🚨🚨 KHẨN CẤP: đặt SL lỗi VÀ đóng khẩn cấp thất bại! Kiểm tra Binance ngay!`,
      );
    }

    // Đặt TP cố định nếu bạn đã tự đặt khi duyệt (lỗi TP không đóng khẩn cấp vì đã có SL cứng bảo vệ).
    let tpAlgoId: number | null = null;
    let roundedTp: number | null = null;
    let tpNote = "";
    if (p.target != null) {
      const candTp = venue.roundPrice(this.symbolUpper, p.target);
      if (p.dir === "long" ? candTp > fillPrice : candTp < fillPrice) {
        try {
          tpAlgoId = await venue.takeProfitMarketClose(this.symbolUpper, closeSide, candTp, `trtp_${this.preset}_${p.id}`.slice(0, 36));
          roundedTp = candTp;
          tpNote = ` · TP cố định ${fmtPrice(candTp)}`;
        } catch (err) {
          tpNote = ` · ⚠️ đặt TP lỗi (${err instanceof Error ? err.message : String(err)})`;
        }
      } else {
        tpNote = ` · ⚠️ giá khớp ${fmtPrice(fillPrice)} đã vượt TP ${fmtPrice(candTp)}`;
      }
    }

    p.status = "approved";
    p.retryable = false;
    const realRiskUsd = Math.abs(fillPrice - roundedStop) * fillQty;
    // LIMIT khớp sau nến tín hiệu → chỉ chấm các nến từ lúc khớp, không tính ngược những nến còn đang chờ.
    const fromLimit = this.state.working != null;
    const entryBarTime = fromLimit ? this.state.lastClosedBarTime : p.signalTime;
    this.state.working = null;
    this.state.position = {
      proposalId: p.id,
      dir: p.dir,
      qty: fillQty,
      entry: fillPrice,
      initialStop: roundedStop,
      stopNow: roundedStop,
      stopAlgoId,
      target: roundedTp,
      tpAlgoId,
      riskUsd: realRiskUsd,
      autoNight: Boolean(p.auto),
      entryBarTime,
      openedAt: this.now(),
      peak: fromLimit ? fillPrice : p.dir === "long" ? Math.max(p.signalPeak, fillPrice) : Math.min(p.signalPeak, fillPrice),
      ratchetMid: p.midLevel,
      barsHeld: 0,
      lastEvaluatedBarTime: entryBarTime,
    };
    this.saveState();

    this.logJournal("opened", {
      id: p.id,
      dir: p.dir,
      entry: fillPrice,
      stop: roundedStop,
      target: roundedTp,
      qty: fillQty,
      leverage,
      riskUsd: Number(realRiskUsd.toFixed(2)),
      auto: Boolean(p.auto),
      ratchetMid: p.midLevel,
    });

    const statusLine = `✅ ĐÃ KHỚP ${p.dir.toUpperCase()} ${fillQty} @ ${fmtPrice(fillPrice)} (${leverage}x, ký quỹ ~$${fmtPrice((fillQty * fillPrice) / leverage)}) · SL cứng ${fmtPrice(roundedStop)}${tpNote} · Rủi ro ~$${realRiskUsd.toFixed(2)}`;
    return { ok: true, reply: `Đã vào ${p.dir.toUpperCase()} @ ${fmtPrice(fillPrice)}`, statusLine };
  }

  statusText(): string {
    const cfgLabel = this.preset === "c7"
      ? `C7 H1(7d/14d)→M15(${this.c7Cfg.m15BreakBars}n)`
      : `${this.tfTag} T${this.cfg.longEntryBars}/${this.cfg.shortEntryBars}, exit ${this.cfg.longExitBars}`;
    const head = `📈 ${this.label} ${formatSymbol(this.symbol)} (${cfgLabel})`;
    if (this.state.foreignLocked) {
      return `${head}\n⚠️ Đang khoá vì có vị thế lạ trên sàn.`;
    }
    if (this.state.position) {
      const pos = this.state.position;
      const lastPx = this.cachedCandles[this.cachedCandles.length - 1]?.close ?? pos.entry;
      const risk = Math.abs(pos.entry - pos.initialStop);
      const curR = risk > 0 ? (pos.dir === "long" ? lastPx - pos.entry : pos.entry - lastPx) / risk : 0;
      const trailInfo = this.preset === "c7"
        ? `Thoát theo sóng H1 (mốc H1: ${pos.ratchetMid > 0 ? fmtPrice(pos.ratchetMid) : "—"})`
        : pos.dir === "long"
          ? `MID thoát: ${fmtPrice(pos.ratchetMid)} (chỉ dời lên)`
          : `Chandelier SL: ${fmtPrice(pos.stopNow)} (đáy ${fmtPrice(pos.peak)})`;
      return [
        head,
        `Vị thế: ${pos.dir.toUpperCase()} ${pos.qty} @ ${fmtPrice(pos.entry)} (hiện ${curR >= 0 ? "+" : ""}${curR.toFixed(2)}R${pos.autoNight ? " · tự vào đêm 1/2 vol" : ""})`,
        `SL sàn: ${fmtPrice(pos.stopNow)}${pos.target != null ? ` · TP cố định: ${fmtPrice(pos.target)}` : ""} · ${trailInfo}`,
        `Đã giữ: ${pos.barsHeld}/${this.maxHoldBars} nến ${this.tfTag}`,
      ].join("\n");
    }
    if (this.state.working && this.state.proposal) {
      const { working: w, proposal: p } = this.state;
      return `${head}\n⏳ LIMIT đang chờ khớp: ${p.dir.toUpperCase()} ${w.qty} @ ${fmtPrice(w.price)} (${w.leverage}x) · SL ${fmtPrice(p.stop)}${p.target != null ? ` · TP ${fmtPrice(p.target)}` : ""} (tự huỷ ${formatTimeVn(w.expiresAt)})`;
    }
    if (this.state.proposal && this.state.proposal.status === "pending") {
      const p = this.state.proposal;
      return `${head}\n⏳ Đang chờ duyệt: ${p.dir.toUpperCase()} ${p.editedEntry ? "LIMIT " : "~"}${fmtPrice(p.entry)} · SL ${fmtPrice(p.stop)}${p.target != null ? ` · TP ${fmtPrice(p.target)}` : ""} (hạn ${formatTimeVn(p.expiresAt)})`;
    }
    const peerBusy = this.peerHolding();
    if (peerBusy) return `${head}\n⏸ Tạm nhường slot: ${peerBusy}.`;
    return `${head}\nTrạng thái: Đang canh nến ${this.tfTag} đóng (chưa có lệnh).`;
  }
}
