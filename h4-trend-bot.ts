/**
 * h4-trend-bot.ts — Bot Telegram ĐỘC LẬP chạy Trend Donchian trên Binance BTCUSDT + XAUUSDT.
 *
 * Chọn chế độ qua biến môi trường `TREND_PRESET`:
 *   - `c7` (MẶC ĐỊNH — MTF H1→M15): H1 7d/14d định hướng → vào M15 phá vỡ 6h (SL 2×ATR_H1) → thoát khi sóng H1 hết · ~10 lệnh/tháng · hạn duyệt 30p.
 *   - `h1` (A2)                    : H1 7d/14d (168/336/224, SL 3×ATR) · ~8–10 lệnh/tháng · hạn duyệt 1h.
 *   - `h4` (H4 T90/180)            : H4 15d/30d (90/180/120, SL 3×ATR) · ~3 lệnh/tháng · hạn duyệt 4h.
 *
 * Chạy nhanh bằng npm scripts:
 *   npm run bot:c7   (chạy C7 — đa khung H1→M15, mặc định)
 *   npm run bot:h1   (chạy A2 — H1 7d/14d)
 *   npm run bot:h4   (chạy H4 T90/180)
 *
 * LƯU Ý TELEGRAM: Nếu chạy song song với `fxdream-bot.ts`, hãy tạo bot Telegram riêng và đặt
 * `H4_TELEGRAM_BOT_TOKEN` (+ `H4_TELEGRAM_CHAT_ID`) để tránh xung đột `getUpdates`.
 *
 * Env:
 *   TREND_PRESET (c7 | h1 | h4 — mặc định c7)
 *   H4_TREND_SYMBOLS (mặc định btcusdt,xauusdt)
 *   H4_TREND_RISK_USD (mặc định FXDREAM_RISK_USD hoặc 5)
 *   H4_TELEGRAM_BOT_TOKEN / H4_TELEGRAM_CHAT_ID (fallback sang TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID)
 *   TRADING_ENABLED, BINANCE_API_KEY/SECRET, BINANCE_TESTNET, TRADING_DATA_DIR
 */

import "./load-env";
import crypto from "crypto";
import { createBinanceFromEnv } from "./binance-futures";
import { LiveTrader, loadExecConfig } from "./live-trade";
import { C7_MTF_CONFIG, H1_TREND_CONFIG, H4_TREND_CONFIG, TrendPreset } from "./h4-trend";
import { H4TrendLive } from "./h4-trend-live";
import { dropsWeekendBars, goldClosedNy } from "./market-hours";
import { buildLine } from "./build-info";
import {
  answerTelegramCallback,
  escapeMarkdown,
  getTelegramUpdates,
  loadTelegramConfig,
  sendTelegram,
  TelegramConfig,
} from "./telegram";

const logTimeVn = (): string => new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
for (const level of ["log", "warn", "error"] as const) {
  const orig = console[level].bind(console);
  console[level] = (...args: unknown[]) => orig(`[${logTimeVn()}]`, ...args);
}

function loadPreset(): TrendPreset {
  const raw = (process.env.TREND_PRESET ?? "c7").trim().toLowerCase();
  if (raw === "c7" || raw === "mtf") return "c7";
  if (raw === "h1" || raw === "a2") return "h1";
  if (raw === "h4") return "h4";
  console.warn(`[Trend] TREND_PRESET="${raw}" không hợp lệ — dùng mặc định "c7" (MTF H1→M15).`);
  return "c7";
}

const PRESET = loadPreset();
const PRESET_TITLE = PRESET === "h1"
  ? "H1 Trend bot (A2 · 7d/14d)"
  : PRESET === "c7"
    ? "MTF Trend bot (C7 · H1→M15)"
    : "H4 Trend bot (T90/180)";
const APPROVAL_WINDOW_LABEL = PRESET === "c7" ? "30 phút" : PRESET === "h1" ? "1 giờ" : "4 giờ";

const SYMBOLS = [...new Set((process.env.H4_TREND_SYMBOLS ?? "btcusdt,xauusdt")
  .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))];
