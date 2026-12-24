# Lấy cây volume theo đúng cách tác giả chỉ trên màn hình (24/12/2026)
User: "kết hợp xem lời và ảnh chụp để biết được volume nên được lấy như thế nào".

## Đọc được gì từ lời + ảnh (65 ảnh lúc tác giả nói về volume, 18 video 12/2025–12/2026; xem kỹ 30 ảnh)
- Khung M15 gần như luôn luôn. BTC: BTCUSDT perp Binance. Vàng: OANDA, volume tick. Chỉ báo Volume mặc định, không đường trung bình, không ngưỡng.
- "Bự" là so bằng mắt với các cột xung quanh trên màn hình (5–8 ngày). Không có công thức; người xem hỏi "chọn cây nào uy tín" (16/12/2026) không được trả lời thành công thức.
- Màu cột không quyết định hướng (`Id4amFcTJ38` 00:42).
- Đo 26 cây BTC tác giả chọn: trung vị 8,6 lần trung vị một ngày trước, 2,9 lần cây to nhất 2 giờ trước, biên độ nến 3,2 ATR M15; 58% nằm ở đỉnh/đáy 24 giờ (nến to volume lớn nói chung 62%).
- Cách cũ của tôi (H1, volume ≥ 2,5 lần cùng giờ, thân ≥ 1 ATR) chỉ trùng 46% cây tác giả chọn.

## Định nghĩa mới, rút từ 15 cây cũ, chưa nhìn lời lỗ
Nến M15: volume ≥ 5 lần trung vị 96 nến trước, ≥ 40% cây to nhất 96 nến trước, biên độ ≥ 1,5 ATR(M15, 14 ngày). Phủ 80% cây cũ, 64% của 11 cây mới chưa dùng (chọn bừa ~7%), khoảng 1,7 cây/ngày. Vàng XAUUSDT phủ 50%: kém tin hơn vì tác giả nhìn volume tick OANDA.

## Chạy lại các ý (luật viết TRƯỚC khi tính)
M15 perp có trong máy: BTC, ETH, SOL, ADA, AVAX, DOGE, DOT, XRP, đoạn nào có thì dùng. Đơn vị ATR H1 ≈ 2×ATR M15. Kết quả 24 giờ sau trừ khi ghi khác, vào giá mở nến kế, phí 0,14%. Nghỉ 24 giờ giữa hai lần cùng loại. "Cây lớn" = định nghĩa mới; "kích" = volume ≥ 3 lần trung vị; "không vol" = < 1 lần. Key = giá ĐÓNG cây lớn (chỗ tác giả hay đặt bút).
- A0 cây lớn đi tiếp theo hướng nến (so xê dịch vòng).
- A1 chỗ thường trừ chỗ quan trọng (đỉnh/đáy 7 ngày, giá đóng cây lớn cũ trong 15 ngày).
- A2 climax: cây lớn, to nhất 3 ngày, sau 6 giờ chạy ≥ 3 ATR cùng chiều: quay đầu, so với cú chạy y vậy không có cây lớn.
- A2b như A2 và nến đã rút râu (đóng ở nửa ngược hướng chạy), đúng hình "vol climax" trên ảnh 07/01/2026: quay đầu > 0?
- A3 về key có kích trừ không vol (theo hướng cây lớn).
- A4 đóng xuyên key: cây lớn trừ không vol (đi tiếp hướng xuyên).
- A5 phá 48 giờ bằng cây lớn rồi 1 giờ đứng im: quay đầu, trừ nhóm không đứng im.
- A6 hai cây lớn cùng mức (cách 1–72 giờ, lệch ≤ 0,3 ATR) trừ một cây.
- A7 đợi 8 giờ trừ vào ngay.
- A9 cây lớn 19:30–23:59 VN trừ giờ khác.
Đạt: đúng chiều tác giả, Holm < 5% (10 phép), cùng dấu hai nửa, ≥ 6/8 coin. Đáng dùng: nhóm được chọn còn dương sau phí. XAUUSDT chỉ báo kèm.

## Kết quả (SHA-256 lúc khoá: 6610eee2cd43855f67001f024876cfaeacb3c4509f863d8685b82a737bebae8b)
Đính chính phần trên: 65 ảnh lấy từ 22 video (không phải 18); 30 ảnh xem kỹ gồm 28 ảnh M15, 1 ảnh M5 EURUSD, 1 ảnh trang lợi suất.
Không phép nào qua Holm. ATR H1, 24 giờ, 8 coin.
| Phép | Hiệu | p | Nửa đầu/sau | Nhóm chọn sau phí |
|---|---|---|---|---|
| A0 cây lớn đi tiếp | +0,18 | 0,040 | +0,12/+0,23 | +0,01 |
| A1 chỗ thường trừ chỗ quan trọng | +0,18 | 0,34 | +0,19/+0,17 | +0,15 |
| A2 climax quay đầu | −0,61 | 0,021 | −0,68/−0,55 | −0,71 (ngược lời) |
| A2b climax có rút râu | −0,26 | 0,65 | +0,29/−0,80 | −0,43 |
| A3 kích so với không vol khi về key | −0,07 | 0,87 | −0,28/+0,11 | −0,12 |
| A4 đóng xuyên key có/không vol | +0,11 | 0,79 | −0,07/+0,23 | −0,11 |
| A5 nổ lúc phá rồi đứng im là phá giả | +0,51 | 0,025 (Holm 0,22) | +0,65/+0,38 | −0,01 |
| A6 hai cây cùng mức | +0,25 | 0,39 | +0,44/+0,01 | −0,03 |
| A7 đợi 8 giờ | −0,05 | 0,52 | −0,12/+0,02 | – |
| A9 giờ Mỹ | −0,06 | 0,71 | −0,37/+0,23 | −0,02 |
Khác lần trước: A7 thành ngang nhau (trước là đợi có hại); A5 rõ hơn, 6/8 coin cùng dấu, nhưng chỉ hòa sau phí. A0 yếu hơn cách lấy H1 cũ.
