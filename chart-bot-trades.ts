/**
 * chart-bot-trades.ts — Lệnh của bot cho chart UI, cùng khuôn với lệnh FX Dream đang vẽ (`KeyVolumeEntryView`):
 *
 *   1. Trend C7  — chạy lại đúng engine của bot (`runMtfC7`, `C7_MTF_CONFIG`) trên nến cũ.
 *   2. Event Key — nhánh tin FOMC/CPI/NFP của bot FX Dream, lớp Key Volume không có nhánh này.
 *   3. Lệnh thật — đọc nhật ký bot ghi ra khi khớp/đóng lệnh; file này chỉ có trên máy chạy bot.
 *
 * Hai loại đầu coi như mọi kèo đều được bấm ✅. Chỉ đọc: không khởi động bot, không gửi lệnh.
 */

import fs from "fs";
import path from "path";
import { Candle } from "./types";
import {
  EvidenceGeometry,
  EvidenceStage,
  KeyVolumeEntryView,
  fmtPrice,
  holdText,
  makeCo,
  round,
} from "./chart-keyvolume";
import { EventKeySignal, buildMegaEventCalendar, detectEventKeyAtLatest } from "./fxdream-event-key";
import {
  C7_MTF_CONFIG,
  H4Trade,
  HtfCompassBar,
  M15_BAR_MS,
  aggregateM15ToH1,
  closeChannel,
  computeHtfCompass,
  lookupCompassAt,
  runMtfC7,
} from "./h4-trend";

export type BotTradeView = Omit<KeyVolumeEntryView, "branch" | "target" | "exitReason"> & {
  bot: "c7" | "fxdream";
  /** true: đã khớp trên sàn, đọc từ nhật ký bot. false: chạy lại trên nến cũ. */
  real: boolean;
  branch: string;
  /** `null`: lệnh không đặt TP (Trend C7 giữ tới khi sóng H1 hết). */
  target: number | null;
};

const OPEN_LABEL = "Đang mở · R tạm tính theo giá hiện tại";
const C7_EXIT_LABELS: Record<string, string> = {
  stop: "Chạm SL",
  tp: "Chạm TP",
  "htf-exit": "Sóng H1 hết",
  "time-stop": "Giữ đủ hạn",
  open: OPEN_LABEL,
};

const VN_TIME = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function pct(entry: number, price: number): string {
  return `${round((Math.abs(price - entry) / entry) * 100, 2)}%`.replace(".", ",");
}

type TradeCore = Pick<BotTradeView, "id" | "bot" | "real" | "branch" | "dir" | "entryTime" | "entryPrice" | "initialSL" | "target" | "status" | "exitTime" | "exitPrice" | "exitReasonLabel" | "resultR">;

/** Ráp phần chung và chặng cuối "Kết thúc"; người gọi chỉ kể các chặng trước đó. */
function buildView(core: TradeCore, verdict: string, chain: string[], stages: EvidenceStage[], keyPrice: number | null = null): BotTradeView {
  const holdBars = Math.max(0, Math.round((core.exitTime - core.entryTime) / M15_BAR_MS));
  const span: EvidenceGeometry = {
    kind: "segment", startTime: core.entryTime, endTime: core.exitTime, priceA: core.entryPrice, priceB: core.exitPrice,
  };
  const open = core.status === "open";
  const all = [...stages, {
    n: String(stages.length + 1),
    title: "Kết thúc",
    items: [makeCo(
      open ? "Đang mở" : core.exitReasonLabel,
      open ? "info" : core.resultR >= 0 ? "pass" : "fail",
      `${open ? "Giá hiện tại" : "Thoát ở"} ${fmtPrice(core.exitPrice)} sau ${holdText(holdBars)}.`,
      span,
    )],
  }];
  return {
    ...core,
    resultR: round(core.resultR, 3),
    holdBars,
    keyId: null,
    keyPrice,
    summary: verdict,
    verdict,
    chain,
    stages: all,
    evidence: all.flatMap((stage) => stage.items),
    chartContext: null,
  };
}

