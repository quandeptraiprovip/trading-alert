/**
 * fxdream-live.ts — FX Dream (key-volume.ts) chạy THẬT trên Binance Futures, CÓ HỎI Ý trước khi vào.
 *
 * Luồng (user 04/10/26):
 *   1. Mỗi nến M15 đóng: chạy engine trên cửa sổ nến gần nhất, lấy tín hiệu Ở ĐÚNG nến vừa đóng.
 *      Hai loại: vào ở GIÁ ĐÓNG (trap, key + cụm) và LỆNH CHỜ ở mép order block (nhánh quét,
 *      nhánh đỉnh thấp dần). SL/TP/cửa vào lệnh tính bằng `resolveEntryLevels` — đúng hàm backtest.
 *   2. Gửi ẢNH + ba nút ✅/✏️/❌. Bạn bấm ✅ thì mới đặt lệnh. ✏️ cho gõ giá entry/SL/TP mới
 *      (sửa entry của lệnh vào ở giá đóng thì thành LIMIT), bot vẽ lại ảnh rồi hỏi lại.
 *        · Vào ở giá đóng: chỉ trong 15 phút sau khi nến đóng, giá chưa vượt SL/TP (user 07/10/26: bỏ trần
 *          lệch 0,3R). Khối lượng + đòn bẩy tính lại theo khoảng SL từ giá thật, rủi ro vẫn giữ `riskUsd`.
 *        · Lệnh chờ: đồng ý lúc nào cũng được trong thời gian sống của lệnh chờ (16 nến), giá chưa
 *          vượt SL/TP thì đặt LIMIT ở mép.
 *      00:00–06:00 (giờ VN, tính theo lúc nến tín hiệu đóng): TỰ VÀO, không hỏi, rồi báo.
 *   3. Khớp xong: SL (STOP_MARKET closePosition), TP ở mục tiêu (closePosition), chốt 33% ở +1R
 *      (reduceOnly) nếu mục tiêu xa hơn 1R. Chốt 33% khớp thì dời SL về giá vào.
 *      Sau đó mỗi lần dời SL trailing theo swing M15 đều HỎI Ý (✅/✏️/❌), 15 phút không trả lời
 *      thì tự dời; 00:00–06:00 dời ngay không hỏi (user 18/10/26).
 *   4. Rủi ro cố định `riskUsd` mỗi lệnh bạn duyệt; lệnh TỰ VÀO ban đêm chỉ một nửa. Một lệnh mỗi lúc: đang có vị thế hoặc lệnh chờ thì tín
 *      hiệu mới chỉ báo chữ.
 *
 * AN TOÀN:
 *   · Không bao giờ để vị thế trần: đặt SL lỗi → đóng khẩn cấp.
 *   · Không replay nến cũ khi khởi động — chỉ xét tín hiệu ở nến đóng SAU lúc bot chạy.
 *   · Trên sàn có vị thế/lệnh của mã mà state không biết (vd Turtle cũ) → KHOÁ, báo, không đụng tới.
 *
 * Nhiều mã (user 06/10/26: thêm vàng XAUUSDT): mỗi mã một instance, state/journal riêng
 * (`stateName`), id đề nghị mang tiền tố mã (`owns`). Vàng bỏ nến lúc thị trường thật đóng cửa
 * (`marketClosed`) và giờ đầu sau khi mở lại luôn hỏi ý.
 */

import fs from "fs";
import path from "path";
import axios from "axios";
import { atomicWriteFileSync } from "./atomic-file";
import { TF_MS, findSwings } from "./types";
import type { Candle } from "./types";
import type { NewOrderResult, OrderSide, PositionRisk, SymbolFilters, UserTrade } from "./binance-futures";
import {
  keyVolumeParamsFor,
  KeyVolumeEntryPlan,
  KeyVolumeParams,
  atrSeriesForward,
  isKeyVolumeLevelActive,
  resolveEntryLevels,
  runKeyVolumeCandidates,
} from "./key-volume";
import {
  InlineButton,
  TelegramCallback,
  TelegramConfig,
  answerTelegramCallback,
  editTelegramCaption,
  editTelegramText,
  sendTelegram,
  sendTelegramButtons,
  sendTelegramPhoto,
} from "./telegram";
import { buildProposalSvg, renderPng, ProposalMark } from "./fxdream-image";
import {
  CopilotContext,
  evaluateCopilotContext,
  formatCopilotCaptionLines,
  formatCopilotFooterLine,
  MacroBias,
  positiveStopPrice,
} from "./fxdream-context";
import {
  ActiveEventKey,
  buildMegaEventCalendar,
  detectEventKeyAtLatest,
  EVENT_KEY_CONFIG,
  EventKeyParams,
  EventKeySignal,
  MegaEvent,
  MegaEventType,
} from "./fxdream-event-key";

export type { MacroBias } from "./fxdream-context";
export type FxBranch = KeyVolumeEntryPlan["branch"] | "event-key";

/** Phần BinanceFutures mà module dùng — test thay bằng sàn giả. */
export interface FxVenue {
  getFilters(symbol: string): SymbolFilters;
  roundQty(symbol: string, qty: number): number;
  roundPrice(symbol: string, price: number): number;
  getEquity(): Promise<{ walletBalance: number; available: number }>;
  getPosition(symbol: string): Promise<PositionRisk>;
  setLeverage(symbol: string, leverage: number): Promise<void>;
  marketOrder(symbol: string, side: OrderSide, qty: number, clientId?: string): Promise<NewOrderResult>;
  marketClose(symbol: string, side: OrderSide, qty: number, clientId?: string): Promise<NewOrderResult>;
  limitOrder(symbol: string, side: OrderSide, qty: number, price: number, clientId?: string, goodTillMs?: number): Promise<NewOrderResult>;
  getOrder(symbol: string, orderId: number): Promise<NewOrderResult>;
  getOrderByClientId(symbol: string, clientId: string): Promise<NewOrderResult | null>;
  cancelOrder(symbol: string, orderId: number): Promise<void>;
  stopMarketClose(symbol: string, side: OrderSide, stopPrice: number, clientId?: string): Promise<number>;
  takeProfitMarketClose(symbol: string, side: OrderSide, stopPrice: number, clientId?: string): Promise<number>;
  takeProfitMarketReduce(symbol: string, side: OrderSide, stopPrice: number, qty: number, clientId?: string): Promise<number>;
  cancelAlgoOrder(algoId: number): Promise<void>;
  cancelAllOpenOrders(symbol: string): Promise<void>;
  cancelAllAlgoOpenOrders(symbol: string): Promise<void>;
  getOpenOrders(symbol: string): Promise<any[]>;
  getOpenAlgoOrders(symbol: string): Promise<any[]>;
  getUserTrades(symbol: string, startTime: number, limit?: number): Promise<UserTrade[]>;
}

type Dir = "long" | "short";
type Kind = "market" | "limit";
type ProposalStatus = "pending" | "approved" | "rejected" | "expired" | "failed" | "skipped";

export interface FxProposal {
  id: string;
  planId: string;
  kind: Kind;
  dir: Dir;
  branch: FxBranch;
  keyPrice: number | null;
  entry: number;
  stop: number;
  target: number;
  /** Giá chốt một phần (null nếu mục tiêu ngắn hơn mốc chốt hoặc là nhánh EventKey Fixed 3R). */
  partial: number | null;
  /** Lúc nến tín hiệu ĐÓNG. */
  createdAt: number;
  expiresAt: number;
  auto: boolean;
  messageId: number | null;
  status: ProposalStatus;
  note?: string;
  /** Giá bạn đã sửa tay trước khi duyệt. */
  edited?: ("entry" | "sl" | "tp")[];
  /** Thất bại vì sàn báo lỗi (không phải vì luật) — còn hạn thì được bấm 🔁 Thử lại. */
  retryable?: boolean;
  /** Thẻ bối cảnh khách quan FX Dream (Chuỗi Daily #39, Mother Bar #46, độ tươi Key #35, Biên độ #36, SL 2× #18). */
  copilot?: CopilotContext;
  /** Thông tin tin MEGA nếu tín hiệu thuộc nhánh `event-key` (FOMC/CPI/NFP). */
  eventMeta?: {
    type: MegaEventType;
    eventTime: number;
    eventBarTime: number;
    zoneLow: number;
    zoneHigh: number;
    touchNumber: number;
  };
}

interface FxWorking {
  proposalId: string;
  orderId: number;
  dir: Dir;
  qty: number;
  edge: number;
  stop: number;
  target: number;
  partial: number | null;
  expiresAt: number;
  placedAt: number;
  riskUsd: number;
  keyPrice?: number | null;
}

/** Cảnh báo quản trị lệnh chủ động (#37 / RBkUWzoStvg): cắt sớm đóng qua Key, nhây 6 nến, nhắc 22h30 trước khi ngủ. */
interface FxMgmtAsk {
  id: string;
  kind: "early-cut" | "nhay" | "sleep";
  text: string;
  posSl: number | null;
  messageId: number | null;
}

/** Ghi nhận đối chứng Shadow Outcome cho /stats: so sánh lệnh bạn duyệt ✅ vs bạn bỏ ❌ vs tự vào đêm vs cắt sớm. */
export interface FxShadow {
  id: string;
  kind: "approved" | "auto-night" | "rejected" | "expired" | "bias-skip" | "early-cut";
  dir: Dir;
  entry: number;
  stop: number;
  target: number;
  openedAt: number;
  alignedDaily: boolean | null;
  keyTouchCount: number | null;
  isNight: boolean;
  /** R thực tế (có ở approved / auto-night / early-cut). */
  actualR: number | null;
  /** R giả lập nếu giữ nguyên tới SL/TP gốc (để chấm độ chuẩn mắt duyệt & số R tiết kiệm khi cắt sớm). */
  shadowR: number | null;
  done: boolean;
  /** Chỉ mô phỏng shadow trên các nến M15 có openTime > simFromBarTime (zero-lookahead). */
  simFromBarTime: number;
}

interface FxPosition {
  proposalId: string;
  dir: Dir;
  qty: number;
  entry: number;
  stop: number;
  /** SL ĐANG đặt trên sàn (= stop, hoặc SL dương sau khi chốt một phần / tạo LL1-HH1). */
  slNow: number;
  target: number;
  partial: number | null;
  partialQty: number;
  partialDone: boolean;
  slAlgoId: number | null;
  openedAt: number;
  riskUsd: number;
  branch: FxBranch;
  /** Mốc Key của lệnh (nếu có) — dùng cho cảnh báo cắt sớm khi nến đóng ngược qua Key (RBkUWzoStvg). */
  keyPrice?: number | null;
  /** Cực trị 8 nến M15 trước entry để phát hiện HH1/LL1 đầu tiên cho tự dời SL Dương (#37). */
  structureRef?: number | null;
  /** Đã khoá SL dương (qua HH1/LL1 hoặc qua nút 22:30). */
  slDuongLocked?: boolean;
  /** Mốc mở nến M15 lúc mở vị thế & thống kê theo dõi chống nhây (#37). */
  openedBarTime?: number;
  barsSinceOpen?: number;
  maxFavorableR?: number;
  earlyCutAlerted?: boolean;
  nhayAlerted?: boolean;
  sleepAlertDate?: string;
  mgmtAsk?: FxMgmtAsk | null;
  /** Đề nghị dời SL trailing đang chờ bạn trả lời. */
  trailAsk?: FxTrailAsk | null;
  /** Lúc mở nến swing trailing gần nhất đã xét — mỗi swing chỉ hỏi một lần, như backtest. */
  trailSwingTime?: number;
}

/**
 * Dời SL trailing phải hỏi ý (user 18/10/26): ✅ dời / ✏️ gõ SL khác / ❌ giữ SL cũ;
 * tới `expiresAt` chưa trả lời thì bot tự dời. 00:00–06:00 thì dời ngay, không hỏi.
 */
interface FxTrailAsk {
  id: string;
  price: number;
  swingPrice: number;
  expiresAt: number;
  messageId: number | null;
}

interface FxState {
  lastBarTime: number;
  /** Công tắc định hướng vĩ mô/tuần do bạn đặt qua /bias (mặc định "both" = giữ nguyên 2 chiều). */
  bias?: MacroBias;
  /** Siết riêng lệnh tự vào ban đêm 00:00–06:00: chỉ tự vào khi thuận/trung tính Daily & Key Phát 1–2 (/night strict|all). */
  nightStrict?: boolean;
  /** Tự khoá SL Dương ngay khi giá phá tạo cấu trúc HH1/LL1 đầu tiên + lãi ≥0,5R (#37; /slduong on|off). */
  autoSlDuongLl1?: boolean;
  /** Đề nghị đang chờ bạn gõ giá mới sau khi bấm ✏️ Sửa. */
  editingId?: string | null;
  proposals: FxProposal[];
  /** Lịch sử đối chứng Shadow Outcome cho /stats (tối đa 200 bản ghi gần nhất). */
  shadows?: FxShadow[];
  working: FxWorking | null;
  position: FxPosition | null;
}

export interface FxDreamLiveOptions {
  symbol: string;
  venue: FxVenue | null;
  telegram: TelegramConfig;
  riskUsd: number;
  /** Trần đòn bẩy; mỗi lệnh tự chọn đòn bẩy ≤ trần này theo khoảng SL — xem `pickLeverage`. */
  maxLeverage: number;
  dataDir: string;
  isTradingReady: () => boolean;
  params?: KeyVolumeParams;
  now?: () => number;
  /** Nến M15 ĐÃ ĐÓNG gần nhất, cũ → mới. Mặc định gọi fapi public. */
  fetchClosed?: (bars: number) => Promise<Candle[]>;
  /** Tiền tố file state/journal. Mặc định "fxdream" (tên file cũ của BTC). */
  stateName?: string;
  /** true nếu nến mở lúc `ms` rơi vào giờ thị trường đóng cửa — nến đó bị bỏ. Mặc định: không bao giờ. */
  marketClosed?: (ms: number) => boolean;
  /** Đệm SL dương (#37) cộng thêm vào giá vào để bù phí 2 chiều + "tô phở" (mặc định 0,18%). */
  positiveStopBufferFrac?: number;
  /** Mặc định bật lọc chặt ban đêm (/night strict) nếu state chưa đặt (bot live: true; test cũ: false). */
  nightStrictDefault?: boolean;
  /** Mặc định bật tự khoá SL Dương ở LL1/HH1 (#37) nếu state chưa đặt (bot live: true; test cũ: false). */
  autoSlDuongLl1Default?: boolean;
  /** Bật nhánh thứ 5 `🔥 Event Key (FOMC/CPI/NFP)` đã qua kiểm định 8 cổng (mặc định true). */
  enableEventKeyBranch?: boolean;
  /** Tham số cho nhánh Event Key (mặc định EVENT_KEY_CONFIG). */
  eventKeyParams?: EventKeyParams;
  /** Sự kiện FOMC/CPI/NFP bổ sung (dùng cho test hoặc bổ sung thủ công). */
  extraEvents?: MegaEvent[];
  /** Kiểm tra bot chạy chung tài khoản (vd Trend C7) có đang giữ vị thế/lệnh trên cùng mã không. */
  peerHolding?: () => string | null;
  /** Đồng bộ lại trạng thái bot chạy chung với sàn trước khi thực thi (vd sau khi bạn tự đóng lệnh cũ). */
  syncPeer?: () => Promise<void>;
}

