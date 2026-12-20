# Kết quả Xác thực Nhánh Cảm giác FX Dream (`fxdream-feel.ts`) — 20/12/2026

> **Mục tiêu:** Chuyển hóa trực tiếp các "cảm giác trading" mới nghiên cứu từ livestream/video FX Dream (không sửa code production hiện tại) thành **một nhánh độc lập** ([fxdream-feel.ts](file:///Users/quanton/Desktop/alert/fxdream-feel.ts)), kiểm định **zero-lookahead** ([test-fxdream-feel.ts](file:///Users/quanton/Desktop/alert/test-fxdream-feel.ts)) và xác thực trên dữ liệu lịch sử thật **Vàng XAUUSDT (12 tháng)**, **BTCUSDT (12 tháng & 6,3 năm)**, cùng kiểm định chéo **out-of-universe** trên **ETHUSDT & SOLUSDT (3 năm)** ([scripts/exp-fxdream-feel.ts](file:///Users/quanton/Desktop/alert/scripts/exp-fxdream-feel.ts), [scripts/exp-vol-define-deep.ts](file:///Users/quanton/Desktop/alert/scripts/exp-vol-define-deep.ts)).

---

## 1. Kết luận nhanh (Đậu vs Loại — Trung thực số liệu)

| Thành phần nghiên cứu mới | Kết quả xác thực | Quyết định |
|---|---|---|
| **Nhánh mới `vol-define-retest`** (*"Cây Vol bự định hình trend → chạy vòng vòng → retest có vol bảo vệ"* — từ live 16/12/2026 & 9 Setup Cốt Lõi) | **ĐẬU MẠNH (4/4 mã, 8/8 nửa IS & OOS dương ở TP 3R!).** Tổng 4 mã (1.896 lệnh): **Gross +143,1R** (`+0,076R/L`), **FX02 +100,4R**. Ở **TP 6R** (1.556 lệnh): **Gross +186,0R** (`+0,120R/L`), **4/4 mã dương sau phí Maker (+70,6R)**, **FX02 +150,9R**. Trùng lặp với bot cũ chỉ **5–10%**. | ✅ **Ứng viên số 1** để mở thành nhánh riêng cho bot duyệt Telegram. |
| **Bộ nhãn cảm giác bối cảnh** (*Cái rìa vs Giữa sóng Daily*, *Thuận/Ngược chuỗi Daily*, *Sệ/Dồn*, *V-shape ngược*, *Phiên*) | **ĐẬU RÕ RỆT trên chính lệnh bot cũ (`key-volume.ts`) lẫn nhánh mới.** Trên bot cũ: tránh **Giữa sóng Daily** loại bỏ `-19,4R` trên Vàng (IS `-11,8` / OOS `-7,6`) và `-37,3R` trên BTC 6,3 năm (IS `-28,3` / OOS `-9,1`); tránh **Ngược chuỗi Daily** loại `-45,4R` trên BTC 6,3 năm (IS `-20,2` / OOS `-25,2`). Trên `vol-define` Vàng: **Thuận chuỗi Daily** đạt **+16,0R Gross (`+0,422R/L`) / +3,9R Net14 (dương cả sau phí taker 0,14%!)**, IS `+9,1` / OOS `+7,0`. | ✅ **Đưa lên thẻ duyệt Telegram** (nhãn mềm, không chặn cứng) để người duyệt lọc ngay trong 5 giây. |
| **Quản trị `be-2r-swing` vs `fx-hold-sl` vs `fx-anti-nhay`** | **Khác biệt rõ giữa Vàng và BTC:** Trên `vol-define` Vàng, `be-2r-swing` ở TP 6R tốt nhất (`+22,9R` Gross, IS `+17,6` / OOS `+5,3`, DD giảm `30,4R → 25,1R`), còn `fx-anti-nhay` **làm hỏng Vàng** (`-2,7R` vì Vàng hay rướn nhây trước khi chạy!). Trên BTC 6,3 năm: `fixed` (không trail sớm ở M15) giữ đuôi trend tốt nhất (`+85,9R` ở 3R / `+62,9R` ở 6R); nếu buộc trail thì `fx-hold-sl` (chốt 1/2 giữ SL gốc + Inside Bar Trail) vượt `be-2r-swing` (`+35,4R` vs `+22,3R`). | ✅ **Tách cách quản trị theo tài sản** (không dùng chung 1 kiểu cắt sớm cho Vàng). |
| **Nhánh `second-leg-edge`** (*Bắt đảo chiều ngược sau cú sốc lớn*) | **LOẠI.** Trên BTC 6,3 năm: `477` lệnh, **Gross −126,8R (`−0,266R/L`, 95% CI `−193,6..−57,0`)**, âm nặng cả IS (`−51,8R`) lẫn OOS (`−75,0R`). Xác nhận kết quả `btc-price-action`: cú sốc lớn trên BTC thường chạy tiếp, không chặn tàu. | ❌ **Không đưa vào bot.** |
| **Nhánh `wick-unfilled-rush` & `daily-rim-reclaim`** | **Chưa đủ edge độc lập.** `wick-unfilled-rush` dương cả IS/OOS trên Vàng (`+3,5R`, `Net14 +0,6R`) nhưng mới `8` lệnh (quá ít để kết luận) và âm ở IS BTC (`−17,7R`). `daily-rim-reclaim` gần hòa vốn gross (`+0,7R` Vàng, `−10,0R` BTC 6,3 năm) nên không trả nổi phí taker. | ⏸ **Chỉ giữ làm nhãn quan sát**, không bật thành nhánh bắn lệnh độc lập. |
| **Vào `LIMIT mù` ở mép vùng cây vol định hình** | **LOẠI.** Trên BTC 6,3 năm tụt từ **+85,9R** (chờ nến xác nhận bảo vệ) xuống **−36,0R** (limit mù); trên Vàng OOS rơi xuống **−27,0R**. Xác thực trực tiếp kinh nghiệm FX Dream: *"không đánh limit mù, phải chờ nến phản ứng bảo vệ"*. | ❌ **Giữ cơ chế chờ nến đóng xác nhận.** |

---

## 2. Bảng số liệu chi tiết — Nhánh thắng `vol-define-retest` vs Baseline bot cũ

### A. So trực tiếp với Baseline `key-volume.ts` (4 nhánh cũ)

| Tập dữ liệu | Hệ thống | Lệnh | WR | Gross R | Exp/L | IS Gross | OOS Gross | Net14 (Taker) | Maker04 | FX02 (Vàng/FX) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **XAUUSDT (12m)** | Bot cũ (`key-volume.ts`) | 81 | 28% | −8,2R | −0,102 | −19,1R | +10,8R | −62,2R | — | — |
| **XAUUSDT (12m)** | **MỚI `vol-define` (3R)** | 109 | 28% | **+14,7R** | +0,135 | **+13,7R** | **+1,0R** | −19,4R | **+1,9R** | **+10,5R** |
| **XAUUSDT (12m)** | **MỚI `vol-define` (6R, fixed)** | 83 | 18% | **+21,4R** | **+0,258** | **+10,4R** | **+11,0R** | −7,9R | **+8,2R** | **+18,2R** |
| **XAUUSDT (12m)** | **MỚI `vol-define` (6R, be-2r)** | 120 | 39% | **+22,9R** | +0,191 | **+17,6R** | **+5,3R** | −14,1R | **+9,9R** | **+18,1R** |
| **XAUUSDT (12m)** | **MỚI `vol-define` (5R) + Thuận Daily** | 38 | 24% | **+16,0R** | **+0,422** | **+9,1R** | **+7,0R** | **+3,9R** | **+10,6R** | **+14,7R** |
| **BTCUSDT (12m)** | Bot cũ (`key-volume.ts`) | 195 | 44% | +15,8R | +0,081 | +13,9R | +1,9R | −41,2R | — | — |
| **BTCUSDT (12m)** | **MỚI `vol-define` (3R, be-2r)** | 162 | 41% | **+42,7R** | **+0,263** | — | — | **+8,2R** | — | **+38,1R** |
| **BTCUSDT (6,3 năm)** | Bot cũ (`key-volume.ts`) | 1.029 | 40% | −34,8R | −0,034 | −28,6R | −6,2R | −314,9R | — | — |
| **BTCUSDT (6,3 năm)** | **MỚI `vol-define` (3R, fixed)** | 874 | 27% | **+85,9R** | +0,098 | **+24,9R** | **+61,0R** | −80,3R | **+27,3R** | **+64,4R** |
| **BTCUSDT (6,3 năm)** | **MỚI `vol-define` (6R, fixed)** | 700 | 16% | **+62,9R** | +0,090 | **+47,9R** | **+15,0R** | −79,1R | **+6,4R** | **+45,8R** |

### B. Kiểm định chéo Out-of-Universe (2 mã chưa từng đụng tới khi thiết kế)

| Mã (3 năm M15) | Biến thể `vol-define-retest` | Lệnh | WR | Gross R | IS / OOS | Net14 | Maker04 | FX02 |
|---|---|---:|---:|---:|---|---:|---:|---:|
| **ETHUSDT** | Market TP 3R | 476 | 26% | **+20,0R** | **+19,1 / +1,0** | −54,9R | −5,8R | **+10,2R** |
| **ETHUSDT** | Market TP 6R | 419 | 16% | **+36,0R** | **+26,0 / +10,0** | −33,7R | **+9,8R** | **+27,3R** |
| **SOLUSDT** | Market TP 3R | 437 | 26% | **+22,5R** | **+13,9 / +8,7** | −33,4R | **+3,0R** | **+15,3R** |
| **SOLUSDT** | Market TP 6R | 354 | 17% | **+65,7R** | +88,7 / −23,1 | **+15,8R** | **+46,2R** | **+59,6R** |

### C. Placebo test (Phá vỡ Volume thường `0,7–1,3×` vs Volume đột biến `≥ 2,4×`)

- **XAUUSDT:** Placebo `9L` Gross **−5,0R (`−0,556/L`)** vs Vol đột biến **+14,7R (`+0,135/L`)**.
- **ETHUSDT:** Placebo `11L` Gross **−3,0R (`−0,273/L`)** vs Vol đột biến **+20,0R (`+0,042/L`)**.
- **BTCUSDT:** Placebo `37L` Gross `+3,0R (+0,081/L)` vs Vol đột biến `874L` **+85,9R (`+0,098/L`)** — volume đột biến mở rộng mẫu gấp **23 lần** với expectancy cao hơn.

> **Ràng buộc chi phí thật cần nhớ:** Dù `vol-define-retest` cho **Gross dương 4/4 mã và 8/8 nửa IS/OOS**, với SL trung vị `0,53%` (Vàng) đến `0,99%` (BTC), phí **taker 2 chiều + slippage 0,14% + funding** vẫn ăn `~0,19R–0,28R/lệnh`, nên chạy **auto taker 100% không lọc** vẫn có `Net14` âm nhẹ trên BTC 6,3 năm (`−0,09R/L`). Để có **Net dương bền**, cần kết hợp **1 trong 2 (hoặc cả 2)**:
> 1. **Bạn duyệt qua nhãn cảm giác** (đặc biệt trên Vàng lọc *Thuận chuỗi Daily* đã đẩy `Net14` lên **+3,9R** dù chịu đủ phí taker 0,14%!).
> 2. **Giảm ma sát khớp lệnh** (chốt TP bằng lệnh LIMIT maker thay vì market, hoặc chạy Vàng ở venue phí thấp).

---

## 3. Kiểm chứng bộ nhãn "Cảm giác" trên chính lệnh của Bot cũ (`key-volume.ts`)

| Lát cắt cảm giác | XAUUSDT (81 lệnh cũ) | BTCUSDT 6,3 năm (1.029 lệnh cũ) |
|---|---|---|
| **Tất cả lệnh bot cũ** | Gross −8,2R · Net14 −62,2R | Gross −34,8R · Net14 −314,9R |
| **Vị trí: Cái rìa Daily** | `20L` · WR 40% · **Gross +6,2R (+0,309/L)** | `335L` · WR 41% · **Gross +14,4R (+0,043/L)** |
| **Vị trí: Giữa sóng Daily** | `46L` · WR 20% · **Gross −19,4R (−0,422/L)** *(IS −11,8 / OOS −7,6)* | `442L` · WR 38% · **Gross −37,3R (−0,084/L)** *(IS −28,3 / OOS −9,1)* |
| **Daily: Ngược chuỗi** | `45L` · Gross +8,0R *(đảo chiều)* | `585L` · WR 37% · **Gross −45,4R (−0,078/L)** *(IS −20,2 / OOS −25,2)* |
| **Cấu trúc: SỆ / DỒN** | `1L` · WR 0% · −1,0R | `10L` · **−0,196R/L** |
| **Cấu trúc: V-shape ngược** | `5L` · **WR 0% · −5,0R** | `45L` · WR 36% · −3,8R |
| **Ngoài giờ (21–24 UTC)** | `6L` · **WR 0% · −6,0R** | `117L` · −6,5R |

---

## 4. Tái lập & Bước kế tiếp vào Bot Duyệt Telegram

```bash
# 1. Chạy unit test (gồm test bất biến tiền tố zero-lookahead trên nến BTC thật)
npx tsx test-fxdream-feel.ts

# 2. Chạy toàn bộ thực nghiệm 4 nhánh mới + nhãn cảm giác trên bot cũ
npx tsx scripts/exp-fxdream-feel.ts

# 3. Chạy kiểm định sâu `vol-define-retest` (Placebo, TP 3–6R, LIMIT, ETH/SOL)
npx tsx scripts/exp-vol-define-deep.ts
```

**Đề xuất tích hợp an toàn (không ảnh hưởng bot đang chạy):**
1. Nối duy nhất nhánh đã đậu **`vol-define-retest`** vào [fxdream-live.ts](file:///Users/quanton/Desktop/alert/fxdream-live.ts) dưới dạng **nhánh thứ 5 độc lập** (bật bằng cờ env `FXDREAM_VOL_DEFINE=true`, mặc định tắt hoặc chỉ bắn alert hỏi duyệt không tự vào đêm).
2. Gắn **cột Volume** lên ảnh PNG ([fxdream-image.ts](file:///Users/quanton/Desktop/alert/fxdream-image.ts)) và in **nhãn cảm giác đã kiểm chứng** (`Cái rìa / Giữa sóng Daily`, `Thuận / Ngược chuỗi Daily`, `V-shape / Sệ`, `Phiên`) lên caption cho **cả 4 nhánh cũ lẫn nhánh mới `vol-define-retest`**.