function trendC7View(trade: H4Trade, m15: Candle[], compass: HtfCompassBar[]): BotTradeView {
  const cfg = C7_MTF_CONFIG;
  const long = trade.dir === "long";
  // Engine ghi giờ MỞ nến nhưng khớp ở giá ĐÓNG của nến đó, nên thời điểm khớp trễ một nến.
  const entryTime = trade.entryTime + M15_BAR_MS;
  let wave = compass.indexOf(lookupCompassAt(compass, entryTime)!);
  while (wave > 0 && compass[wave - 1].bias === compass[wave].bias) wave--;
  const channel = closeChannel(m15, trade.entryIndex - 1, cfg.m15BreakBars)!;
  const level = long ? channel.high : channel.low;
  const waveDays = (long ? cfg.htf.longEntryBars : cfg.htf.shortEntryBars) / 24;
  const beyond = long ? "trên đỉnh" : "dưới đáy";
  const breakHours = cfg.m15BreakBars / 4;

  return buildView(
    {
      id: `c7-${trade.entryTime}`,
      bot: "c7",
      real: false,
      branch: "trend-c7",
      dir: trade.dir,
      entryTime,
      entryPrice: trade.entryPrice,
      initialSL: trade.initialStop,
      target: null,
      status: trade.exitReason === "open" ? "open" : "closed",
      exitTime: trade.exitTime + M15_BAR_MS,
      exitPrice: trade.exitPrice,
      exitReasonLabel: C7_EXIT_LABELS[trade.exitReason],
      resultR: trade.grossR,
    },
    `Sóng H1 đang ${long ? "lên" : "xuống"}, nến M15 đóng ${beyond} ${breakHours} giờ: ${long ? "LONG" : "SHORT"} theo sóng, giữ tới khi sóng hết.`,
    [`Sóng H1 ${long ? "lên" : "xuống"}`, `M15 đóng ${beyond} ${breakHours} giờ`, "SL theo ATR H1", "Giữ tới khi sóng hết"],
    [
      {
        n: "1",
        title: "Hướng H1",
        items: [makeCo(
          `Sóng H1 đang ${long ? "lên" : "xuống"}`,
          "pass",
          `Nến H1 đóng ${beyond} ${waveDays} ngày lúc ${VN_TIME.format(compass[wave].closeTime)}, tới lúc vào lệnh sóng vẫn còn.`,
          { kind: "candle", startTime: compass[wave].openTime, endTime: compass[wave].openTime, priceA: trade.entryPrice },
        )],
      },
      {
        n: "2",
        title: "Vào lệnh",
        items: [makeCo(
          `Nến M15 đóng ${beyond} ${breakHours} giờ`,
          "pass",
          `Đóng ở ${fmtPrice(trade.entryPrice)}, ${long ? "cao" : "thấp"} hơn mọi giá đóng của ${cfg.m15BreakBars} nến trước (mức ${fmtPrice(level)}). Vào ngay ở giá đóng đó.`,
          { kind: "level", startTime: m15[trade.entryIndex - cfg.m15BreakBars].openTime, endTime: trade.entryTime, priceA: level },
        )],
      },
      {
        n: "3",
        title: "Dừng lỗ",
        items: [makeCo(
          `SL ${fmtPrice(trade.initialStop)}, cách giá vào ${pct(trade.entryPrice, trade.initialStop)}`,
          "pass",
          `Bằng ${cfg.slH1AtrMult} lần biên độ trung bình một nến H1 (ATR). SL đứng yên, không có TP.`,
          { kind: "level", startTime: trade.entryTime, endTime: trade.exitTime, priceA: trade.initialStop },
        )],
      },
    ],
  );
}

/** Mọi lệnh Trend C7 vào từ `displayStart`. `m15` phải là nến đã đóng và dài hơn khung hiển thị (xem `chart-payload.ts`). */
export function trendC7Trades(symbol: string, m15: Candle[], displayStart: number): BotTradeView[] {
  const h1 = aggregateM15ToH1(m15);
  const { trades, openTrade } = runMtfC7(symbol, m15, h1);
  const compass = computeHtfCompass(h1);
  return (openTrade ? [...trades, openTrade] : trades)
    .filter((trade) => trade.entryTime >= displayStart)
    .map((trade) => trendC7View(trade, m15, compass));
}

