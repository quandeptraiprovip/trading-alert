# Trước khi BTC chạy có dấu hiệu gì, volume có báo không (chốt 24/12/2026, trước khi tải dữ liệu)

User: khi SPY/QQQ chạy mạnh thì BTC đã chạy một đoạn, không vào được vùng tốt; tìm dấu hiệu trước đó, nhất là volume. Đã biết từ đợt 03/11: hình nến M15 trước cú chạy báo ĐỘ LỚN, không báo HƯỚNG. Đợt này thêm volume, mua/bán chủ động, SPY/QQQ, IBIT.

## A. Mô tả (không tính đạt/rớt)
- A1: ngày QQQ tăng/giảm ≥ 1,5 lần dao động 20 ngày: BTC đã đi bao nhiêu tới lúc đóng cửa, đi tiếp bao nhiêu 1/3/5 ngày sau.
- A2: ai chạy trước: tương quan lệch 5 phút giữa QQQUSDT và BTCUSDT (từ 4/2026), lệch giờ với NQ=F (730 ngày).
- A3: nhìn ngược: cú BTC chạy ≥ 5 ATR H1 trong 24 giờ (đo từ điểm bắt đầu); volume 48 giờ trước đó so với lúc thường, tách lên/xuống.

## B. Tám phép có đạt/rớt (nhìn xuôi, dùng được lúc đang trade)
Dữ liệu H1 BTCUSDT perp 2020–12/2026. Lời theo hướng dấu hiệu, đơn vị ATR H1(14 ngày), vào giá mở nến sau. Mỗi dấu hiệu lấy lần đầu, nghỉ 24 giờ.
1. V1 volume lớn mà nến nhỏ (volume H1 ≥ 2,5 lần trung bình 7 ngày cùng giờ, thân ≤ 0,3 ATR): theo phía mua/bán chủ động → 24 giờ.
2. V2 volume nổ kèm nến to (≥ 2,5 lần, thân ≥ 1 ATR): theo hướng nến → 24 giờ.
3. V3 mua/bán chủ động 24 giờ lệch nhất 10% hai đầu (so 90 ngày), giá 24 giờ đi < 1 ATR ngày/3: theo phía chủ động → 24 giờ.
4. V4 cạn volume (24 giờ thấp nhất 10% của 30 ngày) rồi H1 đóng vượt đỉnh/đáy 24 giờ: theo hướng phá → 24 giờ.
5. V5 QQQ một giờ chạy ≥ 1,5 lần dao động giờ của nó: BTC theo cùng hướng → 4 giờ (QQQ 1h Yahoo, ~730 ngày).
6. V6 như V5 kèm volume QQQ ≥ 1,5 lần cùng giờ → 4 giờ.
7. V7 QQQ ngày volume ≥ 1,5 lần trung bình 20 ngày: theo hướng ngày đó → BTC 3 ngày (2014+).
8. V8 IBIT ngày volume ≥ 1,5 lần trung bình 20 ngày: theo hướng ngày đó → BTC 3 ngày (2024+).
**Đạt:** p một phía < 5% sau Holm (8 phép) so với cùng dấu hiệu bị xê dịch vòng (giữ cụm), dương ở cả hai nửa, và trung bình sau phí 0,14% còn > 0.
Kèm báo: độ lớn |đi| sau dấu hiệu so với lúc thường (báo có sắp chạy to không).

---
## Kết quả vòng 1, và vòng 2 cố đánh đổ V2 (viết TRƯỚC khi tính vòng 2)
Chỉ **V2** đạt: n 925, +0,51 ATR sau 24 giờ, giả 0, p 0,0002 (Holm 0,002), hai nửa +0,42/+0,60, sau phí +0,30, đúng hướng 50%. V1, V3–V8 rớt. A1: ngày QQQ tăng mạnh BTC +2,2% trong ngày, 3 phiên sau −0,6%. A2: BTC và QQQ chạy cùng lúc, không ai đi trước ở 5 phút và 1 giờ.
- **S1 công của volume:** nến to (thân ≥ 1 ATR) volume < 2,5 lần, ghép theo cỡ thân (5 nhóm) với V2. Volume có công khi hiệu trung bình > 0, p < 5% (bootstrap).
- **S2 coin khác, dữ liệu chưa xem cho luật này:** ETH, BNB, SOL, XRP, ADA, DOGE, LTC, LINK H1 2020+. Đạt khi trung bình gộp sau phí > 0, ≥ 6/8 coin dương trước phí, p gộp < 5% (xê dịch cùng một khoảng cho mọi coin).
- **S3 trùng với bot Trend:** V2 khi la bàn C7 cùng chiều / ngược chiều / không có. Nếu lời nằm hết ở "cùng chiều" thì bot đã ăn rồi.
- **S4 dùng làm bộ lọc C7:** lệnh C7 (BTC+ETH 2014+) chia theo volume nến M15 phá (so cùng khung giờ 7 ngày): ≥ 2,5 lần và < 2,5. Đáng dùng khi nhóm volume thấp có trung bình ≤ 0 ở cả hai nửa, hoặc nhóm cao hơn nhóm thấp p < 5% ở cả hai nửa.
- **S5 độ vững (chỉ báo):** ngưỡng volume 2/2,5/3, thân 0,75/1/1,5, giữ 12/24/48/72 giờ, từng năm.

### Kết quả vòng 2
- **S1** trên riêng BTC: hiệu ghép cỡ +0,28, p 0,16 → RỚT mức đã khoá. Tính thêm sau (không khoá trước) trên 9 coin, khối 2 tuần: +0,50 ATR (90% +0,26..+0,75), p < 0,001; 9/9 coin nến to volume lớn hơn nến to volume thường.
- **S2 ĐẠT:** 8 coin gộp +0,27, sau phí +0,13, p 0,0002; 7/8 coin dương trước phí, 5/8 sau phí. (Chưa trừ funding.)
- **S3:** lời nằm ở "cùng chiều la bàn C7": BTC +1,18, ETH +0,84; không la bàn +0,15 / +0,23 (≈ phí 0,2) ⇒ vào sớm trước khi có xu hướng thì không ăn; bot Trend đã ăn phần cùng chiều.
- **S4** lọc C7 theo volume nến phá: +0,88 so với +0,70R, p 0,29; nhóm volume thấp vẫn dương cả hai nửa → không dùng làm bộ lọc.
- **S5:** BTC dương cả 7 năm, cả 9 ô lưới; 5% lần tốt nhất mang 127% lời, đúng hướng 50%.
- **A3:** ở đáy 24 giờ có volume ≥ 2,5 lần thì 12% thành cú chạy (≥8 ATR/24h), không có thì 5%; đỉnh 11% so với 5%. (Kế hoạch ghi 5 ATR, code dùng 8 ATR và chỉ cho đi ngược 1,5 ATR.)
- **C7:** 63 lệnh to nhất: lúc vào giá đã chạy ~5R từ đáy/đỉnh 7 ngày, sau đó còn ~13R (trung vị).
