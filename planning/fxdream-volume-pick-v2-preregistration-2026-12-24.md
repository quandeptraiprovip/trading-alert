# Chọn cây volume giống tác giả hơn (24/12/2026, vòng 2)
User: "nghiên cứu thêm, kỹ hơn để chọn cây vol đúng hơn". Chỉ dùng cho lớp hiển thị trên chart, không đụng bot.

## Bằng chứng gốc mới tìm ra (trước khi chấm)
- Mã chỉ báo "Volume spike" tác giả dán trên màn hình (`6jH5vxKuBWk` 13:57, 24/06/2023): `volume > 2.5 * sma(volume,14)[1]`, thông báo "Volume đột biến".
- `hLaHzo-HqRY` 20:55 (17/12/2025): cây nào đột biến so với trung bình đều là "kích vol"; người mới thì cứ lấy cây lớn nhất.
- `v6n1lukDbRM` 52:22 (07/01/2026): trên chart gõ nhãn "vol spike" và "vol climax"; "so ngang với khu vực… nó cũng top ba".
- `0YNxVrnuki8` 92:34 (15/04/2026): không dùng chỉ báo VSA tô màu vì "nó đánh dấu màu tím nhưng em không có đánh dấu": mắt tác giả không trùng hẳn với công thức.

## Luật chấm (khoá trước khi đọc nhãn mới)
- Tập chọn: 26 cây BTC cũ. Tập chấm: cây BTC M15 mới, lấy từ đoạn phim quanh lúc tác giả nói "cây vol này nè", đọc giờ ở vạch chữ thập hoặc mũi tên/nhãn trên chart. Bỏ cây trùng tập cũ (±2 nến). Nhãn được ghi ra TRƯỚC khi tính luật.
- 10 cách chấm trong `sc.py` (0 = luật đang dùng). So ở cùng số cây tô màu mỗi ngày: chính 3 cây/ngày, phụ 1,5 / 5 / 7.
- Trúng = luật đánh dấu cây đó hoặc cây liền kề.
- Chọn cách tốt nhất trên tập cũ ở 3 cây/ngày (hoà thì xét 1,5 rồi 5), rồi chấm MỘT lần trên tập mới so với luật 0. Đổi chart nếu trúng nhiều hơn luật 0 trên tập mới; báo cả số cây và sai số.
- Hai bậc: "kích vol" chấm riêng công thức nguyên bản 2,5 × TB14.

## Kết quả (chấm một lần, nhãn khoá trước: sha256 a7179f66…)
- Tiêu chuẩn nhận nhãn (đặt sau khi xem độ khớp, trước khi chấm luật): khớp hình ≥0,83 và hơn phương án nhì ≥0,12, hoặc giờ đọc thẳng/tác giả nói. 41 nhãn, bỏ 3 trùng tập cũ → 38 cây BTC M15 từ 21 video.
- Tập cũ chọn cách 8 (cao so với 5 ngày). Tập mới ở 3 cây/ngày: cách 8 trúng 24/38, luật đang dùng 26/38; 1,5/ngày hoà 16–16; 5/ngày 27 so với 30. → Cách 8 KHÔNG hơn, giữ luật chính.
- Cách 5 (nhìn cả 6 giờ sau) trúng 29/38 ở 3 cây/ngày nhưng không phải cách đã chọn và cần biết nến sau, không dùng.
- Luật chính đúng như trên chart (≥5×): 27/38 mới, 19/26 cũ, 3,5 cây/ngày.
- Bậc "kích vol" 2,5 × TB14 nguyên bản: 33/38 mới, 23/26 cũ, 6,8 cây/ngày. Gộp hai bậc: 35/38 mới, 24/26 cũ, 7,8 cây/ngày; cây ngẫu nhiên (cao nhất ±3 nến) trúng 37%.
- Ở cùng số cây, công thức tác giả KHÔNG hơn các cách khác; thêm vì là định nghĩa của tác giả và bắt được cây luật chính sót.
- Hạn chế: chỉ có cây tác giả chỉ vào, không có cây tác giả bỏ qua → không đo được tỷ lệ tô thừa. Nhiều nhãn cùng một video nên không độc lập. Vàng chưa kiểm (tác giả xem OANDA, chart dùng Binance).
- Chart: thêm bậc vàng nhạt; bot không đổi.
