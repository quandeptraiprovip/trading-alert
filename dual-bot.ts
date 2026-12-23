/**
 * dual-bot.ts — Chạy SONG SONG cả 2 bot trong CÙNG 1 tiến trình (1 tài khoản Binance + 1 token Telegram):
 *   1. Trend `C7` (H1 7d/14d → M15 Brk 6h, SL 2×ATR_H1) — `H4TrendLive`
 *   2. `FX Dream` (4 nhánh Key-Volume + 🔥 Event Key FOMC/CPI/NFP + Copilot) — `FxDreamLive`
 *
 * Ưu điểm khi gộp chung 1 tiến trình:
 *   - 1 vòng `getUpdates` Telegram duy nhất → định tuyến rạch ròi nút `h4:` (C7) và `fx:` (FX Dream),
 *     không bao giờ xung đột 409 Conflict hay cướp nút bấm của nhau.
 *   - Khoá chéo từng mã (`peerHolding`): khi bot này đang giữ vị thế hoặc lệnh chờ LIMIT trên BTCUSDT
 *     thì bot kia tự nhường slot (không đè lệnh, không báo nhầm "vị thế lạ"), trong khi XAUUSDT vẫn độc lập.
 *   - Cả 2 bot đều tuân cùng quy tắc: ban ngày 06:00–24:00 VN bắt buộc duyệt tay (hỗ trợ sửa entry/SL/TP +
 *     tự tính lại đòn bẩy & volume; sửa entry thì thành LIMIT), đêm khuya 00:00–06:00 VN tự vào lệnh với 1/2 volume.
 *
 * Chạy: npm run bot:dual
 */

import "./load-env";
import crypto from "crypto";
import { createBinanceFromEnv } from "./binance-futures";
import { LiveTrader, loadExecConfig } from "./live-trade";
import { KEY_VOLUME_CONFIG } from "./key-volume";
import { EVENT_KEY_CONFIG, nextMegaEvents } from "./fxdream-event-key";
import { FxDreamLive, MacroBias } from "./fxdream-live";
import { C7_MTF_CONFIG, H1_TREND_CONFIG, H4_TREND_CONFIG, TrendPreset } from "./h4-trend";
import { H4TrendLive } from "./h4-trend-live";
import { dropsWeekendBars, goldClosedNy } from "./market-hours";
import { buildLine } from "./build-info";
import { answerTelegramCallback, escapeMarkdown, getTelegramUpdates, loadTelegramConfig, sendTelegram } from "./telegram";

const logTimeVn = (): string => new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
for (const level of ["log", "warn", "error"] as const) {
  const orig = console[level].bind(console);
  console[level] = (...args: unknown[]) => orig(`[${logTimeVn()}]`, ...args);
}

