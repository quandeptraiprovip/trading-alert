/**
 * fxdream-event-key.ts — Nhánh thứ 5: `🔥 Event Key (FOMC / CPI / NFP)` (rút từ #44 & #25,
 * kiểm định 8 cổng tại `scripts/exp-event-key-stress.ts`). Chạy lại 23/12/2026 sau khi sửa lịch CPI/NFP theo BLS:
 * BTC + Vàng +0,32R/lệnh trước phí (t 1,8), sau phí +13,7R/112 lệnh (t 0,7); 7 mã crypto mù +2R/150 lệnh trước phí,
 * -16R sau phí. Tức lợi thế CHƯA được chứng minh.
 *
 * Cơ chế ZERO-LOOKAHEAD (100% khớp bản đã kiểm định):
 *   1. Chỉ đánh dấu Event Key ở ĐÚNG nến M15 chứa mốc công bố tin MEGA Mỹ (FOMC 14:00 ET, CPI 08:30 ET, NFP 08:30 ET)
 *      thoả: volume >= 1.8× trung vị 32 nến trước, biên độ >= 1.1× ATR, thân >= 35% biên độ.
 *   2. Vùng phòng thủ = nửa GỐC thân nến tin (`origin-half`: LONG `[min(open,low), mid]`, SHORT `[mid, max(open,high)]`),
 *      sống 5 ngày (480 nến M15), tối đa 2 lần chạm (Phát 1–2). Đóng nến xuyên quá vùng gốc 0.25 ATR → Key chết.
 *   3. Giá phải rời vùng >= 0.8 ATR trước khi trang bị retest.
 *   4. Khi giá hồi chạm vùng gốc & đóng nến M15 bật ra thuận chiều → bóp cò MARKET ở giá đóng,
 *      SL ngoài râu nến bật / gốc vùng (+0.2 ATR, lọc 0.2%–3.0%), TP = 3R.
 */

import fs from "fs";
import path from "path";
import { Candle, TF_MS } from "./types";
import { atrSeriesForward } from "./key-volume";

const M15_MS = TF_MS["15m"];
const DAY_MS = TF_MS["1d"];

export type MegaEventType = "FOMC" | "CPI" | "NFP";

export interface MegaEvent {
  time: number;
  type: MegaEventType;
}

export interface ActiveEventKey {
  dir: "long" | "short";
  eventType: MegaEventType;
  eventTime: number;
  eventBarTime: number;
  anchorPrice: number;
  zoneLow: number;
  zoneHigh: number;
  departed: boolean;
  touches: number;
  expiresAt: number;
}

export interface EventKeySignal {
  id: string;
  dir: "long" | "short";
  eventType: MegaEventType;
  eventTime: number;
  eventBarTime: number;
  triggerTime: number;
  anchorPrice: number;
  zoneLow: number;
  zoneHigh: number;
  entry: number;
  stop: number;
  target: number;
  touchNumber: number;
}

export interface EventKeyParams {
  volMult: number;
  rangeAtr: number;
  bodyFrac: number;
  maxAgeDays: number;
  maxTouches: number;
  tpR: number;
  minStopPct: number;
  maxStopPct: number;
}

export const EVENT_KEY_CONFIG: EventKeyParams = {
  volMult: 1.8,
  rangeAtr: 1.1,
  bodyFrac: 0.35,
  maxAgeDays: 5,
  maxTouches: 2,
  tpR: 3,
  minStopPct: 0.002,
  maxStopPct: 0.03,
};

/** Giờ mùa hè Mỹ (America/New_York): Chủ nhật thứ 2 tháng 3 → Chủ nhật đầu tháng 11. */
function isUsDst(y: number, m: number, d: number): boolean {
  if (m < 3 || m > 11) return false;
  if (m > 3 && m < 11) return true;
  if (m === 3) return d >= 1 + ((7 - new Date(Date.UTC(y, 2, 1)).getUTCDay()) % 7) + 7;
  return d < 1 + ((7 - new Date(Date.UTC(y, 10, 1)).getUTCDay()) % 7);
}

/** Đổi ngày YYYY-MM-DD + giờ phút ET (New York) sang UTC ms. */
export function etDateToUtcMs(dateStr: string, hourEt: number, minEt: number): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hourEt + (isUsDst(y, m, d) ? 4 : 5), minEt, 0, 0);
}

