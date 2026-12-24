/* Trang SPY / QQQ: vẽ kết quả của index-sleeve.ts, không tự tính lại luật. */
const { createChart, CandlestickSeries, LineSeries, createSeriesMarkers } = LightweightCharts;
const $ = (id) => document.getElementById(id);
const price = (v) => v.toLocaleString("vi-VN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
const vnDate = (d) => d.split("-").reverse().join("/");

const chart = createChart($("ix-chart"), {
  autoSize: true,
  layout: { background: { color: "#131722" }, textColor: "#b2b5be", fontSize: 12 },
  grid: { vertLines: { color: "rgba(42, 46, 57, 0.55)" }, horzLines: { color: "rgba(42, 46, 57, 0.55)" } },
  crosshair: { mode: 0 },
  rightPriceScale: { borderColor: "#2a2e39", mode: 1, scaleMargins: { top: 0.12, bottom: 0.06 } },
  timeScale: { borderColor: "#2a2e39", rightOffset: 6, minBarSpacing: 0.1 },
  localization: { locale: "vi-VN", priceFormatter: price },
});
const candles = chart.addSeries(CandlestickSeries, { upColor: "#089981", downColor: "#f23645", borderVisible: false, wickUpColor: "#089981", wickDownColor: "#f23645" });
const smaSeries = chart.addSeries(LineSeries, { lineWidth: 3, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
const markers = createSeriesMarkers(candles, []);
let bars = [];
let request = 0;

const describe = (bar) => bar && `${vnDate(bar.date ?? bar.time)} · mở ${price(bar.open)} · cao ${price(bar.high)} · thấp ${price(bar.low)} · đóng ${price(bar.close)}`;
chart.subscribeCrosshairMove((e) => {
  $("ix-ohlc").textContent = describe(e.seriesData.get(candles)) ?? describe(bars[bars.length - 1]) ?? "Nến ngày";
});

function showRange(fromDate, toDate) {
  const from = bars.findIndex((b) => b.date >= fromDate);
  const to = toDate ? bars.findIndex((b) => b.date >= toDate) : bars.length - 1;
  const pad = Math.max(15, (to - from) * 0.25);
  chart.timeScale().setVisibleLogicalRange({ from: from - pad, to: to + pad });
}

function render(d) {
  bars = d.bars;
  candles.setData(bars.map((b) => ({ time: b.date, open: b.open, high: b.high, low: b.low, close: b.close })));
  let k = 0;
  smaSeries.setData(bars.flatMap((b, i) => {
    while (k < d.trades.length && d.trades[k].exitDate && b.date >= d.trades[k].exitDate) k++;
    const holding = k < d.trades.length && b.date >= d.trades[k].entryDate;
    return d.sma[i] == null ? [] : [{ time: b.date, value: d.sma[i], color: holding ? "#22ab94" : "#f3ba63" }];
  }));
  markers.setMarkers(d.trades.flatMap((t) => [
    { time: t.entryDate, position: "belowBar", shape: "arrowUp", color: "#22ab94" },
    ...(t.exitDate ? [{ time: t.exitDate, position: "aboveBar", shape: "arrowDown", color: "#f7525f" }] : []),
  ]));

  const last = bars[bars.length - 1];
  const avg = d.sma[d.sma.length - 1];
  const gap = pct((last.close / avg - 1) * 100).replace(/^[+−]/, "");
  $("ix-ohlc").textContent = describe(last);
  // Tín hiệu ra lúc đóng phiên, tới giá mở cửa phiên sau mới khớp.
  const inTrade = d.trades.length > 0 && !d.trades[d.trades.length - 1].exitDate;
  $("ix-state").textContent = `${d.symbol}: ${d.hold ? (inTrade ? "đang giữ" : "mua khi mở phiên tới") : inTrade ? "bán khi mở phiên tới" : "đứng ngoài"}`;
  $("ix-state").className = d.hold ? "is-up" : "is-down";
  $("ix-next").textContent = `${d.since === last.date ? "Tín hiệu mới ra." : `Trạng thái này từ phiên ${vnDate(d.since)}.`} Phiên ${vnDate(last.date)} đóng ở ${price(last.close)}, ${d.hold ? "trên" : "dưới"} đường 200 ngày (${price(avg)}) ${gap}. ${d.hold ? "Đóng dưới đường này thì bán." : "Đóng lại trên đường này thì mua."}`;

  const done = d.trades.filter((t) => t.exitDate);
  $("ix-sum").textContent = `Từ ${bars[199].date.slice(0, 4)}: ${done.length} lần đã xong, ${done.filter((t) => t.pct > 0).length} lần có lời. Bấm một dòng để xem trên chart.`;
  $("ix-trades").replaceChildren(...[...d.trades].reverse().map((t) => {
    const row = document.createElement("tr");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = `${vnDate(t.entryDate)} → ${t.exitDate ? vnDate(t.exitDate) : "nay"}`;
    button.addEventListener("click", () => showRange(t.entryDate, t.exitDate));
    row.insertCell().append(button);
    const result = row.insertCell();
    result.textContent = pct(t.pct);
    result.className = t.pct > 0 ? "is-up" : "is-down";
    return row;
  }));
  chart.timeScale().setVisibleLogicalRange({ from: bars.length - 500, to: bars.length + 6 });
}

async function load(symbol) {
  const id = ++request;
  document.querySelectorAll("[data-symbol]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.symbol === symbol)));
  $("ix-state").textContent = "Đang tải…";
  $("ix-state").className = "";
  try {
    const res = await fetch(`/api/index-sleeve?symbol=${symbol}`);
    const body = await res.json();
    if (id !== request) return;
    if (!res.ok) throw new Error(body.error);
    render(body);
  } catch (err) {
    if (id !== request) return;
    $("ix-state").textContent = "Không tải được giá";
    $("ix-next").textContent = `${err.message}. Bấm lại ${symbol} để thử lại.`;
  }
}

document.querySelectorAll("[data-symbol]").forEach((b) => b.addEventListener("click", () => load(b.dataset.symbol)));
load("SPY");