const TICK_MS = PRESET === "c7" ? 15_000 : 30_000;
const COMMAND_POLL_MS = 3_000;
const DATA_STALE_MS = 15 * 60_000;

function loadH4TelegramConfig(): TelegramConfig {
  const base = loadTelegramConfig();
  const token = process.env.H4_TELEGRAM_BOT_TOKEN?.trim() || base.botToken;
  const chatId = process.env.H4_TELEGRAM_CHAT_ID?.trim() || base.chatId;
  const enabled = (process.env.TELEGRAM_ENABLED ?? "false").trim().toLowerCase() === "true";
  return { botToken: token, chatId, enabled: enabled && Boolean(token && chatId) };
}

const telegram = loadH4TelegramConfig();
const TRADING_ENABLED = (process.env.TRADING_ENABLED ?? "false").toLowerCase() === "true";
const TESTNET = (process.env.BINANCE_TESTNET ?? "true").toLowerCase() !== "false";
const RISK_USD = (() => {
  const raw = process.env.H4_TREND_RISK_USD ?? process.env.FXDREAM_RISK_USD ?? "5";
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : 5;
})();
const MAX_LEVERAGE = 20;
const execCfg = loadExecConfig();
const binance = TRADING_ENABLED ? createBinanceFromEnv() : null;
const trader = binance ? new LiveTrader(binance, execCfg) : null;
let tradingReady = false;

const ACTIVE_CFG = PRESET === "c7" ? C7_MTF_CONFIG : PRESET === "h1" ? H1_TREND_CONFIG : H4_TREND_CONFIG;
const ENGINE_FP = crypto.createHash("sha256").update(JSON.stringify({ preset: PRESET, cfg: ACTIVE_CFG })).digest("hex").slice(0, 6);

const bots = SYMBOLS.map((symbol) => new H4TrendLive({
  symbol,
  preset: PRESET,
  cfg: PRESET === "h1" ? H1_TREND_CONFIG : H4_TREND_CONFIG,
  c7Cfg: C7_MTF_CONFIG,
  venue: binance,
  telegram,
  riskUsd: RISK_USD,
  maxLeverage: MAX_LEVERAGE,
  dataDir: process.env.TRADING_DATA_DIR?.trim() || process.cwd(),
  isTradingReady: () => tradingReady,
  marketClosed: dropsWeekendBars(symbol) ? goldClosedNy : undefined,
}));

const symbolsLabel = SYMBOLS.map((s) => s.toUpperCase()).join(" + ");

function ownerOf(id: string): H4TrendLive | undefined {
  return bots.find((b) => b.owns(id));
}

function engineLine(): string {
  if (PRESET === "c7") {
    const c = C7_MTF_CONFIG;
    return `C7 H1(${c.htf.longEntryBars}/${c.htf.shortEntryBars}, ${c.htf.atrStopMult}×ATR) → M15 Brk ${c.m15BreakBars}n (6h) · SL ${c.slH1AtrMult}×ATR_H1 · thoát theo sóng H1 · fp ${ENGINE_FP}`;
  }
  const c = PRESET === "h1" ? H1_TREND_CONFIG : H4_TREND_CONFIG;
  const tfLabel = c.tf === "1h" ? "H1" : "H4";
  return `${tfLabel} Donchian T${c.longEntryBars}/${c.shortEntryBars} · SL ${c.atrStopMult}×ATR · LONG thoát MID ${c.longExitBars} · SHORT Chandelier ${c.atrStopMult}×ATR · fp ${ENGINE_FP}`;
}