/** Ngày ra tuyên bố lãi suất FOMC chính thức của Federal Reserve (2020–01/2028, 14:00 ET). */
const OFFICIAL_FOMC_DATES: string[] = [
  // 2020
  "2020-01-29","2020-03-03","2020-03-15","2020-04-29","2020-06-10","2020-07-29","2020-09-16","2020-11-05","2020-12-16",
  // 2021
  "2021-01-27","2021-03-17","2021-04-28","2021-06-16","2021-07-28","2021-09-22","2021-11-03","2021-12-15",
  // 2022
  "2022-01-26","2022-03-16","2022-05-04","2022-06-15","2022-07-27","2022-09-21","2022-11-02","2022-12-14",
  // 2023
  "2023-02-01","2023-03-22","2023-05-03","2023-06-14","2023-07-26","2023-09-20","2023-11-01","2023-12-13",
  // 2024
  "2024-01-31","2024-03-20","2024-05-01","2024-06-12","2024-07-31","2024-09-18","2024-11-07","2024-12-18",
  // 2025
  "2025-01-29","2025-03-19","2025-05-07","2025-06-18","2025-07-30","2025-09-17","2025-10-29","2025-12-10",
  // 2026
  "2026-01-28","2026-03-18","2026-04-29","2026-06-17","2026-07-29","2026-09-16","2026-10-28","2026-12-09",
  // 2027 (7 kỳ họp có quyết định lãi suất; kỳ 26-27/10 là họp chiến lược không công bố lãi suất) + kỳ đầu 2028
  "2027-01-27","2027-03-17","2027-04-28","2027-06-09","2027-07-28","2027-09-15","2027-11-17","2028-01-26",
];

/** Ngày công bố US CPI chính thức của BLS (2020–2027, 08:30 ET). */
export const OFFICIAL_CPI_DATES: string[] = [
  // 2020
  "2020-01-14","2020-02-13","2020-03-11","2020-04-10","2020-05-12","2020-06-10",
  "2020-07-14","2020-08-12","2020-09-11","2020-10-13","2020-11-12","2020-12-10",
  // 2021
  "2021-01-13","2021-02-10","2021-03-10","2021-04-13","2021-05-12","2021-06-10",
  "2021-07-13","2021-08-11","2021-09-14","2021-10-13","2021-11-10","2021-12-10",
  // 2022
  "2022-01-12","2022-02-10","2022-03-10","2022-04-12","2022-05-11","2022-06-10",
  "2022-07-13","2022-08-10","2022-09-13","2022-10-13","2022-11-10","2022-12-13",
  // 2023
  "2023-01-12","2023-02-14","2023-03-14","2023-04-12","2023-05-10","2023-06-13",
  "2023-07-12","2023-08-10","2023-09-13","2023-10-12","2023-11-14","2023-12-12",
  // 2024
  "2024-01-11","2024-02-13","2024-03-12","2024-04-10","2024-05-15","2024-06-12",
  "2024-07-11","2024-08-14","2024-09-11","2024-10-10","2024-11-13","2024-12-11",
  // 2025 (shutdown T10/2025)
  "2025-01-15","2025-02-12","2025-03-12","2025-04-10","2025-05-13","2025-06-11",
  "2025-07-15","2025-08-12","2025-09-11","2025-10-24","2025-12-18",
  // 2026
  "2026-01-13","2026-02-13","2026-03-11","2026-04-10","2026-05-12","2026-06-10",
  "2026-07-14","2026-08-12","2026-09-11","2026-10-14","2026-11-10","2026-12-10",
  // 2027 (lịch BLS chính thức)
  "2027-01-13","2027-02-11","2027-03-10","2027-04-13","2027-05-12","2027-06-10",
  "2027-07-14","2027-08-11","2027-09-14","2027-10-14","2027-11-10","2027-12-10",
];

/** Các tháng BLS KHÔNG công bố NFP vào thứ Sáu đầu tháng (lịch chính thức 2020–2027); null = tháng đó không có bản tin. */
const NFP_DATE_OVERRIDES: Record<string, string | null> = {
  "2020-01": "2020-01-10", "2020-05": "2020-05-08", "2020-07": "2020-07-02", "2021-01": "2021-01-08", "2021-10": "2021-10-08",
  "2022-07": "2022-07-08", "2023-03": "2023-03-10", "2023-12": "2023-12-08", "2024-03": "2024-03-08",
  "2025-01": "2025-01-10", "2025-07": "2025-07-03", "2025-10": null, "2025-11": "2025-11-20", "2025-12": "2025-12-16",
  "2026-01": "2026-01-09", "2026-02": "2026-02-11", "2026-05": "2026-05-08", "2026-07": "2026-07-02",
  "2027-01": "2027-01-08", "2027-10": "2027-10-08",
};

