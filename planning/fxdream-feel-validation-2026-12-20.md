# Kết quả Xác thực Nhánh Cảm giác FX Dream (`fxdream-feel.ts`) — 20–21/12/2026

> **CẬP NHẬT 21/12/2026 — BÁC BỎ (FALSIFIED) & GỠ KHỎI BOT LIVE:**
> Kiểm định hậu kiểm 4 bài test khắt khe (chế độ thoát lệnh live thật, bỏ điều kiện volume, đối chứng vào ngẫu nhiên trong 24h, lệch mốc nến 5m→15m) cùng việc phát hiện bug `t.direction` → `t.dir` trong [scripts/exp-fxdream-feel.ts](file:///Users/quanton/Desktop/alert/scripts/exp-fxdream-feel.ts) đã **bác bỏ hoàn toàn** giả thuyết `vol-define-retest` và các nhãn bối cảnh D1. Nhánh `vol-define-retest` và nhãn cảnh báo `⚠️` đã được **gỡ khỏi bot live** ([fxdream-live.ts](file:///Users/quanton/Desktop/alert/fxdream-live.ts), [fxdream-bot.ts](file:///Users/quanton/Desktop/alert/fxdream-bot.ts)); chỉ giữ lại phần hiển thị thuần trực quan trên ảnh ([fxdream-image.ts](file:///Users/quanton/Desktop/alert/fxdream-image.ts): panel cột Volume + sửa nhãn `Chốt 50% · 2R`).

---

## 1. Kết quả kiểm định bác bỏ (4 + 1 bài test bắt buộc)

| Bài test bác bỏ | Kết quả thực tế trên `vol-define-retest` | Kết luận |
|---|---|---|
| **1. Chạy đúng chế độ thoát lệnh LIVE (`be-2r-swing`)** | **BTC 6,3 năm (TP 3R):** `934L` · Gross `+19,0R` (`+0,020R ±0,094`) · Net `-155,6R` · 3/7 năm âm (`2021: -37,7R`, `2022: -12,6R`, `2025: -9,4R`). **Vàng 12m (TP 6R):** `120L` · Gross `+22,9R` (`+0,191R ±0,284`) · Net `-14,1R`. Báo cáo ngày 20/12 đã trích `+85,9R` của chế độ `fixed` (không khớp live). Ngay cả ở `fixed`, 95% CI của cả BTC (`+0,098 ±0,118`) lẫn Vàng (`+0,258 ±0,580`) đều chứa 0. | ❌ **RỚT** |
| **2. Bỏ điều kiện Volume (`volDefVolMult = 0`, `volDefRetestVolMult = 0`)** | Phép placebo ngày 20/12 bị lỗi thiết kế (ép `vr ∈ [0,7..1,3]` trên nến phá vỡ thân lớn nên chỉ còn 9–37 lệnh). Khi bỏ hẳn điều kiện volume: **BTC (`be-2r-swing`):** có vol `+0,020R (±0,094)` vs bỏ hết vol `-0,026R (±0,067)` (trong vùng nhiễu). **Vàng (`be-2r-swing`):** có vol `+0,191R (±0,284)` vs bỏ vol phá vỡ `+0,214R (±0,250)` / bỏ hết vol `+0,183R (±0,205)`. | ❌ **RỚT** |
| **3. Đối chứng vào ngẫu nhiên trong 24h & 9 mã** | Trên 9 mã 15m trong cache (`2.845L`, `be-2r-swing`), gross chỉ `+0,072R (±0,055)`. So cặp với vào ngẫu nhiên cùng hướng/SL/TP trong 24h sau tín hiệu: BTC chỉ hơn `+0,018R (±0,078)` ở `be-2r-swing` (`+0,044R ±0,105` ở `fixed`), gộp 9 mã chỉ `~+0,035R` — chưa có ý nghĩa thống kê và nhỏ hơn nhiều so với phí (`~0,19R/lệnh`). | ❌ **RỚT** |
| **4. Lệch mốc nến 5m → 15m (`+0m / +5m / +10m`)** | **BTC (09/2024–11/2026):** `be-2r-swing` `+3,3R / -14,3R / -45,7R`; `fixed` `+18,0R / +13,0R / -58,0R`. **Vàng (05–10/2026):** `be-2r-swing` `+7,9R / +28,4R / -16,5R`; `fixed` `+6,0R / +29,0R / -20,0R`. Đổi dấu mạnh chứng tỏ luật nhạy với ranh giới đóng nến 15m rời rạc, không bắt được cấu trúc bền. | ❌ **RỚT** |
| **5. Sửa bug `t.direction` → `t.dir` trên nhãn bối cảnh D1 (`key-volume.ts`)** | `KeyVolumeTrade` dùng field `dir`, nên báo cáo cũ truyền `undefined` cho mọi lệnh bot cũ. Sau khi sửa đúng `t.dir`: **Vàng (81L):** `rim - mid = +0,618 ±0,836 (z=1,45)`, `thuận D1 - ngược D1 = -0,095 ±0,985 (z=-0,19)`. **BTC 6,3 năm (1.029L):** `rim = -12,4R (-0,032 ±0,138)`, `rim - mid = +0,083 ±0,184 (z=0,89)`, `thuận D1 - ngược D1 = -0,031 ±0,224 (z=-0,27)`. | ❌ **CHƯA ĐẠT Ý NGHĨA THỐNG KÊ** |

---

## 2. Bộ chuẩn 6 cửa bắt buộc cho mọi nghiên cứu tiếp theo

Bất kỳ nhánh vào lệnh, bộ lọc, hoặc luật quản trị lệnh mới nào muốn đề xuất vào bot live **phải vượt qua đồng thời 6 cửa sau** trước khi đụng vào `fxdream-live.ts`:

1. **Đúng cơ chế live & chi phí thật:** mô phỏng đúng kiểu thoát lệnh đang/sẽ chạy live (hoặc đo riêng tác động của đổi exit), tính đủ phí taker/maker + slippage + funding.
2. **Ý nghĩa thống kê & độ bền theo năm:** 95% CI không chứa 0 trên mẫu lớn (đa mã hoặc đa năm), không phụ thuộc vào 1 năm ăn may.
3. **Ablation sạch:** bỏ từng điều kiện thành phần (vd volume, bộ lọc) phải làm giảm hiệu quả có ý nghĩa thống kê — không dùng phép placebo bóp mẫu nhân tạo.
4. **Đối chứng ngẫu nhiên cùng hướng (24h random-entry control):** thời điểm vào lệnh phải vượt rõ việc vào ngẫu nhiên cùng hướng/SL/TP trong 24h (tránh nhầm lẫn drift/beta thành timing edge).
5. **Bất biến pha nến (5m → 15m offset `+0m / +5m / +10m`):** không được đổi dấu khi dịch ranh giới đóng nến 5–10 phút — loại bỏ các luật phụ thuộc hình dạng 1 cây nến 15m rời rạc.
6. **Zero-lookahead & Type-check:** mọi script thực nghiệm phải vượt kiểm tra kiểu TypeScript (không để lỗi field như `t.direction` lọt qua `tsx`) và bất biến tiền tố.