const M15 = TF_MS["15m"];
const WINDOW_BARS = 45 * 96 + 600;
const MARKET_APPROVAL_MS = 15 * 60_000;
/** Chờ bạn trả lời đề nghị dời SL trailing; hết giờ thì bot tự dời. Bấm ✏️ Sửa thì tính lại từ lúc bấm. */
const TRAIL_CONFIRM_MS = 15 * 60_000;
/** Giá sửa tay lệch quá mức này so với giá hiện tại thì coi là gõ nhầm (vd thừa/thiếu một chữ số). */
export const MAX_EDIT_DEVIATION = 0.2;
/** Sau khi thị trường mở lại, tín hiệu trong khoảng này luôn hỏi ý (không tự vào ban đêm). */
const REOPEN_ASK_MS = 60 * 60_000;
const PARTIAL_FRACTION = 0.33;
/** Đệm SL dương mặc định: 0,18% ≈ phí taker 2 chiều Binance (0,10–0,14%) + đệm nhỏ (#37). */
const DEFAULT_POSITIVE_STOP_BUFFER = 0.0018;
/** Số nến M15 chưa chạy >= 0.5R mà đóng âm thì bắn cảnh báo "nhây" (#37). */
const NHAY_BARS = 6;
/** Giá thanh lý phải cách entry ít nhất gấp này lần khoảng SL, để SL luôn chạm trước thanh lý. */
const LIQ_BUFFER = 1.5;
/** Phần ký quỹ duy trì + phí bị trừ khỏi khoảng thanh lý (ISOLATED ≈ 1/đòn bẩy − tỉ lệ này); để rộng cho chắc. */
const MAINT_MARGIN = 0.01;

const BRANCH_LABEL: Record<FxBranch, string> = {
  "sweep-reclaim": "Quét thanh khoản (không dùng key)",
  "volume-reversal": "Key + cụm nến đảo chiều",
  "key-trap": "Trap qua key",
  "key-lower-high": "Đỉnh thấp dần sau key",
  "event-key": "🔥 Event Key (FOMC/CPI/NFP)",
};

function closeSide(dir: Dir): OrderSide {
  return dir === "long" ? "SELL" : "BUY";
}
function openSide(dir: Dir): OrderSide {
  return dir === "long" ? "BUY" : "SELL";
}
function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
/** BTC ~86.000 → 1 số lẻ; vàng ~4.180 → 2 số lẻ (bước giá 0,01). */
function fmt(n: number): string {
  const digits = Math.abs(n) >= 10_000 ? 1 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
/** Giá để gõ lại (không phân cách nghìn), làm ví dụ cú pháp sửa. */
function plain(n: number): string {
  return String(Number(n.toFixed(Math.abs(n) >= 10_000 ? 1 : 2)));
}
function vnTime(ms: number): string {
  return new Date(ms).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hour12: false,
  });
}
/** 00:00–06:00 giờ Việt Nam: tự vào, không hỏi. */
/**
 * Đòn bẩy cho một lệnh (user 06/10/26): khối lượng đã do $rủi ro ÷ khoảng SL quyết, nên đòn bẩy
 * chỉ đổi số tiền bị giữ làm ký quỹ. Chọn mức CAO nhất (ký quỹ nhỏ nhất) mà thanh lý vẫn cách entry
 * ≥ LIQ_BUFFER × khoảng SL, không vượt `maxLeverage`. `stopFrac` = |entry − SL| / entry.
 */
export function pickLeverage(stopFrac: number, maxLeverage: number): number {
  return Math.max(1, Math.min(Math.floor(maxLeverage), Math.floor(1 / (LIQ_BUFFER * stopFrac + MAINT_MARGIN))));
}

export function isNightVn(ms: number): boolean {
  const hour = Number(new Date(ms).toLocaleString("en-US", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false }));
  return hour % 24 < 6;
}

async function fetchClosedFapi(symbol: string, bars: number): Promise<Candle[]> {
  const out = new Map<number, Candle>();
  let endTime: number | undefined;
  while (out.size < bars) {
    const res = await axios.get("https://fapi.binance.com/fapi/v1/klines", {
      params: { symbol: symbol.toUpperCase(), interval: "15m", limit: 1500, ...(endTime ? { endTime } : {}) },
      timeout: 20_000,
    });
    const rows = res.data as any[];
    if (!rows.length) break;
    for (const k of rows) {
      out.set(k[0], {
        openTime: k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4],
        volume: +k[5], quoteVolume: +k[7], takerBuyVolume: +k[9],
      });
    }
    endTime = rows[0][0] - 1;
    if (rows.length < 1500) break;
  }
  const now = Date.now();
  return [...out.values()].filter((c) => c.openTime + M15 <= now).sort((a, b) => a.openTime - b.openTime).slice(-bars);
}

/** "78900" · "78,900.5" · "78.900,5" · "78900,5" → số. Null nếu không đọc được. */
export function parsePrice(raw: string): number | null {
  let t = raw.trim();
  const lastComma = t.lastIndexOf(",");
  const lastDot = t.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    // Dấu xuất hiện SAU CÙNG là dấu thập phân, dấu kia là phân cách nghìn.
    t = lastComma > lastDot ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  } else if (lastComma >= 0 || lastDot >= 0) {
    const sep = lastComma >= 0 ? "," : ".";
    const parts = t.split(sep);
    // Một dấu, đúng 3 chữ số sau mỗi dấu → phân cách nghìn; ngược lại là thập phân.
    const thousands = parts.length > 2 || (parts.length === 2 && parts[1].length === 3);
    t = thousands ? parts.join("") : parts.join(".");
  }
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Đọc "entry 78900 sl 79400 tp 78300" (có thể thiếu bớt, dùng "vào"/":"/"="). */
export function parseEditText(text: string): { entry?: number; stop?: number; target?: number } | null {
  const out: { entry?: number; stop?: number; target?: number } = {};
  const re = /(entry|vào|vao|sl|tp)\s*[:=]?\s*([0-9][0-9.,]*)/giu;
  for (const m of text.matchAll(re)) {
    const value = parsePrice(m[2]);
    if (value == null) continue;
    const field = m[1].toLowerCase();
    if (field === "sl") out.stop = value;
    else if (field === "tp") out.target = value;
    else out.entry = value;
  }
  return Object.keys(out).length ? out : null;
}

export class FxDreamLive {
  private readonly o: Required<Omit<FxDreamLiveOptions, "venue">> & { venue: FxVenue | null };
  private readonly stateFile: string;
  private readonly journalFile: string;
  private state: FxState;
  private candles: Candle[] = [];
  private lock: Promise<void> = Promise.resolve();
  /** Nến/key/kế hoạch của từng đề nghị để vẽ lại ảnh khi bạn sửa giá. Mất khi khởi động lại. */
  private readonly visuals = new Map<string, { bars: Candle[]; keys: number[]; plan?: KeyVolumeEntryPlan; eventSignal?: EventKeySignal }>();
  /** Các vùng Event Key (FOMC/CPI/NFP) đang sống và được theo dõi trên mã này. */
  private activeEventKeys: ActiveEventKey[] = [];
  /** Lý do khoá giao dịch (vị thế/lệnh lạ trên sàn). null = không khoá. */
  blocked: string | null = null;
  lastDataAt = 0;
  private saveFailing = false;
  /** Tiền tố id đề nghị theo mã ("btc", "xau") — hai mã ra tín hiệu cùng nến không trùng id. */
  private readonly idPrefix: string;

  constructor(opts: FxDreamLiveOptions) {
    // `??` chứ không trải `...opts` đè lên mặc định: bot truyền `marketClosed: undefined` cho BTC,
    // trải object sẽ ghi đè mặc định bằng undefined và bot sập lúc khởi động.
    this.o = {
      ...opts,
      params: opts.params ?? keyVolumeParamsFor(opts.symbol),
      now: opts.now ?? (() => Date.now()),
      fetchClosed: opts.fetchClosed ?? ((bars) => fetchClosedFapi(opts.symbol, bars)),
      stateName: opts.stateName ?? "fxdream",
      marketClosed: opts.marketClosed ?? (() => false),
      positiveStopBufferFrac: opts.positiveStopBufferFrac ?? DEFAULT_POSITIVE_STOP_BUFFER,
      nightStrictDefault: opts.nightStrictDefault ?? false,
      autoSlDuongLl1Default: opts.autoSlDuongLl1Default ?? false,
      enableEventKeyBranch: opts.enableEventKeyBranch ?? true,
      eventKeyParams: opts.eventKeyParams ?? EVENT_KEY_CONFIG,
      extraEvents: opts.extraEvents ?? [],
      peerHolding: opts.peerHolding ?? (() => null),
      syncPeer: opts.syncPeer ?? (async () => {}),
    };
    this.idPrefix = opts.symbol.toLowerCase().replace(/usdt$/, "");
    this.stateFile = path.join(opts.dataDir, `${this.o.stateName}-state.json`);
    this.journalFile = path.join(opts.dataDir, `${this.o.stateName}-trades.jsonl`);
    this.state = this.load();
  }

  // ── state ──────────────────────────────────────────────────────────────
  private load(): FxState {
    try {
      if (fs.existsSync(this.stateFile)) {
        const raw = JSON.parse(fs.readFileSync(this.stateFile, "utf8"));
        return { lastBarTime: 0, proposals: [], working: null, position: null, ...raw };
      }
    } catch (err) {
      console.error("[FX Dream] đọc state lỗi — bắt đầu state rỗng:", errMsg(err));
    }
    return { lastBarTime: 0, proposals: [], working: null, position: null };
  }

  /**
   * Ghi state lỗi (vd ổ đầy 06/10/26) KHÔNG được ném: ném giữa chừng làm vòng tick bỏ dở
   * (huỷ lệnh trên sàn xong mà không báo, không xét tín hiệu). Bot chạy tiếp bằng state trong
   * RAM và báo Telegram một lần cho tới khi ghi lại được.
   */
  private save(): void {
    this.state.proposals = this.state.proposals.slice(-50);
    if (this.state.shadows && this.state.shadows.length > 200) {
      this.state.shadows = this.state.shadows.slice(-200);
    }
    try {
      atomicWriteFileSync(this.stateFile, JSON.stringify(this.state, null, 2));
      if (this.saveFailing) {
        this.saveFailing = false;
        void sendTelegram(this.o.telegram, "✅ FX Dream: ghi state lại được rồi.", undefined);
      }
    } catch (err) {
      console.error("[FX Dream] ghi state lỗi:", errMsg(err));
      if (this.saveFailing) return;
      this.saveFailing = true;
      void sendTelegram(
        this.o.telegram,
        `🚨 FX Dream: KHÔNG ghi được state (${errMsg(err)}). Bot vẫn chạy bằng bộ nhớ, nhưng nếu khởi động lại sẽ mất trạng thái mới nhất. Kiểm tra ổ đĩa máy bot (df -h).`,
        undefined,
      );
    }
  }

  private journal(entry: Record<string, unknown>): void {
    try {
      fs.mkdirSync(path.dirname(this.journalFile), { recursive: true });
      fs.appendFileSync(this.journalFile, JSON.stringify({ at: this.o.now(), ...entry }) + "\n");
    } catch (err) {
      console.error("[FX Dream] ghi journal lỗi:", errMsg(err));
    }
  }