async function healthText(): Promise<string> {
  const lines = [
    `🩺 *${escapeMarkdown(PRESET_TITLE)}*`,
    `Code: ${buildLine()}`,
    `Engine: ${escapeMarkdown(engineLine())}`,
    `Sàn: ${binance ? (TESTNET ? "Binance TESTNET" : "Binance ⚠️ MAINNET") : "không có (alert-only)"} · ${execCfg.marginType} đòn bẩy tự chọn ≤${MAX_LEVERAGE}x · rủi ro $${RISK_USD}/lệnh (đêm 00–06h: $${RISK_USD / 2})`,
    `Mã: ${symbolsLabel}${SYMBOLS.some(dropsWeekendBars) ? " (vàng bỏ nến cuối tuần)" : ""}`,
    `Dữ liệu nến: ${bots.map((b, i) => `${SYMBOLS[i].toUpperCase()} ${b.lastDataAt ? `${Math.round((Date.now() - b.lastDataAt) / 1000)}s trước` : "chưa có"}`).join(" · ")}`,
  ];
  if (binance) {
    try {
      const eq = await binance.getEquity();
      lines.push(`Equity $${eq.walletBalance.toFixed(2)} · khả dụng $${eq.available.toFixed(2)}`);
    } catch (err) {
      lines.push(`⚠️ Không đọc được số dư: ${escapeMarkdown(err instanceof Error ? err.message : String(err))}`);
    }
  }
  for (const b of bots) lines.push("", escapeMarkdown(b.statusText()));
  return lines.join("\n");
}

async function handleTextAny(text: string): Promise<boolean> {
  for (const b of bots) if (await b.handleText(text)) return true;
  return false;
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
            const owner = bots.find((b) => /^h4:[yne]:/.test(cb.data) && b.owns(cb.data.slice(5)));
            if (!owner) {
              await answerTelegramCallback(telegram, cb.id, "Không tìm thấy đề nghị này.");
              continue;
            }
            if (cb.data.startsWith("h4:e:")) for (const b of bots) if (b !== owner) await b.cancelEdit();
            await owner.handleCallback(cb);
            continue;
          }
          const text = u.text.trim();
          const cmd = text.toLowerCase().split(/[\s@]/)[0];
          const yesNo = /^\/(yes|no|edit)_(\w+)$/.exec(cmd);
          const owner = yesNo ? ownerOf(yesNo[2]) : undefined;
          if (yesNo && !owner) await sendTelegram(telegram, "Không tìm thấy đề nghị này.", undefined);
          else if (yesNo?.[1] === "edit") {
            for (const b of bots) if (b !== owner) await b.cancelEdit();
            await owner!.startEdit(yesNo[2]);
          } else if (yesNo) await owner!.decide(yesNo[2], yesNo[1] === "yes");
          else if (!cmd.startsWith("/") && (await handleTextAny(text))) continue;
          else if (cmd === "/health") await sendTelegram(telegram, await healthText());
          else if (cmd === "/status" || cmd === "/start") await sendTelegram(telegram, bots.map((b) => b.statusText()).join("\n\n"), undefined);
          else if (cmd === "/help") {
            const manageNote = PRESET === "c7"
              ? "Sau khi vào: bot giữ SL cứng 2×ATR_H1 và tự đóng khi sóng H1 kết thúc/đổi chiều."
              : "Sau khi vào: bot tự giữ SL cứng 3×ATR, tự thoát LONG khi nến đóng < MID, tự siết Chandelier SHORT.";
            await sendTelegram(
              telegram,
              `📈 ${PRESET_TITLE}\n` +
              `/status — vị thế và đề nghị đang chờ duyệt\n` +
              `/health — code, cấu hình engine, sàn, số dư\n` +
              `Mỗi tín hiệu ban ngày gửi ảnh + nút ✅ Vào lệnh / ✏️ Sửa giá / ❌ Bỏ qua (hạn duyệt ${APPROVAL_WINDOW_LABEL}; sửa entry/SL/TP sẽ tự tính lại đòn bẩy & volume, sửa entry thì thành LIMIT chờ tối đa 4 giờ).\n` +
              `Ban đêm 00:00–06:00 VN: tự vào với 1/2 volume ($${RISK_USD / 2}), trừ giờ đầu Vàng vừa mở lại sau cuối tuần.\n` +
              manageNote,
              undefined,
            );
          }
        } catch (err) {
          console.error(`[${PRESET.toUpperCase()} Cmd] lỗi:`, err);
        }
      }
      drained = true;
    }
    setTimeout(() => void tick(), COMMAND_POLL_MS);
  };
  void tick();
}