const DATA_DIR = process.env.TRADING_DATA_DIR?.trim() || process.cwd();
const SYMBOLS = [...new Set((process.env.DUAL_SYMBOLS ?? process.env.FXDREAM_SYMBOLS ?? "btcusdt,xauusdt")
  .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
const symbolsLabel = SYMBOLS.map((s) => s.toUpperCase()).join(" + ");

const telegram = loadTelegramConfig();
const TRADING_ENABLED = (process.env.TRADING_ENABLED ?? "false").toLowerCase() === "true";
const TESTNET = (process.env.BINANCE_TESTNET ?? "true").toLowerCase() !== "false";

const FX_RISK_USD = (() => {
  const n = parseFloat(process.env.FXDREAM_RISK_USD ?? "5");
  return Number.isFinite(n) && n > 0 ? n : 5;
})();
const C7_RISK_USD = (() => {
  const n = parseFloat(process.env.H4_TREND_RISK_USD ?? process.env.FXDREAM_RISK_USD ?? "5");
  return Number.isFinite(n) && n > 0 ? n : 5;
})();

function loadPreset(): TrendPreset {
  const raw = (process.env.TREND_PRESET ?? "c7").trim().toLowerCase();
  if (raw === "h1" || raw === "a2") return "h1";
  if (raw === "h4") return "h4";
  return "c7";
}
const PRESET = loadPreset();
const PRESET_LABEL = PRESET === "c7" ? "C7 (H1→M15)" : PRESET === "h1" ? "A2 (H1 7d/14d)" : "H4 (T90/180)";
const APPROVAL_WINDOW_C7 = PRESET === "c7" ? "30 phút" : PRESET === "h1" ? "1 giờ" : "4 giờ";

const MAX_LEVERAGE = 20;
const TICK_MS = 10_000;
const COMMAND_POLL_MS = 3_000;
const DATA_STALE_MS = 10 * 60_000;

const execCfg = loadExecConfig();
const binance = TRADING_ENABLED ? createBinanceFromEnv() : null;
const trader = binance ? new LiveTrader(binance, execCfg) : null;
let tradingReady = false;

const FX_FP = crypto.createHash("sha256").update(JSON.stringify({ kv: KEY_VOLUME_CONFIG, ev: EVENT_KEY_CONFIG })).digest("hex").slice(0, 6);
const C7_FP = crypto.createHash("sha256").update(JSON.stringify({ preset: PRESET, cfg: PRESET === "c7" ? C7_MTF_CONFIG : PRESET === "h1" ? H1_TREND_CONFIG : H4_TREND_CONFIG })).digest("hex").slice(0, 6);

const fxBySym = new Map<string, FxDreamLive>();
const c7BySym = new Map<string, H4TrendLive>();

for (const symbol of SYMBOLS) {
  const fx = new FxDreamLive({
    symbol,
    venue: binance,
    telegram,
    riskUsd: FX_RISK_USD,
    maxLeverage: MAX_LEVERAGE,
    dataDir: DATA_DIR,
    isTradingReady: () => tradingReady,
    stateName: symbol === "btcusdt" ? "fxdream" : `fxdream-${symbol}`,
    marketClosed: dropsWeekendBars(symbol) ? goldClosedNy : undefined,
    nightStrictDefault: true,
    autoSlDuongLl1Default: true,
    enableEventKeyBranch: true,
    peerHolding: () => {
      const st = c7BySym.get(symbol)?.getState();
      if (st?.position) return `bot Trend ${PRESET_LABEL} đang giữ vị thế`;
      if (st?.working) return `bot Trend ${PRESET_LABEL} đang có lệnh chờ LIMIT`;
      return null;
    },
    syncPeer: async () => {
      await c7BySym.get(symbol)?.syncFromExchange();
    },
  });

  const c7 = new H4TrendLive({
    symbol,
    preset: PRESET,
    cfg: PRESET === "h1" ? H1_TREND_CONFIG : H4_TREND_CONFIG,
    c7Cfg: C7_MTF_CONFIG,
    venue: binance,
    telegram,
    riskUsd: C7_RISK_USD,
    maxLeverage: MAX_LEVERAGE,
    dataDir: DATA_DIR,
    isTradingReady: () => tradingReady,
    marketClosed: dropsWeekendBars(symbol) ? goldClosedNy : undefined,
    autoNightEntry: true,
    peerHolding: () => {
      const st = fxBySym.get(symbol)?.snapshot();
      if (st?.position) return "bot FX Dream đang giữ vị thế";
      if (st?.working) return "bot FX Dream đang có lệnh chờ LIMIT";
      return null;
    },
    syncPeer: async () => {
      await fxBySym.get(symbol)?.syncFromExchange();
    },
  });

  fxBySym.set(symbol, fx);
  c7BySym.set(symbol, c7);
}

const fxs = SYMBOLS.map((s) => fxBySym.get(s)!);
const c7s = SYMBOLS.map((s) => c7BySym.get(s)!);

async function cancelAllEditsExcept(keep?: FxDreamLive | H4TrendLive): Promise<void> {
  for (const f of fxs) if (f !== keep) await f.cancelEdit();
  for (const c of c7s) if (c !== keep) await c.cancelEdit();
}

async function handleTextAny(text: string): Promise<boolean> {
  for (const c of c7s) if (await c.handleText(text)) return true;
  for (const f of fxs) if (await f.handleText(text)) return true;
  return false;
}

function parseBiasValue(raw: string): MacroBias | null {
  const v = raw.trim().toLowerCase();
  if (v === "long" || v === "buy" || v === "mua") return "long";
  if (v === "short" || v === "sell" || v === "ban" || v === "bán") return "short";
  if (v === "both" || v === "all" || v === "ca2" || v === "cả2" || v === "2") return "both";
  if (v === "off" || v === "tat" || v === "tắt" || v === "pause") return "off";
  return null;
}

async function handleBiasCommand(text: string): Promise<string> {
  const parts = text.trim().split(/\s+/).slice(1);
  if (!parts.length) {
    return [
      "🧭 /bias FX Dream hiện tại:",
      ...fxs.map((f, i) => `• ${SYMBOLS[i].toUpperCase()}: ${f.getBias().toUpperCase()}`),
      "",
      "Đổi hướng: /bias btc long | /bias xau short | /bias all both | /bias btc off",
    ].join("\n");
  }
  if (parts.length === 1) {
    const val = parseBiasValue(parts[0]);
    if (val) return (await Promise.all(fxs.map((f) => f.setBias(val)))).join("\n");
    return "Cú pháp: /bias [btc|xau|all] <long|short|both|off>";
  }
  const target = parts[0].toLowerCase();
  const val = parseBiasValue(parts[1]);
  if (!val) return "Hướng không hợp lệ. Dùng: long | short | both | off";
  if (target === "all" || target === "tatca") return (await Promise.all(fxs.map((f) => f.setBias(val)))).join("\n");
  const idx = SYMBOLS.findIndex((s) => s === target || s.replace(/usdt$/, "") === target);
  if (idx < 0) return `Không tìm thấy mã "${parts[0]}". Mã đang chạy: ${symbolsLabel}`;
  return fxs[idx].setBias(val);
}

async function handleNightCommand(text: string): Promise<string> {
  const arg = text.trim().split(/\s+/)[1]?.toLowerCase();
  if (!arg) {
    return [
      "🌙 Chế độ tự vào ban đêm FX Dream (00:00–06:00):",
      ...fxs.map((f, i) => `• ${SYMBOLS[i].toUpperCase()}: ${f.getNightStrict() ? "STRICT (thuận Daily & Phát 1–2)" : "ALL"}`),
      "",
      "Đổi chế độ: /night strict | /night all",
    ].join("\n");
  }
  if (arg === "strict" || arg === "chat" || arg === "on") return (await Promise.all(fxs.map((f) => f.setNightStrict(true)))).join("\n");
  if (arg === "all" || arg === "off" || arg === "tatca") return (await Promise.all(fxs.map((f) => f.setNightStrict(false)))).join("\n");
  return "Cú pháp: /night strict | /night all";
}

async function handleSlDuongCommand(text: string): Promise<string> {
  const arg = text.trim().split(/\s+/)[1]?.toLowerCase();
  if (!arg) {
    return [
      "🔒 Tự khoá SL Dương ở HH1/LL1 (#37, FX Dream):",
      ...fxs.map((f, i) => `• ${SYMBOLS[i].toUpperCase()}: ${f.getAutoSlDuongLl1() ? "BẬT" : "TẮT"}`),
      "",
      "Đổi chế độ: /slduong on | /slduong off",
    ].join("\n");
  }
  if (arg === "on" || arg === "bat") return (await Promise.all(fxs.map((f) => f.setAutoSlDuongLl1(true)))).join("\n");
  if (arg === "off" || arg === "tat") return (await Promise.all(fxs.map((f) => f.setAutoSlDuongLl1(false)))).join("\n");
  return "Cú pháp: /slduong on | /slduong off";
}

function eventsSummaryText(): string {
  const now = Date.now();
  const upcoming = nextMegaEvents(now, 5, DATA_DIR);
  const fmtVn = (ms: number) => new Date(ms).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh", weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const fmtEta = (ms: number) => {
    const mins = Math.max(0, Math.round((ms - now) / 60_000));
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    return d > 0 ? `còn ${d}n ${h}g` : h > 0 ? `còn ${h}g ${m}p` : `còn ${m}p`;
  };
  return [
    "🔥 LỊCH TIN MEGA (FOMC / CPI / NFP — Event Key)",
    ...(upcoming.length
      ? upcoming.map((e) => `• ${e.type.padEnd(4)} · ${fmtVn(e.time)} VN (${fmtEta(e.time)})`)
      : ["• Chưa có sự kiện sắp tới — bổ sung tại event-calendar.json."]),
    "",
    "🎯 Vùng Event Key đang canh:",
    ...fxs.map((f) => f.eventsText()),
  ].join("\n");
}

function statusAllText(): string {
  return [
    "═══ 📈 BOT TREND C7 ═══",
    ...c7s.map((c) => c.statusText()),
    "",
    "═══ 🎯 BOT FX DREAM ═══",
    ...fxs.map((f) => f.statusText()),
  ].join("\n\n");
}

async function healthText(): Promise<string> {
  const lines = [
    "🩺 *DUAL BOT (Trend C7 + FX Dream)*",
    `Code: ${buildLine()}`,
    `Trend: ${escapeMarkdown(PRESET_LABEL)} · fp ${C7_FP} · rủi ro $${C7_RISK_USD}/L (đêm $${C7_RISK_USD / 2})`,
    `FX Dream: M15 + 🔥 EventKey · fp ${FX_FP} · rủi ro $${FX_RISK_USD}/L (đêm $${FX_RISK_USD / 2})`,
    `Sàn: ${binance ? (TESTNET ? "Binance TESTNET" : "Binance ⚠️ MAINNET") : "ALERT-ONLY"} · ${execCfg.marginType} ≤${MAX_LEVERAGE}x`,
    `Mã: ${symbolsLabel} (khoá chéo tối đa 1 lệnh/mã giữa 2 bot)`,
  ];
  if (binance) {
    try {
      const eq = await binance.getEquity();
      lines.push(`Equity $${eq.walletBalance.toFixed(2)} · khả dụng $${eq.available.toFixed(2)}`);
    } catch (err) {
      lines.push(`⚠️ Không đọc được số dư: ${escapeMarkdown(err instanceof Error ? err.message : String(err))}`);
    }
  }
  lines.push("", escapeMarkdown(statusAllText()));
  return lines.join("\n");
}

function startCommandListener(): void {
  if (!telegram.enabled) return;
  let offset = 0;
  let drained = false;
  const tick = async (): Promise<void> => {
    const updates = await getTelegramUpdates(telegram, offset);
    if (updates) {
      for (const u of updates) {
        offset = Math.max(offset, u.id + 1);
        if (!drained) continue;
        if (u.chatId !== telegram.chatId) continue;
        try {
          if (u.callback) {
            const cb = u.callback;
            if (/^h4:[yne]:/.test(cb.data)) {
              const id = cb.data.slice(5);
              const owner = c7s.find((c) => c.owns(id));
              if (!owner) {
                await answerTelegramCallback(telegram, cb.id, "Không tìm thấy đề nghị Trend này.");
                continue;
              }
              if (cb.data.startsWith("h4:e:")) await cancelAllEditsExcept(owner);
              await owner.handleCallback(cb);
              continue;
            }
            if (/^fx:[ynecbk]:/.test(cb.data)) {
              const id = cb.data.slice(5);
              const owner = fxs.find((f) => f.owns(id));
              if (!owner) {
                await answerTelegramCallback(telegram, cb.id, "Không tìm thấy đề nghị FX Dream này.");
                continue;
              }
              if (cb.data.startsWith("fx:e:")) await cancelAllEditsExcept(owner);
              await owner.handleCallback(cb);
              continue;
            }
            await answerTelegramCallback(telegram, cb.id, "Nút không hợp lệ.");
            continue;
          }

          const text = u.text.trim();
          const cmd = text.toLowerCase().split(/[\s@]/)[0];
          const yesNo = /^\/(yes|no|edit)_(\w+)$/.exec(cmd);
          if (yesNo) {
            const [, act, id] = yesNo;
            const c7Owner = c7s.find((c) => c.getState().proposal?.id === id);
            if (c7Owner) {
              if (act === "edit") {
                await cancelAllEditsExcept(c7Owner);
                await c7Owner.startEdit(id);
              } else {
                await sendTelegram(telegram, await c7Owner.decide(id, act === "yes"), undefined);
              }
              continue;
            }
            const fxOwner = fxs.find((f) => f.owns(id));
            if (fxOwner) {
              if (act === "edit") {
                await cancelAllEditsExcept(fxOwner);
                await fxOwner.startEdit(id);
              } else {
                await fxOwner.decide(id, act === "yes");
              }
              continue;
            }
            await sendTelegram(telegram, "Không tìm thấy đề nghị này.", undefined);
            continue;
          }

          if (!cmd.startsWith("/") && (await handleTextAny(text))) continue;
          if (cmd === "/status" || cmd === "/start") await sendTelegram(telegram, statusAllText(), undefined);
          else if (cmd === "/health") await sendTelegram(telegram, await healthText());
          else if (cmd === "/events") await sendTelegram(telegram, eventsSummaryText(), undefined);
          else if (cmd === "/stats") await sendTelegram(telegram, fxs.map((f) => f.statsText()).join("\n\n"), undefined);
          else if (cmd === "/bias") await sendTelegram(telegram, await handleBiasCommand(text), undefined);
          else if (cmd === "/night") await sendTelegram(telegram, await handleNightCommand(text), undefined);
          else if (cmd === "/slduong") await sendTelegram(telegram, await handleSlDuongCommand(text), undefined);
          else if (cmd === "/help") {
            await sendTelegram(
              telegram,
              [
                `🤖 DUAL BOT · Trend ${PRESET_LABEL} + FX Dream (M15 & EventKey)`,
                "• Ban ngày 06:00–24:00 VN: cả 2 bot đều hỏi duyệt tay (✅ Vào / ✏️ Sửa entry, SL, TP — tự tính lại đòn bẩy & volume / ❌ Bỏ).",
                "• Sửa entry (vd: entry 86500 sl 85900): lệnh thành LIMIT ở giá đó, chờ khớp tối đa 4 giờ kể từ tín hiệu. Khớp là bot đặt SL.",
                `• Ban đêm 00:00–06:00 VN: tự vào với 1/2 volume (C7 $${C7_RISK_USD / 2} · FX $${FX_RISK_USD / 2}).`,
                `• Hạn duyệt: C7 ${APPROVAL_WINDOW_C7} · FX Dream 15p (Market) / 4h (Limit). Đang có lệnh vẫn gửi kèo mới lên duyệt tay (đóng lệnh cũ trước rồi bấm ✅ nếu muốn vào).`,
                "",
                "/status — trạng thái cả 2 bot",
                "/health — số dư, cấu hình & trạng thái sàn",
                "/events — lịch FOMC/CPI/NFP sắp tới & vùng Event Key",
                "/stats — thống kê Shadow Outcome (FX Dream)",
                "/bias [btc|xau|all] <long|short|both|off> — khoá chiều FX Dream",
                "/night <strict|all> — lọc đêm FX Dream",
                "/slduong <on|off> — tự SL Dương HH1/LL1 (FX Dream)",
              ].join("\n"),
              undefined,
            );
          }
        } catch (err) {
          console.error("[Dual Cmd] lỗi:", err);
        }
      }
      drained = true;
    }
    setTimeout(() => void tick(), COMMAND_POLL_MS);
  };
  void tick();
}

function startLoops(): void {
  const staleFx = fxs.map(() => false);
  const staleC7 = c7s.map(() => false);
  const loop = async (): Promise<void> => {
    for (let i = 0; i < SYMBOLS.length; i++) {
      const sym = SYMBOLS[i].toUpperCase();
      try {
        await c7s[i].tick();
      } catch (err) {
        console.error(`[Dual C7 ${sym}] tick lỗi:`, err);
      }
      try {
        await fxs[i].tick();
      } catch (err) {
        console.error(`[Dual FX ${sym}] tick lỗi:`, err);
      }
      const now = Date.now();
      const sC7 = c7s[i].lastDataAt > 0 && now - c7s[i].lastDataAt > DATA_STALE_MS;
      if (sC7 && !staleC7[i]) {
        staleC7[i] = true;
        await sendTelegram(telegram, `⚠️ Trend ${PRESET_LABEL} ${sym}: hơn 10 phút không lấy được nến Binance.`, undefined);
      } else if (!sC7 && staleC7[i]) {
        staleC7[i] = false;
        await sendTelegram(telegram, `✅ Trend ${PRESET_LABEL} ${sym}: đã lấy lại dữ liệu nến.`, undefined);
      }
      const sFx = fxs[i].lastDataAt > 0 && now - fxs[i].lastDataAt > DATA_STALE_MS;
      if (sFx && !staleFx[i]) {
        staleFx[i] = true;
        await sendTelegram(telegram, `⚠️ FX Dream ${sym}: hơn 10 phút không lấy được nến Binance.`, undefined);
      } else if (!sFx && staleFx[i]) {
        staleFx[i] = false;
        await sendTelegram(telegram, `✅ FX Dream ${sym}: đã lấy lại dữ liệu nến.`, undefined);
      }
    }
    setTimeout(() => void loop(), TICK_MS);
  };
  void loop();
}

async function main(): Promise<void> {
  console.log(`🤖 DUAL BOT · ${symbolsLabel} · Trend ${PRESET_LABEL} (fp ${C7_FP}) + FX Dream (fp ${FX_FP})`);
  if (trader && binance) {
    let lastErr: unknown;
    let pf: Awaited<ReturnType<LiveTrader["preflight"]>> | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        pf = await trader.preflight(SYMBOLS);
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[Dual Trade] preflight lần ${attempt}/3 lỗi (${err instanceof Error ? err.message : String(err)}) — thử lại…`);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 2_000));
      }
    }
    if (pf) {
      for (const w of pf.warnings) console.warn(`[Dual Preflight] ⚠️ ${w}`);
      if (!pf.ok) {
        await sendTelegram(telegram, `❌ *DUAL BOT không bật được giao dịch*\n${pf.errors.map((e) => "• " + escapeMarkdown(e)).join("\n")}\nChạy ALERT-ONLY.`);
      } else {
        tradingReady = true;
        setInterval(() => void trader.syncTime().catch(() => {}), 30 * 60_000);
        console.log(`[Dual Trade] ✅ THỰC THI BẬT CHO CẢ 2 BOT (${TESTNET ? "TESTNET" : "MAINNET"}) · equity $${pf.equity.toFixed(2)}`);
      }
    } else {
      const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
      console.error("[Dual Trade] preflight lỗi — ALERT-ONLY:", msg);
      await sendTelegram(telegram, `❌ *DUAL BOT lỗi kết nối Binance* — ${escapeMarkdown(msg)}\nChạy ALERT-ONLY.`);
    }
  } else {
    console.log(`[Dual Trade] Alert-only (TRADING_ENABLED=${TRADING_ENABLED}).`);
  }

  for (const c of c7s) await c.start();
  for (const f of fxs) await f.start();
  await sendTelegram(
    telegram,
    `🤖 *DUAL BOT đã chạy (CẢ 2 BOT VÀO LỆNH THẬT)* · ${escapeMarkdown(symbolsLabel)}\n` +
    `• 📈 Trend ${escapeMarkdown(PRESET_LABEL)}: $${C7_RISK_USD}/L (đêm 00–06h: $${C7_RISK_USD / 2})\n` +
    `• 🎯 FX Dream (4 nhánh + 🔥 EventKey): $${FX_RISK_USD}/L (đêm 00–06h: $${FX_RISK_USD / 2})\n` +
    `• Quy tắc chung: ban ngày duyệt tay (hỗ trợ ✏️ sửa entry/SL/TP tự tính lại đòn bẩy & volume; sửa entry thì thành LIMIT), đêm 00:00–06:00 VN tự vào 1/2 volume. Khi đang có lệnh vẫn đưa tín hiệu mới lên duyệt tay để bạn xem xét.\n\n` +
    await healthText(),
  );
  startCommandListener();
  startLoops();
  for (const sig of ["SIGINT", "SIGTERM"] as const) {
    process.on(sig, () => {
      console.log("⛔ Tắt DUAL BOT...");
      process.exit(0);
    });
  }
}

main().catch((err) => {
  console.error("Lỗi khởi động DUAL BOT:", err);
  process.exit(1);
});