/** Đi tiếp từ nến sau nến vào tới khi chạm SL hoặc TP; cùng một nến chạm cả hai thì tính SL trước. */
function eventKeyView(signal: EventKeySignal, m15: Candle[]): BotTradeView {
  const long = signal.dir === "long";
  const from = m15.findIndex((candle) => candle.openTime > signal.triggerTime);
  let exit = { time: m15.at(-1)!.openTime, price: m15.at(-1)!.close, label: OPEN_LABEL, open: true };
  for (let i = from; i >= 0 && i < m15.length; i++) {
    const candle = m15[i];
    const stopHit = long ? candle.low <= signal.stop : candle.high >= signal.stop;
    if (stopHit || (long ? candle.high >= signal.target : candle.low <= signal.target)) {
      exit = { time: candle.openTime, price: stopHit ? signal.stop : signal.target, label: stopHit ? "Chạm SL" : "Chạm TP", open: false };
      break;
    }
  }
  const risk = Math.abs(signal.entry - signal.stop);
  return buildView(
    {
      id: signal.id,
      bot: "fxdream",
      real: false,
      branch: "event-key",
      dir: signal.dir,
      entryTime: signal.triggerTime + M15_BAR_MS,
      entryPrice: signal.entry,
      initialSL: signal.stop,
      target: signal.target,
      status: exit.open ? "open" : "closed",
      exitTime: exit.time + M15_BAR_MS,
      exitPrice: exit.price,
      exitReasonLabel: exit.label,
      resultR: ((exit.price - signal.entry) * (long ? 1 : -1)) / risk,
    },
    `Giá quay lại vùng gốc của nến tin ${signal.eventType} rồi bật ra: ${long ? "LONG" : "SHORT"} cùng chiều tin.`,
    [`Tin ${signal.eventType}`, "Rời vùng gốc", `Chạm lại lần ${signal.touchNumber}`, "Bật ra"],
    [
      {
        n: "1",
        title: "Nến tin",
        items: [makeCo(
          `Nến tin ${signal.eventType} lúc ${VN_TIME.format(signal.eventTime)}`,
          "pass",
          `Nến lớn, volume lớn, đi ${long ? "lên" : "xuống"}.`,
          { kind: "candle", startTime: signal.eventBarTime, endTime: signal.eventBarTime, priceA: signal.anchorPrice },
        )],
      },
      {
        n: "2",
        title: "Vào lệnh",
        items: [makeCo(
          `Chạm lại vùng gốc lần ${signal.touchNumber} rồi bật ra`,
          "pass",
          `Vùng ${fmtPrice(signal.zoneLow)}–${fmtPrice(signal.zoneHigh)}. Vào ở giá đóng nến bật ra.`,
          { kind: "zone", startTime: signal.eventBarTime, endTime: signal.triggerTime, priceA: signal.zoneLow, priceB: signal.zoneHigh },
        )],
      },
      {
        n: "3",
        title: "Dừng lỗ và mục tiêu",
        items: [makeCo(
          `SL ${fmtPrice(signal.stop)}, cách giá vào ${pct(signal.entry, signal.stop)}`,
          "pass",
          `TP cố định ở ${fmtPrice(signal.target)}, xa gấp ${round(Math.abs(signal.target - signal.entry) / risk, 1)} lần SL.`,
          { kind: "level", startTime: signal.triggerTime, endTime: exit.time, priceA: signal.stop },
        )],
      },
    ],
    signal.anchorPrice,
  );
}

/** Mọi lệnh nhánh tin FOMC/CPI/NFP vào từ `displayStart`. */
export function eventKeyTrades(m15: Candle[], displayStart: number): BotTradeView[] {
  return detectEventKeyAtLatest(m15, buildMegaEventCalendar()).signals
    .filter((signal) => signal.triggerTime >= displayStart)
    .map((signal) => eventKeyView(signal, m15));
}