function startLoops(): void {
  const staleAlerted = bots.map(() => false);
  const loop = async (): Promise<void> => {
    for (const [i, bot] of bots.entries()) {
      const sym = SYMBOLS[i].toUpperCase();
      try {
        await bot.tick();
      } catch (err) {
        console.error(`[${PRESET.toUpperCase()} ${sym}] tick lỗi:`, err);
      }
      const stale = bot.lastDataAt > 0 && Date.now() - bot.lastDataAt > DATA_STALE_MS;
      if (stale && !staleAlerted[i]) {
        staleAlerted[i] = true;
        await sendTelegram(telegram, `⚠️ ${PRESET_TITLE} ${sym}: hơn 15 phút không lấy được dữ liệu nến từ Binance.`, undefined);
      } else if (!stale && staleAlerted[i]) {
        staleAlerted[i] = false;
        await sendTelegram(telegram, `✅ ${PRESET_TITLE} ${sym}: đã lấy lại được dữ liệu nến.`, undefined);
      }
    }
    setTimeout(() => void loop(), TICK_MS);
  };
  void loop();
}

async function main(): Promise<void> {
  console.log(`📈 ${PRESET_TITLE} · ${symbolsLabel} · ${engineLine()}`);
  if (trader && binance) {
    let lastErr: unknown;
    let pf: Awaited<ReturnType<LiveTrader["preflight"]>> | null = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        pf = await trader.preflight(SYMBOLS);
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[Trend Trade] preflight lần ${attempt}/3 lỗi (${err instanceof Error ? err.message : String(err)}) — thử lại…`);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 2_000));
      }
    }
    if (pf) {
      for (const w of pf.warnings) console.warn(`[Trend Preflight] ⚠️ ${w}`);
      if (!pf.ok) {
        await sendTelegram(telegram, `❌ *${escapeMarkdown(PRESET_TITLE)} không bật được giao dịch*\n${pf.errors.map((e) => "• " + escapeMarkdown(e)).join("\n")}\nBot chạy ALERT-ONLY.`);
      } else {
        tradingReady = true;
        setInterval(() => void trader.syncTime().catch(() => {}), 30 * 60_000);
        console.log(`[Trend Trade] ✅ THỰC THI BẬT (${TESTNET ? "TESTNET" : "MAINNET"}) · equity $${pf.equity.toFixed(2)}`);
      }
    } else {
      const msg = lastErr instanceof Error ? lastErr.message : String(lastErr);
      console.error("[Trend Trade] preflight lỗi — ALERT-ONLY:", msg);
      await sendTelegram(telegram, `❌ *${escapeMarkdown(PRESET_TITLE)} lỗi kết nối Binance* — ${escapeMarkdown(msg)}\nBot chạy ALERT-ONLY.`);
    }
  } else {
    console.log(`[Trend Trade] Alert-only (TRADING_ENABLED=${TRADING_ENABLED}).`);
  }

  for (const bot of bots) await bot.start();
  await sendTelegram(
    telegram,
    `📈 *${escapeMarkdown(PRESET_TITLE)} đã chạy* · ${escapeMarkdown(symbolsLabel)}\n${escapeMarkdown(engineLine())}\nChế độ: Ban ngày duyệt tay (hạn ${APPROVAL_WINDOW_LABEL}, hỗ trợ sửa entry/SL/TP), đêm khuya 00:00–06:00 VN tự vào 1/2 volume ($${RISK_USD / 2}).\n\n${await healthText()}`,
  );
  startCommandListener();
  startLoops();
  for (const sig of ["SIGINT", "SIGTERM"] as const) {
    process.on(sig, () => {
      console.log(`⛔ Tắt ${PRESET_TITLE}...`);
      process.exit(0);
    });
  }
}

main().catch((err) => {
  console.error(`Lỗi khởi động ${PRESET_TITLE}:`, err);
  process.exit(1);
});