  /** Mọi thao tác đổi state chạy tuần tự — tick nến và lượt bấm nút không chen nhau. */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lock.then(fn, fn);
    this.lock = run.then(() => undefined, () => undefined);
    return run;
  }

  snapshot(): Readonly<FxState> {
    return this.state;
  }

  /** Id đề nghị (nút bấm, /yes_<id>…) thuộc mã này không. */
  owns(id: string): boolean {
    return id.startsWith(this.idPrefix);
  }

  /** Hướng /bias hiện tại (mặc định "both" = cho phép cả 2 chiều). */
  getBias(): MacroBias {
    return this.state.bias ?? "both";
  }

  /** Đặt hướng /bias do bạn quyết định theo vĩ mô/tuần (#25 / #48). */
  setBias(bias: MacroBias): Promise<string> {
    return this.serial(async () => {
      this.state.bias = bias;
      this.save();
      const label = bias === "both" ? "Cả 2 chiều (both)" : bias === "long" ? "CHỈ LONG" : bias === "short" ? "CHỈ SHORT" : "TẮT (tạm dừng vào lệnh mới)";
      return `🧭 ${this.o.symbol.toUpperCase()} /bias → ${label}`;
    });
  }

  /** Chế độ lọc tự vào ban đêm 00:00–06:00 (/night strict | all). */
  getNightStrict(): boolean {
    return this.state.nightStrict ?? this.o.nightStrictDefault;
  }

  setNightStrict(strict: boolean): Promise<string> {
    return this.serial(async () => {
      this.state.nightStrict = strict;
      this.save();
      return strict
        ? `🌙 ${this.o.symbol.toUpperCase()} /night STRICT — ban đêm chỉ tự vào khi thuận/trung tính Daily & Key Phát 1–2 (ngược Daily hoặc Key nhai ≥3 sẽ hỏi).`
        : `🌙 ${this.o.symbol.toUpperCase()} /night ALL — ban đêm tự vào mọi tín hiệu TP ≥ 1R (tuân /bias).`;
    });
  }

  /** Chế độ tự khoá SL Dương ngay khi phá HH1/LL1 + lãi ≥0,5R (#37; /slduong on | off). */
  getAutoSlDuongLl1(): boolean {
    return this.state.autoSlDuongLl1 ?? this.o.autoSlDuongLl1Default;
  }

  setAutoSlDuongLl1(on: boolean): Promise<string> {
    return this.serial(async () => {
      this.state.autoSlDuongLl1 = on;
      this.save();
      return `🔒 ${this.o.symbol.toUpperCase()} /slduong LL1 → ${on ? "BẬT (tự khoá SL Dương khi phá HH1/LL1 + ≥0.5R)" : "TẮT (chỉ dời SL Dương sau khi chốt 50%)"}`;
    });
  }

  /** Ghi bản ghi Shadow Outcome (tránh ghi trùng theo id + kind). */
  private recordShadow(entry: FxShadow): void {
    const list = (this.state.shadows ??= []);
    if (list.some((s) => s.id === entry.id && s.kind === entry.kind)) return;
    list.push(entry);
  }

  /** Cập nhật toàn bộ Shadow đang chạy trên nến M15 vừa đóng (SL trước khi chạm cả 2; tối đa 14 ngày). */
  private stepShadows(bar: Candle): void {
    const list = this.state.shadows;
    if (!list?.length) return;
    let changed = false;
    const maxAgeMs = 14 * TF_MS["1d"];
    for (const s of list) {
      if (s.done || bar.openTime <= s.simFromBarTime) continue;
      const long = s.dir === "long";
      const risk = Math.abs(s.entry - s.stop);
      if (!(risk > 0)) { s.done = true; s.shadowR = 0; changed = true; continue; }
      const hitSl = long ? bar.low <= s.stop : bar.high >= s.stop;
      const hitTp = long ? bar.high >= s.target : bar.low <= s.target;
      if (hitSl) {
        s.shadowR = -1;
        s.done = true;
        changed = true;
      } else if (hitTp) {
        s.shadowR = Math.abs(s.target - s.entry) / risk;
        s.done = true;
        changed = true;
      } else if (bar.openTime - s.openedAt >= maxAgeMs) {
        s.shadowR = (long ? bar.close - s.entry : s.entry - bar.close) / risk;
        s.done = true;
        changed = true;
      }
    }
    if (changed) this.save();
  }

  /** Nến lúc thị trường đóng cửa bị bỏ hẳn, như dữ liệu FX (backtest scripts/exp-keyvol-gold.ts). */
  private tradable(candles: Candle[]): Candle[] {
    return candles.filter((c) => !this.o.marketClosed(c.openTime));
  }

  private canTrade(): boolean {
    return this.o.venue != null && this.o.isTradingReady() && this.blocked == null;
  }

  // ── khởi động ──────────────────────────────────────────────────────────
  async start(): Promise<void> {
    this.candles = this.tradable(await this.o.fetchClosed(WINDOW_BARS));
    this.lastDataAt = this.o.now();
    const last = this.candles.at(-1);
    // KHÔNG replay: tín hiệu chỉ xét từ nến đóng SAU lúc khởi động (bẫy deploy 09/08).
    if (last) this.state.lastBarTime = last.openTime;
    // Nạp ngay danh sách Event Key đang sống để /events và /status hiển thị lập tức (KHÔNG bắn tín hiệu cũ).
    if (this.o.enableEventKeyBranch && this.candles.length >= 41) {
      const evs = buildMegaEventCalendar(this.o.dataDir, this.o.extraEvents);
      this.activeEventKeys = detectEventKeyAtLatest(this.candles, evs, this.o.eventKeyParams).activeKeys;
    }
    for (const p of this.state.proposals) {
      if (p.status === "pending") {
        p.status = "expired";
        p.note = "bot khởi động lại";
        if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n⌛ Hết hiệu lực (bot khởi động lại).`);
      }
    }
    this.save();
    if (this.o.venue && this.o.isTradingReady()) await this.serial(() => this.reconcile());
  }

  /** Đồng bộ nhanh vị thế/lệnh chờ với sàn — dùng cho bot chạy chung gọi trước khi mở lệnh mới. */
  syncFromExchange(): Promise<void> {
    return this.serial(async () => {
      if (!this.o.venue || !this.o.isTradingReady()) return;
      if (this.state.working) await this.manageWorking();
      if (this.state.position) await this.managePosition();
      if (this.blocked) await this.reconcile();
    });
  }

  /** Đối soát state ↔ sàn. Gọi lúc khởi động và mỗi khi đang bị khoá. */
  private async reconcile(): Promise<void> {
    const venue = this.o.venue!;
    const sym = this.o.symbol;
    const pos = await venue.getPosition(sym);
    const amt = pos.positionAmt;
    const st = this.state;

    if (st.working) await this.manageWorking();
    if (st.position) {
      if (amt === 0) {
        await this.finishPosition("đóng trong lúc bot tắt");
      } else {
        await this.ensureStop();
      }
      this.blocked = null;
      return;
    }
    if (amt !== 0 && !st.working) {
      if (this.o.peerHolding()) {
        this.blocked = null;
        return;
      }
      this.blocked = `Sàn đang có vị thế ${sym.toUpperCase()} ${amt > 0 ? "LONG" : "SHORT"} ${Math.abs(amt)} mà bot FX Dream không mở. Đóng tay trên Binance (hoặc gõ /status sau khi đóng).`;
      return;
    }
    if (!st.working) {
      if (this.o.peerHolding()) {
        this.blocked = null;
        return;
      }
      const [orders, algos] = await Promise.all([venue.getOpenOrders(sym), venue.getOpenAlgoOrders(sym)]);
      if (orders.length + algos.length > 0) {
        this.blocked = `Sàn còn ${orders.length + algos.length} lệnh chờ/SL/TP ${sym.toUpperCase()} không phải của FX Dream (vd SL Turtle cũ). Huỷ tay trên Binance — một SL closePosition lạ sẽ đóng luôn lệnh FX Dream.`;
        return;
      }
    }
    this.blocked = null;
  }

  // ── vòng chính ─────────────────────────────────────────────────────────
  /** Gọi định kỳ (~10 giây). */
  tick(): Promise<void> {
    return this.serial(async () => {
      // Quản lý lệnh TRƯỚC khi xét tín hiệu: lệnh chạm TP/SL trong nến vừa đóng phải được
      // ghi nhận đóng, nếu không tín hiệu ở chính nến đó bị bỏ vì "đang có vị thế".
      if (this.o.venue && this.o.isTradingReady()) {
        if (this.blocked) await this.reconcile();
        if (this.state.working) await this.manageWorking();
        if (this.state.position) await this.managePosition();
      }
      await this.pullCandles();
      await this.expireProposals();
    });
  }

  private async pullCandles(): Promise<void> {
    let fresh: Candle[];
    try {
      fresh = this.tradable(await this.o.fetchClosed(5));
    } catch (err) {
      console.error("[FX Dream] lấy nến lỗi:", errMsg(err));
      return;
    }
    this.lastDataAt = this.o.now();
    const lastKnown = this.candles.at(-1)?.openTime ?? 0;
    const added = fresh.filter((c) => c.openTime > lastKnown);
    if (!added.length) return;
    if (added[0].openTime - lastKnown > M15 && lastKnown > 0) {
      // Lỡ nến (mạng) hoặc vừa mở cửa sau cuối tuần: nạp lại đủ cửa sổ cho engine không bị lủng.
      this.candles = this.tradable(await this.o.fetchClosed(WINDOW_BARS));
    } else {
      this.candles.push(...added);
      if (this.candles.length > WINDOW_BARS) this.candles = this.candles.slice(-WINDOW_BARS);
    }
    const last = this.candles.at(-1)!;
    if (last.openTime <= this.state.lastBarTime) return;
    if (added.length > 1) console.warn(`[FX Dream] lỡ ${added.length - 1} nến — chỉ xét tín hiệu ở nến mới nhất.`);
    this.state.lastBarTime = last.openTime;
    this.save();
    await this.onBar();
  }

  /** Tín hiệu ở đúng nến vừa đóng. */
  private async onBar(): Promise<void> {
    const params = this.o.params;
    const run = runKeyVolumeCandidates(this.o.symbol, this.candles, params);
    const bars = run.candles;
    const L = bars.length - 1;
    if (L < 1) return;
    const closeTime = bars[L].openTime + M15;
    const atr = atrSeriesForward(bars);

    // Cập nhật Shadow Outcome cho toàn bộ lệnh đã bỏ qua / cắt sớm trên nến vừa đóng.
    this.stepShadows(bars[L]);

    // Cập nhật thống kê vị thế, tự khoá SL Dương LL1 (#37 nếu bật) & bắn cảnh báo quản trị chủ động — KHÔNG tự đóng lệnh.
    if (this.state.position && this.o.venue && this.o.isTradingReady()) {
      const pos = this.state.position;
      if (bars[L].openTime > (pos.openedBarTime ?? 0)) {
        const risk = Math.abs(pos.entry - pos.stop);
        const long = pos.dir === "long";
        const fav = risk > 0
          ? (long ? (bars[L].high - pos.entry) / risk : (pos.entry - bars[L].low) / risk)
          : 0;
        pos.barsSinceOpen = (pos.barsSinceOpen ?? 0) + 1;
        pos.maxFavorableR = Math.max(pos.maxFavorableR ?? 0, fav);
        this.save();

        // Tự khoá SL Dương ngay khi phá tạo cấu trúc HH1/LL1 đầu tiên + lãi >= 0.5R (#37).
        // Riêng nhánh `event-key` bỏ qua tự dời LL1 để giữ nguyên edge Fixed 3R đã kiểm định.
        if (this.getAutoSlDuongLl1() && pos.branch !== "event-key" && !pos.partialDone && !pos.slDuongLocked && pos.structureRef != null && risk > 0) {
          const curR = (long ? bars[L].close - pos.entry : pos.entry - bars[L].close) / risk;
          const broke = long ? bars[L].close > pos.structureRef : bars[L].close < pos.structureRef;
          if (broke && curR >= 0.5) {
            const psl = this.o.venue.roundPrice(this.o.symbol, positiveStopPrice(pos.entry, pos.dir, this.o.positiveStopBufferFrac));
            const mark = (await this.o.venue.getPosition(this.o.symbol)).markPrice;
            const safer = long ? psl > pos.slNow && psl < mark : psl < pos.slNow && psl > mark;
            if (safer && (await this.moveStop(psl))) {
              pos.slDuongLocked = true;
              this.save();
              await sendTelegram(
                this.o.telegram,
                `🔒 ${this.o.symbol.toUpperCase()} đã tạo ${long ? "HH1" : "LL1"} (+${curR.toFixed(2)}R) — tự khoá SL Dương ${fmt(psl)} (#37).`,
                undefined,
              );
            }
          }
        }

        await this.checkActiveManagement(bars[L], closeTime);
      }
    }

    // Trailing stop theo Swing M15 cho runner sau khi đã chốt một phần — hỏi ý trước khi dời (askTrail).
    if (this.state.position?.partialDone && params.trailMode === "swing") {
      const pos = this.state.position;
      const swings = findSwings(bars, params.swingPivotLeft, params.swingPivotRight);
      const long = pos.dir === "long";
      // Đang chờ bạn trả lời thì mức mới phải tốt hơn mức đang hỏi mới thay.
      const ref = pos.trailAsk?.price ?? pos.slNow;
      let best: { price: number; swingPrice: number; swingTime: number } | null = null;
      for (const s of swings) {
        if (s.confirmIndex < L - 2 || bars[s.index].openTime <= (pos.trailSwingTime ?? 0)) continue;
        const favorable = long
          ? s.type === "low" && s.price > pos.slNow && s.price < bars[L].close
          : s.type === "high" && s.price < pos.slNow && s.price > bars[L].close;
        if (!favorable) continue;
        const candidate = long
          ? s.price - params.stopBufferAtr * atr[L]
          : s.price + params.stopBufferAtr * atr[L];
        const valid = long
          ? candidate > ref && candidate < bars[L].close
          : candidate < ref && candidate > bars[L].close;
        if (valid && (!best || (long ? candidate > best.price : candidate < best.price))) {
          best = { price: candidate, swingPrice: s.price, swingTime: bars[s.index].openTime };
        }
      }
      if (best) await this.askTrail(best.price, best.swingPrice, best.swingTime, closeTime);
    }

    // Nhánh thứ 5: 🔥 Event Key (FOMC / CPI / NFP) — zero-lookahead, khớp 1-1 bản đã qua kiểm định 8 cổng.
    const evRes = this.o.enableEventKeyBranch
      ? detectEventKeyAtLatest(bars, buildMegaEventCalendar(this.o.dataDir, this.o.extraEvents), this.o.eventKeyParams)
      : { signal: null, activeKeys: [] };
    this.activeEventKeys = evRes.activeKeys;

    type Signal = { plan: KeyVolumeEntryPlan; kind: Kind; entry: number; stop: number; target: number; expiresAt: number };
    const signals: Signal[] = [];
    for (const c of run.candidates) {
      if (c.index !== L || c.viaLimit) continue;
      signals.push({ plan: c.plan, kind: "market", entry: c.entry, stop: c.stop, target: c.target, expiresAt: closeTime + MARKET_APPROVAL_MS });
    }
    for (const plan of run.plans) {
      const isLimit = plan.branch === "key-lower-high" || (plan.branch === "sweep-reclaim" && params.sweepEntry === "order-block");
      if (!isLimit || plan.readyIndex !== L + 1) continue;
      if (plan.key && !isKeyVolumeLevelActive(plan.key, closeTime)) continue;
      const gate = resolveEntryLevels(plan, run.levels, plan.obEntryEdge, atr[L], closeTime, params);
      if (!gate.ok) continue;
      signals.push({
        plan, kind: "limit", entry: plan.obEntryEdge, stop: gate.stop, target: gate.target,
        expiresAt: closeTime + Math.max(1, params.obLimitBars) * M15,
      });
    }
    const evSig = evRes.signal;
    if (!evSig && !signals.length) return;
    // Ưu tiên Event Key MEGA nếu trùng nến; ngược lại lấy điểm cao nhất của 4 nhánh chuẩn.
    const best = evSig ? null : signals.sort((a, b) => b.plan.score - a.plan.score)[0];
    const dir: Dir = evSig ? evSig.dir : best!.plan.direction;
    const entry = evSig ? evSig.entry : best!.entry;
    const stop = evSig ? evSig.stop : best!.stop;
    const target = evSig ? evSig.target : best!.target;
    const keyPrice = evSig ? evSig.anchorPrice : (best!.plan.key?.price ?? null);
    const keyEventTime = evSig ? evSig.eventBarTime : (best!.plan.key?.eventTime ?? null);
    const risk = Math.abs(entry - stop);
    const partialAtR = params.partialAtR ?? 2;
    const partialPrice = dir === "long" ? entry + partialAtR * risk : entry - partialAtR * risk;
    const night = isNightVn(closeTime);
    // User 06/10/26: ban đêm chỉ TỰ VÀO khi TP ≥ 1R; dưới 1R (vd 0,21R lúc 01:15) thì hỏi như ban ngày.
    const thinTarget = Math.abs(target - entry) < risk;
    // Vàng vừa mở cửa lại (giờ đầu, vd 05:00 sáng thứ Hai VN) — volume bùng lên dễ sinh key giả: luôn hỏi.
    const justOpened = this.o.marketClosed(bars[L].openTime - REOPEN_ASK_MS);
    const copilot = evaluateCopilotContext(bars, L, dir, entry, stop, keyPrice, keyEventTime, atr[L]);
    if (evSig) copilot.keyTouchCount = evSig.touchNumber;
    // /night strict: ban đêm vẫn tự vào khi thuận/trung tính Daily & Key Phát 1–2; ngược Daily hoặc Key nhai ≥3 sẽ chuyển sang hỏi ý.
    // Riêng nhánh `event-key` luôn chỉ đánh Phát 1–2 và FOMC thường đảo chiều Daily lúc 01–02h sáng nên không chặn theo Daily.
    const nightStrictReason = !evSig && night && this.getNightStrict()
      ? (copilot.alignedDaily === false
          ? "ngược chuỗi Daily (#39)"
          : copilot.keyTouchCount != null && copilot.keyTouchCount >= 3
            ? `Key đã nhai ${copilot.keyTouchCount} lần (#35)`
            : null)
      : null;
    const proposal: FxProposal = evSig
      ? {
          id: `${this.idPrefix}${closeTime.toString(36)}ev`,
          planId: evSig.id,
          kind: "market",
          dir,
          branch: "event-key",
          keyPrice,
          entry,
          stop,
          target,
          // Event Key giữ trọn Fixed 3R (kiểm định BTC/XAU/SOL: Fixed 3R vượt trội 50%@2R + trailing).
          partial: null,
          createdAt: closeTime,
          expiresAt: closeTime + MARKET_APPROVAL_MS,
          auto: night && !thinTarget && !justOpened,
          messageId: null,
          status: "pending",
          copilot,
          eventMeta: {
            type: evSig.eventType,
            eventTime: evSig.eventTime,
            eventBarTime: evSig.eventBarTime,
            zoneLow: evSig.zoneLow,
            zoneHigh: evSig.zoneHigh,
            touchNumber: evSig.touchNumber,
          },
        }
      : {
          id: `${this.idPrefix}${closeTime.toString(36)}${best!.plan.branch.length}`,
          planId: best!.plan.id,
          kind: best!.kind,
          dir,
          branch: best!.plan.branch,
          keyPrice,
          entry,
          stop,
          target,
          partial: Math.abs(target - entry) > partialAtR * risk ? partialPrice : null,
          createdAt: closeTime,
          expiresAt: best!.expiresAt,
          auto: night && !thinTarget && !justOpened && nightStrictReason == null,
          messageId: null,
          status: "pending",
          copilot,
        };

    const bias = this.getBias();
    const biasBlocked = bias === "off" || (bias !== "both" && bias !== proposal.dir);
    const peerBusy = this.o.peerHolding();
    const busy = this.state.position ? "đang có vị thế" : this.state.working ? "đang có lệnh chờ" : peerBusy;
    // Đang có lệnh trên cùng mã → KHÔNG tự vào ban đêm, vẫn đưa lên duyệt tay để bạn xem xét.
    if (busy) proposal.auto = false;
    const keys = run.levels.filter((k) => isKeyVolumeLevelActive(k, closeTime)).map((k) => k.price);
    this.visuals.set(proposal.id, evSig ? { bars, keys, eventSignal: evSig } : { bars, keys, plan: best!.plan });
    for (const id of [...this.visuals.keys()].slice(0, -20)) this.visuals.delete(id);
    const png = this.render(proposal);

    if (biasBlocked) {
      proposal.status = "skipped";
      proposal.note = bias === "off" ? "/bias đang TẮT" : `ngược /bias ${bias.toUpperCase()}`;
      this.state.proposals.push(proposal);
      this.recordShadow({
        id: proposal.id, kind: "bias-skip", dir: proposal.dir, entry: proposal.entry, stop: proposal.stop, target: proposal.target,
        openedAt: closeTime, alignedDaily: copilot.alignedDaily, keyTouchCount: copilot.keyTouchCount, isNight: night,
        actualR: null, shadowR: null, done: false, simFromBarTime: this.state.lastBarTime,
      });
      this.save();
      const why = bias === "off"
        ? "⛔ Bỏ qua: /bias đang TẮT cho mã này (kể cả ban đêm). Gõ /bias để mở lại."
        : `⛔ Bỏ qua: tín hiệu ${proposal.dir.toUpperCase()} ngược /bias ${bias.toUpperCase()} bạn đã đặt.`;
      const caption = `${this.caption(proposal)}\n\n${why}`;
      if (png) await sendTelegramPhoto(this.o.telegram, png, caption);
      else await sendTelegram(this.o.telegram, caption, undefined);
      return;
    }

    if (!this.canTrade()) {
      proposal.status = "skipped";
      proposal.note = this.blocked ? "bot đang khoá" : "chưa bật giao dịch thật";
      this.state.proposals.push(proposal);
      this.save();
      const why = this.blocked
        ? `⛔ Bot đang KHOÁ: ${this.blocked}`
        : "ℹ️ ALERT-ONLY: bot chưa bật giao dịch thật, chỉ báo.";
      const caption = `${this.caption(proposal)}\n\n${why}`;
      if (png) await sendTelegramPhoto(this.o.telegram, png, caption);
      else await sendTelegram(this.o.telegram, caption, undefined);
      return;
    }

    this.state.proposals.push(proposal);
    this.save();
    if (busy) {
      await this.sendAsk(
        proposal,
        png,
        `⚠️ Đang có lệnh (${busy}) — vẫn gửi để bạn xem xét (không tự vào). Đóng/huỷ lệnh cũ trên sàn trước rồi bấm ✅ nếu muốn vào.\n`,
      );
      return;
    }
    if (proposal.auto) {
      const result = await this.execute(proposal);
      const caption = `${this.caption(proposal)}\n\n🌙 00:00–06:00 — TỰ VÀO, không hỏi.\n${result}`;
      proposal.messageId = png
        ? await sendTelegramPhoto(this.o.telegram, png, caption, this.retryButtons(proposal))
        : (await sendTelegram(this.o.telegram, caption + this.retryHint(proposal), undefined), null);
      this.save();
      return;
    }
    const why = justOpened
      ? "thị trường vừa mở cửa lại"
      : thinTarget
        ? `TP chỉ ${(Math.abs(target - entry) / risk).toFixed(2)}R (< 1R)`
        : `${nightStrictReason} (/night strict)`;
    await this.sendAsk(proposal, png, night ? `🌙 Giờ đêm nhưng ${why} — KHÔNG tự vào, hỏi ý bạn.\n` : "");
  }

  private render(p: FxProposal): Buffer | null {
    const v = this.visuals.get(p.id);
    if (!v) return null;
    const input = v.eventSignal
      ? this.eventImageInput(p, v.bars, v.keys, v.eventSignal)
      : v.plan
        ? this.imageInput(p, v.bars, v.keys, v.plan)
        : null;
    return input ? renderPng(buildProposalSvg(input)) : null;
  }

  /** Gửi ảnh hỏi ý kèm ba nút ✅ / ✏️ / ❌. */
  private async sendAsk(p: FxProposal, png: Buffer | null, prefix = ""): Promise<void> {
    const buttons = [
      { text: "✅ Vào lệnh", data: `fx:y:${p.id}` },
      { text: "✏️ Sửa", data: `fx:e:${p.id}` },
      { text: "❌ Bỏ qua", data: `fx:n:${p.id}` },
    ];
    const caption = `${prefix}${this.caption(p)}\n\n${p.kind === "market"
      ? `Bấm trong 15 phút (tới ${vnTime(p.expiresAt)}); giá đã vượt SL/TP thì huỷ.`
      : `Đồng ý trước ${vnTime(p.expiresAt)} thì đặt LIMIT ở ${fmt(p.entry)}.`}`;
    if (png) {
      p.messageId = await sendTelegramPhoto(this.o.telegram, png, caption, buttons);
    } else {
      // Không vẽ được ảnh: vẫn phải hỏi được — gửi chữ kèm hướng dẫn.
      p.messageId = null;
      await sendTelegram(this.o.telegram, `${caption}\n\n(Không vẽ được ảnh. Gõ /yes_${p.id}, /edit_${p.id} hoặc /no_${p.id})`, undefined);
    }
    this.save();
  }

  private imageInput(p: FxProposal, bars: Candle[], keys: number[], plan: KeyVolumeEntryPlan) {
    const view = bars.slice(-96);
    const marks: ProposalMark[] = [];
    const tip = bars[plan.tipIndex];
    if (plan.branch === "key-lower-high" && tip) {
      if (plan.priorExtremeTime != null) {
        marks.push({ time: plan.priorExtremeTime, price: plan.structuralStop, label: p.dir === "short" ? "Đỉnh trước" : "Đáy trước" });
      }
      marks.push({ time: tip.openTime, price: p.dir === "short" ? tip.high : tip.low, label: p.dir === "short" ? "Đỉnh thấp hơn" : "Đáy cao hơn" });
    } else if (plan.branch === "sweep-reclaim" && plan.sweepBreakTime != null) {
      marks.push({ time: plan.sweepBreakTime, price: plan.structuralStop, label: "Râu quét" });
    } else if (plan.branch === "key-trap") {
      marks.push({ time: bars[plan.tipIndex]?.openTime ?? plan.triggerTime, price: plan.structuralStop, label: "Cực trị trap" });
    }
    const visibleMarks = marks.filter((m) => m.time >= view[0].openTime);
    const showBox = p.kind === "limit" || plan.branch === "volume-reversal";
    const partialPct = Math.round((this.o.params.partialFraction ?? 0.5) * 100);
    return {
      candles: view,
      dir: p.dir,
      title: `${p.dir === "long" ? "LONG" : "SHORT"} ${this.o.symbol.toUpperCase()} · ${BRANCH_LABEL[p.branch]}`,
      subtitle: `Nến tín hiệu đóng ${vnTime(p.createdAt)} · ${p.kind === "market"
        ? "vào MARKET ở giá hiện tại"
        : `LIMIT ${p.edited?.includes("entry") ? "ở giá bạn đặt" : "ở mép order block"}, sống tới ${vnTime(p.expiresAt)}`}`,
      keyPrice: p.keyPrice,
      otherKeys: keys,
      box: showBox
        ? { low: plan.obLow, high: plan.obHigh, startTime: plan.triggerTime - (Math.max(1, plan.clusterBars) - 1) * M15, endTime: plan.triggerTime }
        : null,
      entry: p.entry,
      stop: p.stop,
      target: p.target,
      partial: p.partial,
      partialLabel: `Chốt ${partialPct}%`,
      marks: visibleMarks,
      signalTime: plan.triggerTime,
      footer: this.footer(p),
    };
  }

  private eventImageInput(p: FxProposal, bars: Candle[], keys: number[], ev: EventKeySignal) {
    const view = bars.slice(-96);
    const marks: ProposalMark[] = [];
    if (ev.eventBarTime >= view[0].openTime) {
      marks.push({ time: ev.eventBarTime, price: ev.anchorPrice, label: `Tin ${ev.eventType}` });
    }
    return {
      candles: view,
      dir: p.dir,
      title: `${p.dir === "long" ? "LONG" : "SHORT"} ${this.o.symbol.toUpperCase()} · 🔥 Event Key ${ev.eventType}`,
      subtitle: `Nến tín hiệu đóng ${vnTime(p.createdAt)} · ${p.kind === "market"
        ? `vào MARKET ở giá hiện tại (Phát ${ev.touchNumber}/${this.o.eventKeyParams.maxTouches})`
        : `LIMIT ở giá bạn đặt, sống tới ${vnTime(p.expiresAt)}`}`,
      keyPrice: p.keyPrice,
      otherKeys: keys,
      box: {
        low: ev.zoneLow,
        high: ev.zoneHigh,
        startTime: Math.max(ev.eventBarTime, view[0].openTime),
        endTime: ev.triggerTime,
        label: `🔥 ${ev.eventType} gốc`,
      },
      entry: p.entry,
      stop: p.stop,
      target: p.target,
      partial: p.partial,
      marks,
      signalTime: ev.triggerTime,
      footer: this.footer(p),
    };
  }

  /** Rủi ro $ của đề nghị: tự vào ban đêm chỉ dùng một nửa (user 05/10/26). */
  private riskUsdFor(p: Pick<FxProposal, "auto">): number {
    return p.auto ? this.o.riskUsd / 2 : this.o.riskUsd;
  }

  private footer(p: FxProposal): string[] {
    const risk = Math.abs(p.entry - p.stop);
    const riskUsd = this.riskUsdFor(p);
    const qty = this.o.venue ? this.o.venue.roundQty(this.o.symbol, riskUsd / risk) : riskUsd / risk;
    const rr = Math.abs(p.target - p.entry) / risk;
    const lev = pickLeverage(risk / p.entry, this.o.maxLeverage);
    const partialPct = Math.round((this.o.params.partialFraction ?? 0.5) * 100);
    const partialR = this.o.params.partialAtR ?? 2;
    const tpLine = p.branch === "event-key"
      ? `TP ${rr.toFixed(2)}R (${p.edited?.includes("tp") ? "bạn đặt" : "Fixed 3R"}) · giữ trọn mục tiêu, không chốt non`
      : `TP ${rr.toFixed(2)}R (${p.edited?.includes("tp") ? "bạn đặt" : "key đối diện"})${p.partial ? ` · chốt ${partialPct}% ở ${partialR}R → SL dương` : ` · dưới ${partialR}R không chốt non`}`;
    return [
      `Rủi ro $${riskUsd}${p.auto ? " (nửa — tự vào ban đêm)" : ""} · SL ${((risk / p.entry) * 100).toFixed(2)}% · ${lev}x (~$${fmt((qty * p.entry) / lev)}) · ~${qty} ${this.o.symbol.replace(/usdt$/i, "").toUpperCase()}`,
      `${tpLine}${p.edited?.length ? ` · ✏️ ${p.edited.map((f) => f.toUpperCase()).join(",")}` : ""}`,
      p.copilot
        ? formatCopilotFooterLine(p.copilot, p.dir)
        : `Backtest ${this.o.symbol.toUpperCase()} chưa có lợi thế sau phí — bạn là bộ lọc cuối cùng.`,
    ];
  }

  private caption(p: FxProposal): string {
    const risk = Math.abs(p.entry - p.stop);
    const rr = Math.abs(p.target - p.entry) / risk;
    const riskUsd = this.riskUsdFor(p);
    const qty = this.o.venue ? this.o.venue.roundQty(this.o.symbol, riskUsd / risk) : Number((riskUsd / risk).toFixed(4));
    const lev = pickLeverage(risk / p.entry, this.o.maxLeverage);
    const asset = this.o.symbol.replace(/usdt$/i, "").toUpperCase();
    const keyLine = p.eventMeta
      ? `🔥 Tin ${p.eventMeta.type} (${vnTime(p.eventMeta.eventTime)}) · vùng gốc ${fmt(p.eventMeta.zoneLow)}–${fmt(p.eventMeta.zoneHigh)} · Phát ${p.eventMeta.touchNumber}/${this.o.eventKeyParams.maxTouches}`
      : p.keyPrice != null
        ? `Key ${fmt(p.keyPrice)}`
        : "Không dùng key";
    return [
      `${p.dir === "long" ? "🟢 LONG" : "🔴 SHORT"} ${this.o.symbol.toUpperCase()} — ${BRANCH_LABEL[p.branch]}`,
      keyLine,
      `${p.kind === "market" ? "Vào (giá đóng)" : "LIMIT"} ${fmt(p.entry)} · SL ${fmt(p.stop)} · TP ${fmt(p.target)} (${rr.toFixed(2)}R)`,
      `Rủi ro $${riskUsd}${p.auto ? " (nửa, tự vào)" : ""} · ~${qty} ${asset} · ${lev}x · nến ${vnTime(p.createdAt - M15)}`,
      ...(p.copilot ? formatCopilotCaptionLines(p.copilot, p.dir, this.getBias()) : []),
      ...(p.edited?.length ? [`✏️ Đã sửa tay: ${p.edited.map((f) => f.toUpperCase()).join(", ")}`] : []),
    ].join("\n");
  }

  // ── bấm nút ────────────────────────────────────────────────────────────
  /** Trả true nếu callback thuộc FX Dream (đã xử lý). */
  async handleCallback(cb: TelegramCallback): Promise<boolean> {
    const m = /^fx:(y|n|e|c|b|k):(\w+)$/.exec(cb.data);
    if (!m || !this.owns(m[2])) return false;
    if (m[1] === "e") await this.startEdit(m[2], cb.id);
    else if (m[1] === "c" || m[1] === "b" || m[1] === "k") await this.decideMgmt(m[2], m[1], cb.id);
    else await this.decide(m[2], m[1] === "y", cb.id);
    return true;
  }

  /** Bấm ✏️ Sửa: chờ bạn gõ giá mới cho đề nghị này. */
  startEdit(id: string, callbackId?: string): Promise<void> {
    if (this.isTrailId(id)) return this.startTrailEdit(id, callbackId);
    return this.serial(async () => {
      const p = this.state.proposals.find((x) => x.id === id);
      const answer = (text: string) => (callbackId ? answerTelegramCallback(this.o.telegram, callbackId, text) : Promise.resolve());
      if (!p || p.status !== "pending" || this.o.now() > p.expiresAt) {
        await answer("Đề nghị không còn sửa được.");
        return;
      }
      this.state.editingId = id;
      this.save();
      await answer("Gõ giá mới vào khung chat.");
      await sendTelegram(this.o.telegram, [
        `✏️ Sửa ${p.dir === "long" ? "LONG" : "SHORT"} — hiện tại: ${p.kind === "market" ? "vào" : "LIMIT"} ${fmt(p.entry)} · SL ${fmt(p.stop)} · TP ${fmt(p.target)}`,
        "Gõ một hoặc nhiều giá, ví dụ:",
        `sl ${plain(p.stop)} tp ${plain(p.target)}`,
        `entry ${plain(p.entry)}`,
        p.kind === "market" ? "Sửa entry thì lệnh thành LIMIT ở giá đó (sống 4 giờ)." : "",
        "Gõ huỷ để thôi sửa.",
      ].filter(Boolean).join("\n"), undefined);
    });
  }

  /** Thôi sửa im lặng — bot gọi khi bạn bấm ✏️ ở đề nghị của MÃ KHÁC, để giá gõ vào không lạc mã. */
  cancelEdit(): Promise<void> {
    return this.serial(async () => {
      if (!this.state.editingId) return;
      this.state.editingId = null;
      this.save();
    });
  }

  /** Tin nhắn chữ không phải lệnh. Trả true nếu FX Dream đã dùng nó (đang ở chế độ sửa). */
  handleText(text: string): Promise<boolean> {
    return this.serial(async () => {
      const id = this.state.editingId;
      if (!id) return false;
      if (this.isTrailId(id)) return this.handleTrailText(id, text);
      const p = this.state.proposals.find((x) => x.id === id);
      if (!p || p.status !== "pending" || this.o.now() > p.expiresAt) {
        this.state.editingId = null;
        this.save();
        await sendTelegram(this.o.telegram, "Đề nghị đã hết hạn hoặc đã xử lý — không sửa nữa.", undefined);
        return true;
      }
      if (/^\s*(huỷ|hủy|huy|cancel)\s*$/iu.test(text)) {
        this.state.editingId = null;
        this.save();
        await sendTelegram(this.o.telegram, "Đã thôi sửa. Đề nghị giữ nguyên, các nút vẫn dùng được.", undefined);
        return true;
      }
      const edit = parseEditText(text);
      if (!edit) {
        await sendTelegram(this.o.telegram, `Không đọc được giá. Ví dụ: sl ${plain(p.stop)} tp ${plain(p.target)} — hoặc gõ huỷ.`, undefined);
        return true;
      }
      const why = this.applyEdit(p, edit);
      if (why) {
        await sendTelegram(this.o.telegram, `⚠️ Không sửa: ${why}\nGõ lại, hoặc gõ huỷ.`, undefined);
        return true;
      }
      this.state.editingId = null;
      this.save();
      if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n✏️ Đã sửa — xem ảnh mới bên dưới.`);
      const last = this.candles.at(-1)?.close;
      const crossed = p.kind === "limit" && last != null
        && (p.dir === "short" ? last > p.entry : last < p.entry);
      await this.sendAsk(p, this.render(p), crossed ? `⚠️ Giá hiện tại ${fmt(last!)} đã qua mức LIMIT — đồng ý là khớp ngay ở giá thị trường.\n\n` : "");
      return true;
    });
  }

  /** Áp giá sửa tay lên đề nghị. Trả lý do từ chối, hoặc null khi hợp lệ. */
  private applyEdit(p: FxProposal, edit: { entry?: number; stop?: number; target?: number }): string | null {
    const entry = edit.entry ?? p.entry;
    const stop = edit.stop ?? p.stop;
    const target = edit.target ?? p.target;
    const long = p.dir === "long";
    const ref = this.candles.at(-1)?.close ?? p.entry;
    for (const [name, value] of [["Entry", edit.entry], ["SL", edit.stop], ["TP", edit.target]] as const) {
      if (value != null && Math.abs(value - ref) / ref > MAX_EDIT_DEVIATION) {
        return `${name} ${fmt(value)} lệch ${((Math.abs(value - ref) / ref) * 100).toFixed(0)}% so với giá hiện tại ${fmt(ref)} — gõ nhầm?`;
      }
    }
    if (long ? !(stop < entry && entry < target) : !(target < entry && entry < stop)) {
      return long ? "LONG cần SL < entry < TP" : "SHORT cần TP < entry < SL";
    }
    const risk = Math.abs(entry - stop);
    if (risk / entry > 0.1) return `SL cách entry ${((risk / entry) * 100).toFixed(1)}% — quá 10%`;
    if (this.o.venue) {
      const f = this.o.venue.getFilters(this.o.symbol);
      const qty = this.o.venue.roundQty(this.o.symbol, this.riskUsdFor(p) / risk);
      if (qty < f.minQty) return `SL quá xa: khối lượng cho $${this.riskUsdFor(p)} chỉ ${qty} < tối thiểu ${f.minQty}`;
      if (qty * entry < f.minNotional) return `SL quá xa: notional $${fmt(qty * entry)} < tối thiểu $${f.minNotional}`;
    }
    const fields = new Set(p.edited ?? []);
    if (edit.entry != null && edit.entry !== p.entry) {
      fields.add("entry");
      if (p.kind === "market") {
        // Vào ở giá bạn chọn chứ không phải giá hiện tại → thành lệnh chờ, sống như lệnh chờ của engine.
        p.kind = "limit";
        p.expiresAt = Math.max(p.expiresAt, p.createdAt + Math.max(1, this.o.params.obLimitBars) * M15);
      }
    }
    if (edit.stop != null && edit.stop !== p.stop) fields.add("sl");
    if (edit.target != null && edit.target !== p.target) fields.add("tp");
    p.entry = entry;
    p.stop = stop;
    p.target = target;
    const partialAtR = this.o.params.partialAtR ?? 2;
    p.partial = p.branch === "event-key"
      ? null
      : Math.abs(target - entry) > partialAtR * risk
        ? (long ? entry + partialAtR * risk : entry - partialAtR * risk)
        : null;
    p.edited = [...fields];
    return null;
  }

  /** Dùng chung cho nút bấm và lệnh chữ /yes_<id> /no_<id>. */
  decide(id: string, approve: boolean, callbackId?: string): Promise<void> {
    if (this.isTrailId(id)) return this.decideTrail(id, approve, callbackId);
    return this.serial(async () => {
      const p = this.state.proposals.find((x) => x.id === id);
      const answer = (text: string) => (callbackId ? answerTelegramCallback(this.o.telegram, callbackId, text) : sendTelegram(this.o.telegram, text, undefined));
      if (!p) return void (await answer("Không tìm thấy đề nghị này."));
      const retrying = p.status === "failed" && p.retryable === true;
      if (p.status !== "pending" && !retrying) return void (await answer(`Đề nghị đã ${p.status}.`));
      if (this.o.now() > p.expiresAt) {
        p.status = "expired";
        p.retryable = false;
        this.save();
        await answer("Đã hết hạn.");
        if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n⌛ Hết hạn — không vào.`);
        return;
      }
      if (!approve) {
        p.status = "rejected";
        p.retryable = false;
        this.recordShadow({
          id: p.id, kind: "rejected", dir: p.dir, entry: p.entry, stop: p.stop, target: p.target,
          openedAt: p.createdAt, alignedDaily: p.copilot?.alignedDaily ?? null, keyTouchCount: p.copilot?.keyTouchCount ?? null,
          isNight: isNightVn(p.createdAt), actualR: null, shadowR: null, done: false, simFromBarTime: this.state.lastBarTime,
        });
        this.save();
        await answer("Đã bỏ qua.");
        if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n❌ Bạn đã bỏ qua.`);
        return;
      }
      // Đồng bộ lại cả chính bot lẫn bot chạy chung (phòng trường hợp bạn vừa đóng lệnh cũ trên sàn rồi bấm ✅ ngay).
      if (this.o.venue && this.o.isTradingReady()) {
        if (this.state.working) await this.manageWorking();
        if (this.state.position) await this.managePosition();
      }
      await this.o.syncPeer();
      const stillBusy = this.state.position
        ? "đang có vị thế mở"
        : this.state.working
          ? "đang có lệnh chờ LIMIT"
          : this.o.peerHolding();
      if (stillBusy) {
        const msg = `⚠️ Chưa vào vì ${stillBusy} trên ${this.o.symbol.toUpperCase()}. Đóng/huỷ lệnh cũ trước rồi bấm ✅ lại.`;
        await answer(msg);
        if (callbackId) await sendTelegram(this.o.telegram, msg, undefined);
        return;
      }
      await answer(retrying ? "Đang thử lại…" : "Đang đặt lệnh…");
      const result = await this.execute(p, retrying);
      if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n${result}`, this.retryButtons(p));
      else await sendTelegram(this.o.telegram, result + this.retryHint(p), undefined);
    });
  }

  /** Lỗi sàn còn trong hạn → nút 🔁 Thử lại (gửi lại qua `decide`) / ❌ Bỏ qua. */
  private retryButtons(p: FxProposal): InlineButton[] | undefined {
    if (p.status !== "failed" || !p.retryable) return undefined;
    return [
      { text: "🔁 Thử lại", data: `fx:y:${p.id}` },
      { text: "❌ Bỏ qua", data: `fx:n:${p.id}` },
    ];
  }

  private retryHint(p: FxProposal): string {
    return this.retryButtons(p) ? `\nGõ /yes_${p.id} để thử lại (tới ${vnTime(p.expiresAt)}) hoặc /no_${p.id} để bỏ.` : "";
  }

  // ── dời SL trailing (hỏi ý) ────────────────────────────────────────────
  private isTrailId(id: string): boolean {
    return id.startsWith(`${this.idPrefix}_sl`);
  }

  private trailText(pos: FxPosition, ask: FxTrailAsk): string {
    const lockedR = (pos.dir === "long" ? ask.price - pos.entry : pos.entry - ask.price) / Math.abs(pos.entry - pos.stop);
    return [
      `🛡 Dời SL trailing? ${pos.dir === "long" ? "LONG" : "SHORT"} ${this.o.symbol.toUpperCase()} (phần còn lại sau khi chốt)`,
      `Swing M15 ${fmt(ask.swingPrice)} → SL mới ${fmt(ask.price)} (đang ${fmt(pos.slNow)})`,
      `Vào ${fmt(pos.entry)} · SL mới khoá ${lockedR >= 0 ? "+" : ""}${lockedR.toFixed(2)}R phần còn lại`,
    ].join("\n");
  }

  /** Có mức trailing mới: 00:00–06:00 dời ngay; còn lại hỏi ý, mức mới thay đề nghị đang chờ. */
  private async askTrail(price: number, swingPrice: number, swingTime: number, closeTime: number): Promise<void> {
    const pos = this.state.position!;
    const prev = pos.trailAsk;
    const ask: FxTrailAsk = {
      id: `${this.idPrefix}_sl${closeTime.toString(36)}`, price, swingPrice,
      expiresAt: this.o.now() + TRAIL_CONFIRM_MS, messageId: null,
    };
    pos.trailSwingTime = swingTime;
    pos.trailAsk = ask;
    if (prev && this.state.editingId === prev.id) this.state.editingId = null;
    this.save();
    if (prev?.messageId) {
      await editTelegramText(this.o.telegram, prev.messageId, `${this.trailText(pos, prev)}\n\n↪️ Đã có mức mới ${fmt(price)} — xem tin bên dưới.`);
    }
    if (isNightVn(closeTime)) {
      await this.applyTrail("🌙 00:00–06:00 — tự dời, không hỏi");
      return;
    }
    const text = `${this.trailText(pos, ask)}\n\nBấm trong 15 phút (tới ${vnTime(ask.expiresAt)}); không bấm thì bot tự dời.`;
    ask.messageId = await sendTelegramButtons(this.o.telegram, text, [
      { text: "✅ Dời SL", data: `fx:y:${ask.id}` },
      { text: "✏️ Sửa", data: `fx:e:${ask.id}` },
      { text: "❌ Giữ SL cũ", data: `fx:n:${ask.id}` },
    ]);
    if (ask.messageId == null) {
      await sendTelegram(this.o.telegram, `${text}\n\n(Không gửi được nút. Gõ /yes_${ask.id}, /edit_${ask.id} hoặc /no_${ask.id})`, undefined);
    }
    this.save();
  }

  /**
   * Dời SL về mức của đề nghị đang chờ (hoặc `price` bạn gõ) rồi đóng đề nghị. Giá đã qua mức đó
   * thì không dời — đặt STOP ở đó sẽ khớp ngay. `notify` gửi thêm tin mới (sửa tin cũ không kêu).
   */
  private async applyTrail(how: string, price?: number, notify = true): Promise<void> {
    const pos = this.state.position!;
    const ask = pos.trailAsk!;
    const level = price ?? ask.price;
    const mark = (await this.o.venue!.getPosition(this.o.symbol)).markPrice;
    pos.trailAsk = null;
    if (this.state.editingId === ask.id) this.state.editingId = null;
    this.save();
    const old = pos.slNow;
    let line: string;
    if (pos.dir === "long" ? level >= mark : level <= mark) {
      line = `⚠️ Không dời SL: giá ${fmt(mark)} đã qua mức ${fmt(level)} — giữ SL ${fmt(old)}.`;
    } else if (await this.moveStop(level)) {
      line = `🛡 ${how} — SL ${fmt(old)} → ${fmt(level)}.`;
    } else {
      line = "⚠️ Dời SL lỗi — kiểm tra sàn!";
    }
    if (ask.messageId) await editTelegramText(this.o.telegram, ask.messageId, `${this.trailText(pos, ask)}\n\n${line}`);
    if (notify || !ask.messageId) await sendTelegram(this.o.telegram, line, undefined);
  }

  private decideTrail(id: string, approve: boolean, callbackId?: string): Promise<void> {
    return this.serial(async () => {
      const answer = (text: string) => (callbackId ? answerTelegramCallback(this.o.telegram, callbackId, text) : sendTelegram(this.o.telegram, text, undefined));
      const pos = this.state.position;
      const ask = pos?.trailAsk;
      if (!pos || !ask || ask.id !== id) return void (await answer("Đề nghị dời SL không còn hiệu lực."));
      if (approve) {
        await answer("Đang dời SL…");
        await this.applyTrail("✅ Bạn đồng ý", undefined, callbackId == null);
        return;
      }
      pos.trailAsk = null;
      if (this.state.editingId === id) this.state.editingId = null;
      this.save();
      await answer(`Giữ SL ${fmt(pos.slNow)}.`);
      if (ask.messageId) await editTelegramText(this.o.telegram, ask.messageId, `${this.trailText(pos, ask)}\n\n❌ Bạn giữ SL cũ ${fmt(pos.slNow)}.`);
    });
  }

  private startTrailEdit(id: string, callbackId?: string): Promise<void> {
    return this.serial(async () => {
      const answer = (text: string) => (callbackId ? answerTelegramCallback(this.o.telegram, callbackId, text) : Promise.resolve());
      const pos = this.state.position;
      const ask = pos?.trailAsk;
      if (!pos || !ask || ask.id !== id) return void (await answer("Đề nghị dời SL không còn hiệu lực."));
      // Đang gõ thì bot không tự dời giữa chừng: tính lại 15 phút từ lúc bấm.
      ask.expiresAt = this.o.now() + TRAIL_CONFIRM_MS;
      this.state.editingId = id;
      this.save();
      await answer("Gõ giá SL mới vào khung chat.");
      await sendTelegram(this.o.telegram, [
        `✏️ Sửa SL trailing — đề xuất ${fmt(ask.price)}, SL đang ${fmt(pos.slNow)}`,
        `Gõ giá SL mới, ví dụ: sl ${plain(ask.price)}`,
        `Gõ huỷ để thôi sửa. Tới ${vnTime(ask.expiresAt)} chưa gõ thì bot tự dời về ${fmt(ask.price)}.`,
      ].join("\n"), undefined);
    });
  }

  /** Giá SL bạn gõ sau khi bấm ✏️ ở đề nghị dời SL. Gọi trong serial. */
  private async handleTrailText(id: string, text: string): Promise<boolean> {
    const pos = this.state.position;
    const ask = pos?.trailAsk;
    if (!pos || !ask || ask.id !== id) {
      this.state.editingId = null;
      this.save();
      await sendTelegram(this.o.telegram, "Đề nghị dời SL không còn hiệu lực — không sửa nữa.", undefined);
      return true;
    }
    if (/^\s*(huỷ|hủy|huy|cancel)\s*$/iu.test(text)) {
      this.state.editingId = null;
      this.save();
      await sendTelegram(this.o.telegram, `Đã thôi sửa. Các nút vẫn dùng được; tới ${vnTime(ask.expiresAt)} không bấm thì bot tự dời về ${fmt(ask.price)}.`, undefined);
      return true;
    }
    const price = parseEditText(text)?.stop ?? parsePrice(text);
    if (price == null) {
      await sendTelegram(this.o.telegram, `Không đọc được giá. Ví dụ: sl ${plain(ask.price)} — hoặc gõ huỷ.`, undefined);
      return true;
    }
    const ref = this.candles.at(-1)?.close ?? ask.price;
    const long = pos.dir === "long";
    const why = Math.abs(price - ref) / ref > MAX_EDIT_DEVIATION
      ? `SL ${fmt(price)} lệch ${((Math.abs(price - ref) / ref) * 100).toFixed(0)}% so với giá hiện tại ${fmt(ref)} — gõ nhầm?`
      : (long ? price >= ref : price <= ref)
        ? `SL của ${long ? "LONG phải dưới" : "SHORT phải trên"} giá hiện tại ${fmt(ref)}`
        : null;
    if (why) {
      await sendTelegram(this.o.telegram, `⚠️ Không sửa: ${why}\nGõ lại, hoặc gõ huỷ.`, undefined);
      return true;
    }
    await this.applyTrail("✏️ Bạn sửa", price);
    return true;
  }

  // ── quản trị chủ động (#37 / RBkUWzoStvg): cắt sớm đóng qua Key, nhây 6 nến, nhắc 22h30 ──
  private async checkActiveManagement(bar: Candle, closeTime: number): Promise<void> {
    const pos = this.state.position;
    if (!pos) return;
    const long = pos.dir === "long";
    const risk = Math.abs(pos.entry - pos.stop);
    if (!(risk > 0)) return;
    const curR = (long ? bar.close - pos.entry : pos.entry - bar.close) / risk;
    const psl = positiveStopPrice(pos.entry, pos.dir, this.o.positiveStopBufferFrac);

    // 1) Đóng nến ngược qua Key khi chưa chốt phần 1 (RBkUWzoStvg: cắt -0.2R..-0.5R thay vì chịu đủ -1R).
    if (!pos.partialDone && !pos.earlyCutAlerted && pos.keyPrice != null) {
      const closedBeyondKey = long ? bar.close < pos.keyPrice : bar.close > pos.keyPrice;
      if (closedBeyondKey && curR < 0 && curR > -0.9) {
        pos.earlyCutAlerted = true;
        await this.sendMgmtAsk(
          "early-cut",
          [
            `⚠️ CẢNH BÁO CẮT SỚM (RBkUWzoStvg) · ${pos.dir.toUpperCase()} ${this.o.symbol.toUpperCase()}`,
            `Nến M15 đóng ${fmt(bar.close)} — vượt ngược qua Key ${fmt(pos.keyPrice)} (${curR.toFixed(2)}R).`,
            `Thay vì chờ dính Hard SL ${fmt(pos.stop)} (-1.0R), bạn có thể cắt sớm giữ đạn cho nhịp trap sau.`,
          ].join("\n"),
          null,
          closeTime,
        );
        return;
      }
    }

    // 2) Anti-Nhây (#37): sau 6 nến M15 (90p) chưa đi nổi +0.5R mà quay lại đóng âm.
    if (!pos.partialDone && !pos.nhayAlerted && (pos.barsSinceOpen ?? 0) >= NHAY_BARS) {
      if ((pos.maxFavorableR ?? 0) < 0.5 && curR < 0 && curR > -0.9) {
        pos.nhayAlerted = true;
        await this.sendMgmtAsk(
          "nhay",
          [
            `⏳ CẢNH BÁO GIÁ NHÂY (#37) · ${pos.dir.toUpperCase()} ${this.o.symbol.toUpperCase()}`,
            `Đã ${pos.barsSinceOpen} nến M15 chưa chạy quá +0.5R (MFE +${(pos.maxFavorableR ?? 0).toFixed(2)}R), hiện đóng ${fmt(bar.close)} (${curR.toFixed(2)}R).`,
            `Theo #37: bẫy thật thường chạy ngay; nhây lâu coi chừng chưa đủ hàng.`,
          ].join("\n"),
          null,
          closeTime,
        );
        return;
      }
    }

    // 3) Nhắc 22:30 VN trước khi ngủ (RBkUWzoStvg): chỉ nhắc khi SL chưa vào vùng dương — KHÔNG tự đóng.
    const parts = new Date(closeTime).toLocaleString("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    });
    const mTime = /^(\d{2}\/\d{2}\/\d{4}),?\s+(\d{2}):(\d{2})/.exec(parts);
    if (mTime) {
      const [, dateKey, hhStr, mmStr] = mTime;
      const hh = Number(hhStr) % 24;
      const mm = Number(mmStr);
      const slNotPositive = long ? pos.slNow <= pos.entry : pos.slNow >= pos.entry;
      if (hh === 22 && mm >= 30 && mm < 45 && pos.sleepAlertDate !== dateKey && slNotPositive) {
        pos.sleepAlertDate = dateKey;
        const canLockPos = long ? bar.close > psl : bar.close < psl;
        await this.sendMgmtAsk(
          "sleep",
          [
            `🌙 NHẮC 22:30 TRƯỚC KHI NGỦ · ${pos.dir.toUpperCase()} ${this.o.symbol.toUpperCase()}`,
            `Vào ${fmt(pos.entry)} · giá hiện ${fmt(bar.close)} (${curR >= 0 ? "+" : ""}${curR.toFixed(2)}R) · SL đang ${fmt(pos.slNow)} (chưa dương).`,
            canLockPos
              ? `Có thể khoá SL dương ${fmt(psl)} (cộng phí) để ngủ ngon, hoặc giữ nguyên.`
              : `Lệnh chưa đủ biên khoá SL dương — bạn chọn đóng trước khi ngủ hay giữ SL gốc.`,
          ].join("\n"),
          canLockPos ? psl : null,
          closeTime,
        );
      }
    }
  }

  private async sendMgmtAsk(kind: FxMgmtAsk["kind"], text: string, posSl: number | null, closeTime: number): Promise<void> {
    const pos = this.state.position!;
    const id = `${this.idPrefix}_mg${closeTime.toString(36)}`;
    const buttons: InlineButton[] = [];
    if (posSl != null) buttons.push({ text: `🔒 SL dương ${fmt(posSl)}`, data: `fx:b:${id}` });
    buttons.push({ text: kind === "sleep" ? "✂️ Đóng lệnh" : "✂️ Cắt sớm", data: `fx:c:${id}` });
    buttons.push({ text: "✅ Giữ SL gốc", data: `fx:k:${id}` });
    const messageId = await sendTelegramButtons(this.o.telegram, text, buttons);
    if (messageId == null) await sendTelegram(this.o.telegram, text, undefined);
    pos.mgmtAsk = { id, kind, text, posSl, messageId };
    this.save();
  }

  /** Xử lý nút quản trị chủ động: c = cắt sớm, b = dời SL dương, k = giữ SL gốc. */
  decideMgmt(id: string, action: "c" | "b" | "k", callbackId?: string): Promise<void> {
    return this.serial(async () => {
      const answer = (text: string) => (callbackId ? answerTelegramCallback(this.o.telegram, callbackId, text) : sendTelegram(this.o.telegram, text, undefined));
      const pos = this.state.position;
      const ask = pos?.mgmtAsk;
      if (!pos || !ask || ask.id !== id) return void (await answer("Cảnh báo này không còn hiệu lực."));
      const done = async (line: string) => {
        if (ask.messageId) await editTelegramText(this.o.telegram, ask.messageId, `${ask.text}\n\n${line}`);
      };

      if (action === "k") {
        pos.mgmtAsk = null;
        this.save();
        await answer(`Giữ SL ${fmt(pos.slNow)}.`);
        await done(`✅ Bạn chọn giữ SL gốc ${fmt(pos.slNow)}.`);
        return;
      }

      if (action === "b") {
        const venue = this.o.venue;
        if (!venue || ask.posSl == null) return void (await answer("Không thể dời SL dương lúc này."));
        const mark = (await venue.getPosition(this.o.symbol)).markPrice;
        const okSide = pos.dir === "long" ? ask.posSl < mark : ask.posSl > mark;
        if (!okSide) {
          await answer(`Giá ${fmt(mark)} đã quay qua mức SL dương ${fmt(ask.posSl)}.`);
          return;
        }
        await answer("Đang dời SL dương…");
        const moved = await this.moveStop(ask.posSl);
        pos.mgmtAsk = null;
        this.save();
        const line = moved ? `🔒 Đã khoá SL dương ${fmt(ask.posSl)} (cộng phí).` : "⚠️ Dời SL dương lỗi — kiểm tra sàn!";
        await done(line);
        return;
      }

      // action === "c": cắt sớm chủ động bằng marketClose
      const venue = this.o.venue;
      if (!venue) return void (await answer("Không có kết nối sàn."));
      await answer("Đang cắt lệnh…");
      try {
        const vPos = await venue.getPosition(this.o.symbol);
        const amt = Math.abs(vPos.positionAmt);
        await venue.cancelAllAlgoOpenOrders(this.o.symbol);
        await venue.cancelAllOpenOrders(this.o.symbol);
        if (amt > 0) await venue.marketClose(this.o.symbol, closeSide(pos.dir), venue.roundQty(this.o.symbol, amt));
        pos.mgmtAsk = null;
        await done("✂️ Bạn đã cắt lệnh chủ động.");
        await this.finishPosition("bạn cắt sớm chủ động");
      } catch (err) {
        const line = `⚠️ Cắt lệnh lỗi: ${errMsg(err)} — kiểm tra sàn!`;
        await done(line);
        await sendTelegram(this.o.telegram, line, undefined);
      }
    });
  }

  // ── đặt lệnh ───────────────────────────────────────────────────────────
  /** Thực thi đề nghị đã được đồng ý (hoặc tự vào ban đêm). Trả một dòng kết quả cho caption. */
  private async execute(p: FxProposal, retrying = false): Promise<string> {
    const fail = (why: string, retryable = false) => {
      p.status = "failed";
      p.note = why;
      p.retryable = retryable;
      this.save();
      this.journal({ event: "rejected", proposal: p.id, why });
      return `⚠️ Không vào: ${why}`;
    };
    if (!this.canTrade()) return fail(this.blocked ?? "giao dịch thật chưa sẵn sàng");
    const peerBusy = this.o.peerHolding();
    if (peerBusy) return fail(peerBusy);
    if (this.state.position || this.state.working) return fail("đang có lệnh khác");
    const venue = this.o.venue!;
    const sym = this.o.symbol;
    try {
      if (retrying) {
        // Lần trước báo lỗi nhưng lệnh vẫn có thể đã lọt lên sàn (timeout) → đối soát trước,
        // thấy vị thế/lệnh lạ thì KHOÁ chứ không đặt thêm lệnh thứ hai.
        await this.reconcile();
        if (this.blocked) return fail(this.blocked);
      }
      const venuePos = await venue.getPosition(sym);
      if (venuePos.positionAmt !== 0) {
        await this.reconcile();
        return fail("sàn đang có vị thế không phải của FX Dream");
      }
      const price = venuePos.markPrice;
      const long = p.dir === "long";
      if (long ? price <= p.stop || price >= p.target : price >= p.stop || price <= p.target) {
        return fail(`giá ${fmt(price)} đã vượt SL hoặc TP`);
      }
      const plannedEntry = p.kind === "market" ? price : p.entry;
      const f = venue.getFilters(sym);
      const stopDist = Math.abs(plannedEntry - venue.roundPrice(sym, p.stop));
      const qty = venue.roundQty(sym, this.riskUsdFor(p) / stopDist);
      if (!(qty >= f.minQty)) return fail(`khối lượng ${qty} < tối thiểu ${f.minQty}`);
      if (qty * plannedEntry < f.minNotional) return fail(`notional $${fmt(qty * plannedEntry)} < tối thiểu $${f.minNotional}`);
      const eq = await venue.getEquity();
      const leverage = pickLeverage(stopDist / plannedEntry, this.o.maxLeverage);
      const margin = (qty * plannedEntry) / leverage;
      if (margin > eq.available * 0.95) {
        return fail(`cần ký quỹ $${fmt(margin)} (đòn bẩy ${leverage}x) > khả dụng $${fmt(eq.available)}`);
      }
      await venue.setLeverage(sym, leverage);
      const levNote = ` · ${leverage}x, ký quỹ ~$${fmt(margin)}`;

      if (p.kind === "limit") {
        const order = await venue.limitOrder(sym, openSide(p.dir), qty, p.entry, `fx${p.id}`);
        p.status = "approved";
        this.state.working = {
          proposalId: p.id, orderId: order.orderId, dir: p.dir, qty, edge: p.entry, stop: p.stop,
          target: p.target, partial: p.partial, expiresAt: p.expiresAt, placedAt: this.o.now(), riskUsd: qty * stopDist,
          keyPrice: p.keyPrice,
        };
        this.closeOtherPending(p.id);
        this.save();
        this.journal({ event: "limit-placed", proposal: p.id, orderId: order.orderId, qty, price: p.entry, leverage });
        if (order.status === "FILLED") {
          await this.manageWorking();
          return `✅ LIMIT khớp ngay ${qty} @ ${fmt(order.avgPrice || p.entry)} · SL ${fmt(p.stop)} · TP ${fmt(p.target)}${levNote}`;
        }
        return `✅ Đã đặt LIMIT ${qty} @ ${fmt(p.entry)}${levNote} — tự huỷ lúc ${vnTime(p.expiresAt)} nếu chưa khớp.`;
      }

      const fill = await venue.marketOrder(sym, openSide(p.dir), qty, `fx${p.id}`);
      if (!(fill.executedQty > 0)) return fail(`MARKET không khớp (${fill.status})`, true);
      p.status = "approved";
      const avg = fill.avgPrice || price;
      this.closeOtherPending(p.id);
      const protectedMsg = await this.openPosition(p, fill.executedQty, avg);
      return protectedMsg + levNote;
    } catch (err) {
      return fail(`lỗi sàn: ${errMsg(err)}`, true);
    }
  }

  private closeOtherPending(keepId: string): void {
    for (const other of this.state.proposals) {
      if (other.id === keepId || other.status !== "pending") continue;
      other.status = "skipped";
      other.note = "đã có lệnh khác";
      if (other.messageId) void editTelegramCaption(this.o.telegram, other.messageId, `${this.caption(other)}\n\n⏸ Bỏ qua — đã vào lệnh khác.`);
    }
  }

  /** Khớp xong: đặt SL (bắt buộc), TP, chốt một phần. Trả dòng kết quả. */
  private async openPosition(p: Pick<FxProposal, "id" | "dir" | "stop" | "target" | "partial" | "branch" | "keyPrice">, qty: number, entry: number): Promise<string> {
    const venue = this.o.venue!;
    const sym = this.o.symbol;
    let slAlgoId: number;
    try {
      slAlgoId = await this.retry(() => venue.stopMarketClose(sym, closeSide(p.dir), p.stop));
    } catch (err) {
      await this.emergencyClose(p.dir, qty);
      this.journal({ event: "emergency-close", proposal: p.id, why: errMsg(err) });
      return `🚨 Đặt SL lỗi → ĐÃ ĐÓNG KHẨN CẤP (${errMsg(err)})`;
    }
    let tpNote = "";
    try {
      await this.retry(() => venue.takeProfitMarketClose(sym, closeSide(p.dir), p.target));
    } catch (err) {
      tpNote = ` · ⚠️ TP chưa đặt được (${errMsg(err)})`;
    }
    const f = venue.getFilters(sym);
    let partialQty = 0;
    let partialNote = "";
    const fraction = this.o.params.partialFraction ?? 0.5;
    const partialPct = Math.round(fraction * 100);
    if (p.partial != null) {
      partialQty = venue.roundQty(sym, qty * fraction);
      if (partialQty >= f.minQty && partialQty < qty) {
        try {
          await this.retry(() => venue.takeProfitMarketReduce(sym, closeSide(p.dir), p.partial!, partialQty));
        } catch (err) {
          partialQty = 0;
          partialNote = ` · ⚠️ chốt ${partialPct}% chưa đặt được (${errMsg(err)})`;
        }
      } else {
        partialQty = 0;
        partialNote = ` · khối lượng quá nhỏ để chốt ${partialPct}%`;
      }
    }
    const riskUsd = qty * Math.abs(entry - p.stop);
    const recent8 = this.candles.slice(-8);
    const structureRef = recent8.length
      ? (p.dir === "long" ? Math.max(...recent8.map((c) => c.high)) : Math.min(...recent8.map((c) => c.low)))
      : null;
    this.state.working = null;
    this.state.position = {
      proposalId: p.id, dir: p.dir, qty, entry, stop: p.stop, slNow: p.stop, target: p.target,
      partial: partialQty > 0 ? p.partial : null, partialQty, partialDone: false, slAlgoId,
      openedAt: this.o.now(), riskUsd, branch: p.branch,
      keyPrice: p.keyPrice ?? null,
      structureRef,
      slDuongLocked: false,
      openedBarTime: this.state.lastBarTime,
      barsSinceOpen: 0,
      maxFavorableR: 0,
    };
    this.save();
    this.journal({ event: "opened", proposal: p.id, branch: p.branch, dir: p.dir, qty, entry, stop: p.stop, target: p.target, riskUsd });
    return `✅ ĐÃ VÀO ${p.dir === "long" ? "LONG" : "SHORT"} ${qty} @ ${fmt(entry)} · SL ${fmt(p.stop)} · TP ${fmt(p.target)} · rủi ro thật $${riskUsd.toFixed(2)}${tpNote}${partialNote}`;
  }

  // ── quản lý ────────────────────────────────────────────────────────────
  private async manageWorking(): Promise<void> {
    const w = this.state.working;
    if (!w) return;
    const venue = this.o.venue!;
    const order = await venue.getOrder(this.o.symbol, w.orderId);
    const p = this.state.proposals.find((x) => x.id === w.proposalId);
    const base = {
      id: w.proposalId, dir: w.dir, stop: w.stop, target: w.target, partial: w.partial,
      branch: p?.branch ?? ("key-lower-high" as FxBranch), keyPrice: w.keyPrice ?? p?.keyPrice ?? null,
    };
    if (order.status === "FILLED") {
      const msg = await this.openPosition(base, order.executedQty, order.avgPrice || w.edge);
      await sendTelegram(this.o.telegram, `📥 LIMIT ĐÃ KHỚP\n${msg}`, undefined);
      await this.markPhoto(p, `📥 LIMIT ĐÃ KHỚP\n${msg}`);
      return;
    }
    const expired = this.o.now() >= w.expiresAt;
    if (order.status === "PARTIALLY_FILLED" && expired) {
      await venue.cancelOrder(this.o.symbol, w.orderId);
      const msg = await this.openPosition(base, order.executedQty, order.avgPrice || w.edge);
      await sendTelegram(this.o.telegram, `📥 LIMIT khớp MỘT PHẦN rồi hết hạn — giữ phần đã khớp\n${msg}`, undefined);
      await this.markPhoto(p, `📥 LIMIT khớp MỘT PHẦN rồi hết hạn\n${msg}`);
      return;
    }
    if (order.status === "NEW" && expired) {
      await venue.cancelOrder(this.o.symbol, w.orderId);
      const after = await venue.getOrder(this.o.symbol, w.orderId);
      if (after.executedQty > 0) {
        const msg = await this.openPosition(base, after.executedQty, after.avgPrice || w.edge);
        await sendTelegram(this.o.telegram, `📥 LIMIT khớp ngay lúc huỷ — giữ phần đã khớp\n${msg}`, undefined);
        await this.markPhoto(p, `📥 LIMIT khớp ngay lúc huỷ\n${msg}`);
        return;
      }
      this.state.working = null;
      this.save();
      this.journal({ event: "limit-expired", proposal: w.proposalId });
      await sendTelegram(this.o.telegram, `⌛ LIMIT ${fmt(w.edge)} hết hạn, giá không quay lại — đã huỷ.`, undefined);
      await this.markPhoto(p, `⌛ Hết hạn lúc ${vnTime(w.expiresAt)}, giá không quay lại — ĐÃ HUỶ LIMIT.`);
      return;
    }
    if (order.status === "CANCELED" || order.status === "EXPIRED" || order.status === "REJECTED") {
      this.state.working = null;
      this.save();
      if (order.executedQty > 0) {
        const msg = await this.openPosition(base, order.executedQty, order.avgPrice || w.edge);
        await sendTelegram(this.o.telegram, `📥 LIMIT bị huỷ ngoài bot nhưng đã khớp một phần\n${msg}`, undefined);
        await this.markPhoto(p, `📥 LIMIT bị huỷ ngoài bot, đã khớp một phần\n${msg}`);
        return;
      }
      await sendTelegram(this.o.telegram, `ℹ️ LIMIT ${fmt(w.edge)} bị huỷ/từ chối ngoài bot (${order.status}).`, undefined);
      await this.markPhoto(p, `ℹ️ LIMIT bị huỷ/từ chối ngoài bot (${order.status}).`);
    }
  }

  /** Kết cục của lệnh chờ ghi luôn vào ảnh gốc — ảnh không còn nói "tự huỷ lúc …" sau khi đã huỷ. */
  private async markPhoto(p: FxProposal | undefined, line: string): Promise<void> {
    if (p?.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n${line}`);
  }

  private async managePosition(): Promise<void> {
    const pos = this.state.position;
    if (!pos) return;
    const venue = this.o.venue!;
    const venuePos = await venue.getPosition(this.o.symbol);
    const amt = Math.abs(venuePos.positionAmt);
    if (amt === 0) {
      await this.finishPosition();
      return;
    }
    // Chốt một phần đã khớp (khối lượng giảm) → dời SL Dương (#37: cộng bù phí 2 chiều + đệm nhỏ; nếu giá đã giật gần thì lùi về giá vào).
    if (!pos.partialDone && pos.partialQty > 0 && amt <= pos.qty - pos.partialQty * 0.99) {
      pos.partialDone = true;
      this.save();
      const rawPosSl = positiveStopPrice(pos.entry, pos.dir, this.o.positiveStopBufferFrac);
      const posSl = this.o.venue!.roundPrice(this.o.symbol, rawPosSl);
      const canPos = pos.dir === "long" ? venuePos.markPrice > posSl : venuePos.markPrice < posSl;
      const targetSl = canPos ? posSl : pos.entry;
      const moved = await this.moveStop(targetSl);
      const partialPct = Math.round((this.o.params.partialFraction ?? 0.5) * 100);
      const partialR = this.o.params.partialAtR ?? 2;
      await sendTelegram(
        this.o.telegram,
        `💰 Đã chốt ${partialPct}% ở ${fmt(pos.partial!)} (+${partialR}R). ${moved ? `SL phần còn lại dời về ${targetSl !== pos.entry ? "SL dương" : "giá vào"} ${fmt(targetSl)}.` : "⚠️ Dời SL lỗi — kiểm tra sàn!"}`,
        undefined,
      );
      return;
    }
    await this.ensureStop();
    const ask = this.state.position?.trailAsk;
    if (ask && this.o.now() >= ask.expiresAt) await this.applyTrail("⏱ 15 phút không trả lời — bot tự dời");
  }

  /** Còn vị thế mà mất SL trên sàn (bị huỷ tay, lỗi) → đặt lại. */
  private async ensureStop(): Promise<void> {
    const pos = this.state.position;
    if (!pos) return;
    const venue = this.o.venue!;
    const algos = await venue.getOpenAlgoOrders(this.o.symbol);
    if (algos.some((o) => o.orderType === "STOP_MARKET")) return;
    try {
      pos.slAlgoId = await this.retry(() => venue.stopMarketClose(this.o.symbol, closeSide(pos.dir), pos.slNow));
      this.save();
      await sendTelegram(this.o.telegram, `🛡 SL ${fmt(pos.slNow)} không còn trên sàn — đã đặt lại.`, undefined);
    } catch (err) {
      await this.emergencyClose(pos.dir, pos.qty);
      await sendTelegram(this.o.telegram, `🚨 Không đặt lại được SL → ĐÃ ĐÓNG KHẨN CẤP (${errMsg(err)})`, undefined);
    }
  }

  /** Huỷ SL cũ rồi đặt SL mới (Binance không cho hai STOP closePosition cùng phía). */
  private async moveStop(price: number): Promise<boolean> {
    const pos = this.state.position!;
    const venue = this.o.venue!;
    const sym = this.o.symbol;
    const old = pos.slNow;
    const stops = (await venue.getOpenAlgoOrders(sym)).filter((o) => o.orderType === "STOP_MARKET");
    for (const s of stops) await venue.cancelAlgoOrder(s.algoId);
    try {
      pos.slAlgoId = await this.retry(() => venue.stopMarketClose(sym, closeSide(pos.dir), price));
      pos.slNow = price;
      this.save();
      return true;
    } catch {
      try {
        pos.slAlgoId = await this.retry(() => venue.stopMarketClose(sym, closeSide(pos.dir), old));
        this.save();
      } catch (restoreErr) {
        await this.emergencyClose(pos.dir, pos.qty);
        this.journal({ event: "emergency-close", proposal: pos.proposalId, why: errMsg(restoreErr) });
      }
      return false;
    }
  }

  private async finishPosition(note?: string): Promise<void> {
    const pos = this.state.position!;
    const venue = this.o.venue!;
    const sym = this.o.symbol;
    try {
      await venue.cancelAllAlgoOpenOrders(sym);
      await venue.cancelAllOpenOrders(sym);
    } catch (err) {
      console.error("[FX Dream] dọn lệnh sau khi đóng lỗi:", errMsg(err));
    }
    let pnl: number | null = null;
    let fee = 0;
    let exitPrice: number | null = null;
    try {
      const fills = await venue.getUserTrades(sym, pos.openedAt - 60_000);
      const closing = fills.filter((t) => t.realizedPnl !== 0);
      pnl = closing.reduce((s, t) => s + t.realizedPnl, 0);
      fee = fills.reduce((s, t) => s + t.commission, 0);
      const q = closing.reduce((s, t) => s + t.qty, 0);
      exitPrice = q > 0 ? closing.reduce((s, t) => s + t.price * t.qty, 0) / q : null;
    } catch (err) {
      console.error("[FX Dream] đọc fill lỗi:", errMsg(err));
    }
    const grossR = pnl != null ? pnl / pos.riskUsd : null;
    const partialPct = Math.round((this.o.params.partialFraction ?? 0.5) * 100);
    const posSl = this.o.venue!.roundPrice(this.o.symbol, positiveStopPrice(pos.entry, pos.dir, this.o.positiveStopBufferFrac));
    const isAtBeOrPos = pos.partialDone && (pos.slNow === pos.entry || pos.slNow === posSl);
    const reason = note === "bạn cắt sớm chủ động"
      ? "bạn cắt sớm chủ động"
      : exitPrice == null
        ? "đã đóng"
        : Math.abs(exitPrice - pos.target) < Math.abs(exitPrice - pos.slNow)
          ? "chạm TP"
          : isAtBeOrPos
            ? `${pos.slNow !== pos.entry ? "SL dương" : "SL về giá vào"} sau khi chốt ${partialPct}%`
            : pos.partialDone
              ? `Trailing SL sau khi chốt ${partialPct}%`
              : "chạm SL";
    if (pos.mgmtAsk?.messageId) {
      await editTelegramText(this.o.telegram, pos.mgmtAsk.messageId, `${pos.mgmtAsk.text}\n\n🏁 Vị thế đã đóng.`);
    }
    if (pos.trailAsk) {
      if (this.state.editingId === pos.trailAsk.id) this.state.editingId = null;
      if (pos.trailAsk.messageId) {
        await editTelegramText(this.o.telegram, pos.trailAsk.messageId, `${this.trailText(pos, pos.trailAsk)}\n\n🏁 Vị thế đã đóng — không dời nữa.`);
      }
    }
    const origProp = this.state.proposals.find((x) => x.id === pos.proposalId);
    const isEarlyCut = note === "bạn cắt sớm chủ động";
    this.recordShadow({
      id: pos.proposalId,
      kind: isEarlyCut ? "early-cut" : origProp?.auto ? "auto-night" : "approved",
      dir: pos.dir,
      entry: pos.entry,
      stop: pos.stop,
      target: pos.target,
      openedAt: pos.openedAt,
      alignedDaily: origProp?.copilot?.alignedDaily ?? null,
      keyTouchCount: origProp?.copilot?.keyTouchCount ?? null,
      isNight: origProp ? isNightVn(origProp.createdAt) : false,
      actualR: grossR,
      shadowR: isEarlyCut ? null : grossR,
      done: !isEarlyCut,
      simFromBarTime: this.state.lastBarTime,
    });
    this.state.position = null;
    this.save();
    this.journal({ event: "closed", proposal: pos.proposalId, pnl, fee, grossR, exitPrice, reason, note });
    await sendTelegram(
      this.o.telegram,
      [
        `${grossR != null && grossR > 0 ? "🏁✅" : "🏁"} ĐÃ ĐÓNG ${pos.dir === "long" ? "LONG" : "SHORT"} ${sym.toUpperCase()} — ${reason}${note && note !== reason ? ` (${note})` : ""}`,
        `Vào ${fmt(pos.entry)}${exitPrice != null ? ` → ra ${fmt(exitPrice)}` : ""}`,
        grossR != null
          ? `R thuần ${grossR >= 0 ? "+" : ""}${grossR.toFixed(2)}R ($${pnl!.toFixed(2)}) · phí $${fee.toFixed(2)} · sau phí $${(pnl! - fee).toFixed(2)}`
          : "Không đọc được kết quả từ sàn — xem lịch sử lệnh Binance.",
      ].join("\n"),
      undefined,
    );
  }

  private async expireProposals(): Promise<void> {
    const now = this.o.now();
    const editing = this.state.proposals.find((x) => x.id === this.state.editingId);
    const editingTrail = this.state.editingId != null && this.state.editingId === this.state.position?.trailAsk?.id;
    if (this.state.editingId && !editingTrail && (!editing || editing.status !== "pending" || now > editing.expiresAt)) {
      this.state.editingId = null;
      this.save();
    }
    for (const p of this.state.proposals) {
      if (p.status === "failed" && p.retryable && now > p.expiresAt) {
        p.retryable = false;
        this.save();
        if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n⚠️ Không vào: ${p.note}\n⌛ Hết hạn thử lại.`);
        continue;
      }
      if (p.status !== "pending" || now <= p.expiresAt) continue;
      p.status = "expired";
      this.recordShadow({
        id: p.id, kind: "expired", dir: p.dir, entry: p.entry, stop: p.stop, target: p.target,
        openedAt: p.createdAt, alignedDaily: p.copilot?.alignedDaily ?? null, keyTouchCount: p.copilot?.keyTouchCount ?? null,
        isNight: isNightVn(p.createdAt), actualR: null, shadowR: null, done: false, simFromBarTime: this.state.lastBarTime,
      });
      this.save();
      if (p.messageId) await editTelegramCaption(this.o.telegram, p.messageId, `${this.caption(p)}\n\n⌛ Hết hạn — bạn chưa trả lời, không vào.`);
    }
  }

  private async emergencyClose(dir: Dir, fallbackQty: number): Promise<void> {
    const venue = this.o.venue!;
    const sym = this.o.symbol;
    try { await venue.cancelAllOpenOrders(sym); } catch { /* vẫn cố đóng */ }
    try { await venue.cancelAllAlgoOpenOrders(sym); } catch { /* vẫn cố đóng */ }
    try {
      const p = await venue.getPosition(sym);
      const amt = Math.abs(p.positionAmt);
      if (amt > 0) await venue.marketClose(sym, closeSide(dir), venue.roundQty(sym, amt));
    } catch {
      await venue.marketClose(sym, closeSide(dir), fallbackQty);
    }
    this.state.position = null;
    this.state.working = null;
    this.save();
  }

  private async retry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
    let last: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        return await fn();
      } catch (err) {
        last = err;
        if (i < attempts - 1) await new Promise((r) => setTimeout(r, 700));
      }
    }
    throw last;
  }

  // ── báo cáo ────────────────────────────────────────────────────────────
  statusText(): string {
    const st = this.state;
    const bias = this.getBias();
    const biasStr = bias === "both" ? "cả 2 chiều" : bias === "off" ? "TẮT" : `CHỈ ${bias.toUpperCase()}`;
    const nightStr = this.getNightStrict() ? "STRICT (thuận Daily & Phát 1–2)" : "ALL";
    const slStr = this.getAutoSlDuongLl1() ? "BẬT" : "TẮT";
    const lines = [
      `🎯 FX Dream · ${this.o.symbol.toUpperCase()} · rủi ro $${this.o.riskUsd}/lệnh, tự vào đêm $${this.o.riskUsd / 2}`,
      `🧭 /bias ${biasStr} · 🌙 /night ${nightStr} · 🔒 /slduong LL1: ${slStr}`,
    ];
    lines.push(this.blocked ? `⛔ KHOÁ: ${this.blocked}` : this.canTrade() ? "Giao dịch thật: BẬT" : "ALERT-ONLY (chưa bật giao dịch thật)");
    lines.push(`Nến cuối đã xét: ${st.lastBarTime ? vnTime(st.lastBarTime) : "—"}`);
    if (st.position) {
      const p = st.position;
      const partialPct = Math.round((this.o.params.partialFraction ?? 0.5) * 100);
      lines.push(`Vị thế: ${p.dir.toUpperCase()} ${p.qty} @ ${fmt(p.entry)} · SL ${fmt(p.slNow)} · TP ${fmt(p.target)}${p.partialDone ? ` · đã chốt ${partialPct}%` : ""}${p.slDuongLocked ? " · đã khoá SL dương" : ""}`);
      if (p.trailAsk) lines.push(`Chờ bạn duyệt dời SL → ${fmt(p.trailAsk.price)} (tự dời lúc ${vnTime(p.trailAsk.expiresAt)})`);
    } else if (st.working) {
      lines.push(`Lệnh chờ: ${st.working.dir.toUpperCase()} ${st.working.qty} @ ${fmt(st.working.edge)} · hết hạn ${vnTime(st.working.expiresAt)}`);
    } else {
      const peerBusy = this.o.peerHolding();
      lines.push(peerBusy ? `⏸ Tạm nhường slot: ${peerBusy}.` : "Không có vị thế / lệnh chờ.");
    }
    const pending = st.proposals.filter((p) => p.status === "pending");
    if (pending.length) lines.push(`Đang chờ bạn duyệt: ${pending.length}`);
    if (this.activeEventKeys.length) {
      lines.push(`🔥 Event Key đang canh: ${this.activeEventKeys.map((ek) => `${ek.eventType} ${ek.dir.toUpperCase()} (${fmt(ek.zoneLow)}–${fmt(ek.zoneHigh)}, ${ek.touches}/${this.o.eventKeyParams.maxTouches})`).join(" · ")}`);
    }
    return lines.join("\n");
  }

  /** Danh sách vùng Event Key (FOMC/CPI/NFP) đang được theo dõi trên mã này (cho lệnh /events). */
  eventsText(): string {
    const sym = this.o.symbol.toUpperCase();
    if (!this.o.enableEventKeyBranch) return `• ${sym}: nhánh Event Key đang TẮT.`;
    if (!this.activeEventKeys.length) return `• ${sym}: chưa có Event Key nào đang canh.`;
    return this.activeEventKeys.map((ek) =>
      `• ${sym} ${ek.dir === "long" ? "🟢 LONG" : "🔴 SHORT"} 🔥 ${ek.eventType} (${vnTime(ek.eventTime)})\n  vùng gốc ${fmt(ek.zoneLow)}–${fmt(ek.zoneHigh)} · ${ek.departed ? "đã rời vùng, đang chờ retest" : "chưa rời đủ 0.8 ATR"} · chạm ${ek.touches}/${this.o.eventKeyParams.maxTouches} · HSD ${vnTime(ek.expiresAt)}`
    ).join("\n");
  }

  /** Báo cáo Shadow Outcome (/stats): đo trực tiếp hiệu quả mắt duyệt ✅ vs ❌, tự vào đêm & cắt sớm. */
  statsText(): string {
    const all = this.state.shadows ?? [];
    const sym = this.o.symbol.toUpperCase();
    if (!all.length) return `📊 /stats ${sym}: chưa có dữ liệu đối chứng (bot sẽ tự ghi từ các lệnh duyệt / bỏ qua / cắt sớm tới).`;
    const fmtGroup = (label: string, items: FxShadow[], useActual: boolean): string => {
      const vals = items.map((x) => (useActual ? x.actualR : x.shadowR)).filter((v): v is number => v != null);
      if (!vals.length) return `• ${label}: 0 lệnh xong (${items.length} đang chạy)`;
      const wins = vals.filter((v) => v > 0).length;
      const tot = vals.reduce((a, b) => a + b, 0);
      const avg = tot / vals.length;
      return `• ${label}: ${vals.length}L | WR ${Math.round((100 * wins) / vals.length)}% | ${tot >= 0 ? "+" : ""}${tot.toFixed(2)}R (${avg >= 0 ? "+" : ""}${avg.toFixed(2)}R/L)`;
    };

    const approved = all.filter((s) => s.kind === "approved");
    const autoNight = all.filter((s) => s.kind === "auto-night");
    const rejected = all.filter((s) => s.kind === "rejected");
    const expired = all.filter((s) => s.kind === "expired");
    const biasSkip = all.filter((s) => s.kind === "bias-skip");
    const earlyCut = all.filter((s) => s.kind === "early-cut");

    const lines = [
      `📊 SHADOW STATS · ${sym} (${all.length} bản ghi, ${all.filter((s) => !s.done).length} đang theo dõi)`,
      fmtGroup("✅ Bạn duyệt", approved, true),
      fmtGroup("❌ Bạn bỏ qua (Shadow)", rejected, false),
      fmtGroup("🌙 Tự vào ban đêm", autoNight, true),
    ];
    if (expired.length) lines.push(fmtGroup("⌛ Quá hạn không bấm (Shadow)", expired, false));
    if (biasSkip.length) lines.push(fmtGroup("🧭 Lọc /bias (Shadow)", biasSkip, false));

    // Đo độ lệch mắt duyệt (✅ − ❌)
    const appR = approved.map((x) => x.actualR).filter((v): v is number => v != null);
    const rejR = rejected.map((x) => x.shadowR).filter((v): v is number => v != null);
    if (appR.length && rejR.length) {
      const diff = (appR.reduce((a, b) => a + b, 0) / appR.length) - (rejR.reduce((a, b) => a + b, 0) / rejR.length);
      lines.push(`🎯 Độ lệch mắt duyệt (✅ − ❌): ${diff >= 0 ? "+" : ""}${diff.toFixed(2)}R/lệnh`);
    }

    // Đo số R tiết kiệm được từ cắt sớm
    const cutDone = earlyCut.filter((x) => x.done && x.actualR != null && x.shadowR != null);
    if (cutDone.length) {
      const act = cutDone.reduce((a, b) => a + b.actualR!, 0);
      const shd = cutDone.reduce((a, b) => a + b.shadowR!, 0);
      const saved = act - shd;
      lines.push(`✂️ Cắt sớm (${cutDone.length}L): thực ${act >= 0 ? "+" : ""}${act.toFixed(2)}R vs gồng ${shd >= 0 ? "+" : ""}${shd.toFixed(2)}R → ${saved >= 0 ? "TIẾT KIỆM +" : "MẤT "}${Math.abs(saved).toFixed(2)}R`);
    }

    // Phân tầng nhanh theo bối cảnh (trên toàn bộ bản ghi đã chốt)
    const doneAll = all.filter((s) => s.done && (s.actualR ?? s.shadowR) != null);
    const rOf = (s: FxShadow) => (s.actualR ?? s.shadowR)!;
    const fmtCtx = (lbl: string, xs: FxShadow[]) => {
      if (!xs.length) return null;
      const tot = xs.reduce((a, b) => a + rOf(b), 0);
      return `${lbl}: ${xs.length}L (${tot >= 0 ? "+" : ""}${tot.toFixed(1)}R)`;
    };
    const ctxParts = [
      fmtCtx("Thuận D1", doneAll.filter((s) => s.alignedDaily === true)),
      fmtCtx("Ngược D1", doneAll.filter((s) => s.alignedDaily === false)),
      fmtCtx("Phát 1–2", doneAll.filter((s) => s.keyTouchCount != null && s.keyTouchCount <= 2)),
      fmtCtx("Nhai ≥3", doneAll.filter((s) => s.keyTouchCount != null && s.keyTouchCount >= 3)),
    ].filter(Boolean);
    if (ctxParts.length) lines.push(`🧭 Bối cảnh: ${ctxParts.join(" · ")}`);
    return lines.join("\n");
  }
}