/** Docker ghi nhật ký vào `trading-runtime/`; chạy tay bằng npm thì ghi ngay thư mục dự án. */
function readJournal(file: string): Record<string, any>[] {
  const dirs = [process.env.TRADING_DATA_DIR?.trim(), "trading-runtime", "."].filter((dir): dir is string => !!dir);
  const full = dirs.map((dir) => path.resolve(dir, file)).find((candidate) => fs.existsSync(candidate));
  if (!full) return [];
  return fs.readFileSync(full, "utf8").split("\n").flatMap((line) => {
    try {
      return [JSON.parse(line)];
    } catch {
      return []; // dòng trống, hoặc dòng cuối bot đang ghi dở
    }
  });
}

/** Lệnh đã khớp thật của cả hai bot. `last` là nến cuối, dùng tạm tính R cho lệnh đang mở. */
export function realBotTrades(symbol: string, last: Candle, displayStart: number): BotTradeView[] {
  const sources = [
    { bot: "c7" as const, file: `trend-c7-${symbol}-journal.jsonl` },
    { bot: "fxdream" as const, file: symbol === "btcusdt" ? "fxdream-trades.jsonl" : `fxdream-${symbol}-trades.jsonl` },
  ];
  return sources.flatMap(({ bot, file }) => {
    const events = readJournal(file);
    const closes = new Map(events.filter((e) => e.event === "closed").map((e) => [e.proposalId ?? e.proposal, e]));
    const opens = events.filter((e) => e.event === "opened");
    return opens.flatMap((o, i) => {
      const id = o.id ?? o.proposal;
      const c = closes.get(id);
      if (!c && i < opens.length - 1) {
        console.warn(`[chart] ${file}: lệnh ${id} không có dòng đóng, bỏ qua.`);
        return [];
      }
      const entryTime = Number(o.ts ?? o.at);
      if (entryTime < displayStart) return [];
      const long = o.dir === "long";
      const risk = Math.abs(o.entry - o.stop);
      const exitPrice = Number(c ? c.exit ?? c.exitPrice ?? o.entry : last.close);
      // Bot chỉ thấy vị thế biến mất trên sàn nên ghi là dính SL, kể cả khi bạn tự đóng hay đã dời SL.
      const beforeStop = ["stop", "chandelier-profit-sl", "chạm SL"].includes(c?.reason) && (exitPrice - o.stop) * (long ? 1 : -1) > 0.1 * risk;
      const reason = !c ? OPEN_LABEL
        : c.exit == null && c.exitPrice == null ? "Đã đóng, bot không đọc được giá thoát"
        : beforeStop ? "Đóng trước khi chạm SL gốc"
        : C7_EXIT_LABELS[c.reason] ?? String(c.reason);
      return [buildView(
        {
          id: `real-${id}`,
          bot,
          real: true,
          branch: bot === "c7" ? "trend-c7" : String(o.branch),
          dir: o.dir,
          entryTime,
          entryPrice: o.entry,
          initialSL: o.stop,
          target: o.target ?? null,
          status: c ? "closed" : "open",
          exitTime: c ? Number(c.ts ?? c.at) : last.openTime + M15_BAR_MS,
          exitPrice,
          exitReasonLabel: reason.charAt(0).toUpperCase() + reason.slice(1),
          resultR: Number(c?.grossR ?? ((exitPrice - o.entry) * (long ? 1 : -1)) / risk),
        },
        `Lệnh thật của bot ${bot === "c7" ? "Trend C7" : "FX Dream"}, giá khớp trên sàn.`,
        [],
        [{
          n: "1",
          title: "Khớp lệnh",
          items: [makeCo(
            `Vào ${fmtPrice(o.entry)}`,
            "pass",
            `SL ${fmtPrice(o.stop)}, cách giá vào ${pct(o.entry, o.stop)}. ${o.target == null ? "Không có TP." : `TP ${fmtPrice(o.target)}.`}`,
            { kind: "level", startTime: entryTime, endTime: c ? Number(c.ts ?? c.at) : last.openTime, priceA: o.stop },
          )],
        }],
      )];
    });
  });
}