/** Ngày ra NFP của tháng `m` (1–12) năm `y`: theo lịch BLS, ngoài ra là thứ Sáu đầu tháng. */
export function nfpDate(y: number, m: number): string | null {
  const month = `${y}-${String(m).padStart(2, "0")}`;
  if (month in NFP_DATE_OVERRIDES) return NFP_DATE_OVERRIDES[month];
  let d = 1;
  while (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 5) d++;
  if (m === 7 && d === 4) d = 3;
  if (m === 1 && d === 1) d = 8;
  return `${month}-${String(d).padStart(2, "0")}`;
}

let cachedDefaultEvents: MegaEvent[] | null = null;

/** Lịch FOMC + CPI + NFP chính thức (2020–2028+), cộng thêm file `event-calendar.json` nếu người dùng tự bổ sung. */
export function buildMegaEventCalendar(dataDir?: string, extraEvents?: MegaEvent[]): MegaEvent[] {
  if (!cachedDefaultEvents) {
    const evs: MegaEvent[] = [
      ...OFFICIAL_FOMC_DATES.map((d) => ({ time: etDateToUtcMs(d, 14, 0), type: "FOMC" as const })),
      ...OFFICIAL_CPI_DATES.map((d) => ({ time: etDateToUtcMs(d, 8, 30), type: "CPI" as const })),
    ];
    for (let y = 2020; y <= 2030; y++) {
      for (let m = 1; m <= 12; m++) {
        const date = nfpDate(y, m);
        if (date) evs.push({ time: etDateToUtcMs(date, 8, 30), type: "NFP" });
      }
    }
    cachedDefaultEvents = evs.sort((a, b) => a.time - b.time);
  }

  let merged = cachedDefaultEvents;
  const custom: MegaEvent[] = [];
  if (dataDir) {
    const customFile = path.join(dataDir, "event-calendar.json");
    try {
      if (fs.existsSync(customFile)) {
        const parsed = JSON.parse(fs.readFileSync(customFile, "utf8")) as { date?: string; time?: number; type: MegaEventType }[];
        for (const item of parsed) {
          if (item.time != null && Number.isFinite(item.time)) {
            custom.push({ time: item.time, type: item.type });
          } else if (item.date) {
            const hr = item.type === "FOMC" ? 14 : 8;
            const mn = item.type === "FOMC" ? 0 : 30;
            custom.push({ time: etDateToUtcMs(item.date, hr, mn), type: item.type });
          }
        }
      }
    } catch (err) {
      console.error("[EventKey] đọc event-calendar.json lỗi:", err instanceof Error ? err.message : String(err));
    }
  }
  if (extraEvents?.length) custom.push(...extraEvents);
  if (custom.length) {
    const seen = new Set<string>();
    merged = [...merged, ...custom]
      .sort((a, b) => a.time - b.time)
      .filter((e) => {
        const k = `${e.type}:${e.time}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  }
  return merged;
}

/** Trả `count` sự kiện FOMC/CPI/NFP sắp tới tính từ `nowMs`. */
export function nextMegaEvents(nowMs: number, count = 4, dataDir?: string, extraEvents?: MegaEvent[]): MegaEvent[] {
  const all = buildMegaEventCalendar(dataDir, extraEvents);
  return all.filter((e) => e.time >= nowMs).slice(0, count);
}

/**
 * Quét tuần tự cửa sổ nến M15 ĐÃ ĐÓNG (`0..L`, zero-lookahead) để:
 *   - trả về tín hiệu `signal` NẾU ĐÚNG nến cuối cùng `L` vừa đóng kích hoạt retest Event Key;
 *   - trả về danh sách `activeKeys` đang được theo dõi (hiển thị trên `/events` và `/status`);
 *   - trả về `signals`: mọi tín hiệu trong cửa sổ, cho chart UI vẽ lại (bot chỉ dùng `signal`).
 */
export function detectEventKeyAtLatest(
  bars: Candle[],
  events: MegaEvent[],
  params: EventKeyParams = EVENT_KEY_CONFIG,
): { signal: EventKeySignal | null; activeKeys: ActiveEventKey[]; signals: EventKeySignal[] } {
  const L = bars.length - 1;
  if (L < 40 || !events.length) return { signal: null, activeKeys: [], signals: [] };

  const atr = atrSeriesForward(bars);
  const maxAgeBars = params.maxAgeDays * 96;
  const evMap = new Map<number, MegaEvent>();
  let ptr = 0;
  for (let i = 40; i <= L; i++) {
    const t0 = bars[i].openTime;
    const t1 = t0 + M15_MS;
    while (ptr < events.length && events[ptr].time < t0 - M15_MS) ptr++;
    for (let k = ptr; k < events.length && events[k].time <= t1; k++) {
      if (events[k].time >= t0 && events[k].time < t1) {
        evMap.set(i, events[k]);
        break;
      }
    }
  }

  interface InternalKey {
    dir: "long" | "short";
    ev: MegaEvent;
    eventBarTime: number;
    anchorPrice: number;
    zl: number;
    zh: number;
    ci: number;
    ex: number;
    dep: boolean;
    tc: number;
    lt: number;
  }

  const keys: InternalKey[] = [];
  let lastTradeIdx = -100;
  const signals: EventKeySignal[] = [];

  for (let i = 40; i <= L; i++) {
    const b = bars[i];
    const a = atr[i];
    if (!(a > 0)) continue;

    // 1) Nếu nến i trùng giờ công bố FOMC/CPI/NFP -> tạo Event Key nếu đủ lực.
    const ev = evMap.get(i);
    if (ev) {
      const pv = bars.slice(i - 32, i).map((x) => x.volume).sort((x, y) => x - y);
      const mv = pv[pv.length >> 1] || 0;
      const rg = b.high - b.low;
      const bd = Math.abs(b.close - b.open);
      const volOk = params.volMult <= 0 || (mv > 0 && b.volume >= params.volMult * mv);
      if (volOk && rg >= params.rangeAtr * a && bd >= params.bodyFrac * rg) {
        const dir: "long" | "short" = b.close > b.open ? "long" : "short";
        const mid = (b.open + b.close) / 2;
        keys.push({
          dir,
          ev,
          eventBarTime: b.openTime,
          anchorPrice: b.open,
          zl: dir === "long" ? Math.min(b.open, b.low) : mid,
          zh: dir === "long" ? mid : Math.max(b.open, b.high),
          ci: i,
          ex: i + maxAgeBars,
          dep: false,
          tc: 0,
          lt: i,
        });
      }
    }

    // 2) Cập nhật trạng thái rời vùng / chết / retest trên từng Event Key.
    for (let k = keys.length - 1; k >= 0; k--) {
      const ek = keys[k];
      if (i > ek.ex || ek.tc >= params.maxTouches) {
        keys.splice(k, 1);
        continue;
      }
      if (i <= ek.ci + 1) continue;
      const long = ek.dir === "long";
      // Đóng cửa xuyên thủng gốc vùng Event Key -> Key chết.
      if (long ? b.close < ek.zl - 0.25 * a : b.close > ek.zh + 0.25 * a) {
        keys.splice(k, 1);
        continue;
      }
      if (!ek.dep) {
        if (long ? b.close >= ek.zh + 0.8 * a : b.close <= ek.zl - 0.8 * a) ek.dep = true;
        continue;
      }
      const touch = long
        ? b.low <= ek.zh + 0.15 * a && b.low >= ek.zl - 0.25 * a
        : b.high >= ek.zl - 0.15 * a && b.high <= ek.zh + 0.25 * a;
      const bounce = long
        ? b.close > b.open && b.close > ek.zh
        : b.close < b.open && b.close < ek.zl;
      if (touch && bounce && i - ek.lt >= 4 && i - lastTradeIdx >= 8) {
        ek.tc++;
        ek.lt = i;
        const entry = b.close;
        const stop = long ? Math.min(b.low, ek.zl) - 0.2 * a : Math.max(b.high, ek.zh) + 0.2 * a;
        const risk = Math.abs(entry - stop);
        const sf = risk / entry;
        if (sf >= params.minStopPct && sf <= params.maxStopPct) {
          lastTradeIdx = i;
          signals.push({
            id: `ev-${ek.ev.type.toLowerCase()}-${ek.eventBarTime}-${b.openTime}`,
            dir: ek.dir,
            eventType: ek.ev.type,
            eventTime: ek.ev.time,
            eventBarTime: ek.eventBarTime,
            triggerTime: b.openTime,
            anchorPrice: ek.anchorPrice,
            zoneLow: ek.zl,
            zoneHigh: ek.zh,
            entry,
            stop,
            target: long ? entry + params.tpR * risk : entry - params.tpR * risk,
            touchNumber: ek.tc,
          });
        }
      }
    }
  }

  const activeKeys: ActiveEventKey[] = keys
    .filter((ek) => ek.tc < params.maxTouches)
    .map((ek) => ({
      dir: ek.dir,
      eventType: ek.ev.type,
      eventTime: ek.ev.time,
      eventBarTime: ek.eventBarTime,
      anchorPrice: ek.anchorPrice,
      zoneLow: ek.zl,
      zoneHigh: ek.zh,
      departed: ek.dep,
      touches: ek.tc,
      expiresAt: ek.eventBarTime + params.maxAgeDays * DAY_MS,
    }));

  const last = signals.at(-1);
  return { signal: last?.triggerTime === bars[L].openTime ? last : null, activeKeys, signals };
}
