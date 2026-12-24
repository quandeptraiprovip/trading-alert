# Tìm hướng trade tốt hơn bot kép hiện tại — luật chấm chốt trước khi tính (23/12/2026)

Viết trước khi chạy bất kỳ phép tính nào của đợt này. Phần "Kết quả" ở cuối chỉ được thêm, không sửa phần luật.

## Câu hỏi

Đang chạy: `dual-bot.ts` = Trend C7 + FX Dream (4 nhánh key volume + Event Key), BTC và vàng, $5 mỗi lệnh, khoá chéo từng mã.
Câu hỏi: **với cùng số tiền rủi ro, chạy cái gì thì tốt hơn?**

"Tốt hơn" hiểu là: lãi trên mỗi đồng sụt vốn cao hơn, dương ở nhiều năm hơn, và người có vài trăm đô vẫn đặt được lệnh.

## Cách tính tiền chung cho mọi ứng viên

- Dữ liệu Binance USDT-M. Cửa sổ so sánh chung: 2020-10-01 → 2026-12-22.
- Phí taker 0,05% + trượt 0,02% mỗi chiều; **funding thật** từng kỳ (thiếu thì lấy 0,01%/8h).
- Tín hiệu ở nến đóng, vào và thoát theo luật ở giá mở nến kế tiếp. SL khớp ở giá xấu hơn giữa SL và giá mở (tính cả gap).
- Lãi/lỗ ghi theo giá thị trường mỗi ngày (00:00 UTC), đơn vị R = tiền rủi ro một lệnh.
- Chấm bằng: R/năm, Sharpe ngày, sụt lớn nhất, lãi ÷ sụt, số năm dương, 365 và 730 ngày gần nhất. Khoảng tin cậy: bootstrap khối 4 tuần.

## Mốc so

- **B0** bot kép như đang chạy, giả định duyệt mọi lệnh; đêm (00–06 giờ VN) nửa vol; khoá chéo như code.
- **S1** chỉ C7 trên BTC (tắt FX Dream, bỏ vàng).

## Ứng viên (không tham số nào được chỉnh theo kết quả đợt này)

| Mã | Nội dung | Vì sao có thể tốt hơn |
|---|---|---|
| S2, S3 | Preset H4, A2 trên BTC | ít lệnh, ít phí hơn C7 |
| S4 | Chia đều rủi ro cho H4 + A2 + C7 trên BTC | bớt phụ thuộc may rủi của một tốc độ, 0 tham số mới |
| S5 | Preset H4 trên 8 coin thanh khoản nhất, chọn lại đầu mỗi tháng bằng volume 30 ngày trước đó, **gồm cả coin đã bị gỡ khỏi sàn** | thêm cược khác BTC; tránh chọn coin theo kết quả |
| S6 | Như S5, chia đều H4 + A2 | như S4, trên rổ |
| S7 | Preset H4 trên **tỉ giá coin/BTC** (long coin + short BTC hoặc ngược lại), cùng rổ S5 trừ BTC | trend không phụ thuộc hướng BTC |
| S8 | Xếp hạng 50 coin thanh khoản nhất theo lợi suất 21 ngày, long 10 mạnh nhất, short 10 yếu nhất, đổi mỗi thứ Hai | hiệu ứng động lượng chéo đã công bố cho crypto; trước giờ mới thử trên 8 coin |
| S9 | Điểm vào FX Dream (BTC), chỉ lấy lệnh cùng chiều la bàn H1 của C7, giữ tới khi la bàn đổi chiều hoặc chạm SL của FX Dream | giữ cách vào lệnh mà bạn quen, đổi cách giữ lệnh |

S5 và S6 loại hợp đồng chỉ số, stablecoin, TradFi. Cần ≥ 60 ngày lịch sử. Coin rời rổ thì giữ lệnh đang mở tới khi thoát, không mở mới.

## Tiêu chuẩn

**Thay thế S1** (S2–S6, S9) thì cần đủ cả bốn:
1. Sharpe cao hơn S1, xác suất bootstrap cặp ≥ 80%;
2. dương ít nhất 5/7 năm lịch, không năm nào quá 50% tổng lãi;
3. dương ở cả 4 pha nến (lệch 0/1/2/3 giờ với H4; 0/15/30/45 phút với H1);
4. riêng rổ: dương khi đổi N = 5 và N = 12; riêng S9: hơn vào lệnh ngẫu nhiên cùng chiều la bàn, cùng khoảng SL (≥ 95% trong 200 lần).

**Thêm vào S1** (S7, S8) thì cần: alpha sau khi trừ BTC và S1 có t ≥ 2, và làm Sharpe tổng tăng với xác suất ≥ 80%.

Trượt một điều thì ghi "không chứng minh được là tốt hơn", dù con số đẹp.

## Ba phép đo phụ

- **Giá của khoá chéo:** C7 mất bao nhiêu R vì FX Dream đang giữ chỗ.
- **Giá của bấm duyệt:** bỏ ngẫu nhiên 20% và 40% tín hiệu trend; và vào trễ 30 phút.
- **Trend có phải chỉ là "ôm BTC":** hồi quy lợi suất ngày của trend lên BTC; so với mua-giữ BTC ở cùng mức biến động.

## Biết trước (để không giả vờ là mới)

Các đợt trước đã cho: FX Dream không hơn ngẫu nhiên; C7/A2/H4 trên BTC dương 6–7 năm với t ≈ 2,1–2,5; 730 ngày gần nhất yếu; rổ 8 coin chọn theo thanh khoản có Sharpe 1,2–1,4 với luật Turtle nhồi lệnh (chưa có coin đã chết). S5–S6 vì vậy không phải phép thử mù hoàn toàn; phần mới là luật một lệnh đơn giản, coin đã gỡ sàn, funding thật và so cùng rủi ro với bot hiện tại.

---

# Kết quả (thêm ngày 23/12/2026, phần luật ở trên giữ nguyên)

## Trả lời ngắn

1. **Không ứng viên nào đủ tiêu chuẩn thay C7 trên BTC.**
2. **Thứ kéo bot kép xuống là FX Dream.** Bỏ nó ra thì cùng số tiền rủi ro, lãi mỗi năm từ 8,7R lên 36,4R. Bootstrap cặp: S1 tốt hơn B0 trong 100% số lần.
3. **Nên đổi vàng lấy ETH.** Ý này thêm sau khi đã chấm xong, nên coi là hợp lý chứ chưa chứng minh.

Trang hình nến đi kèm: xem link trong ghi nhớ `better-direction-research`.

## Bảng chấm (01/10/2020 → 22/12/2026, sau phí và funding thật, lãi/lỗ theo ngày)

| Mã | R/năm | Sharpe | Sụt | Năm dương | P(hơn S1) | Kết luận |
|---|---:|---:|---:|---:|---:|---|
| B0 bot kép, BTC | 8,7 | 0,29 | 69,8R | 5/7 | 0% | mốc so |
| **S1 C7 BTC** | **36,4** | **1,22** (90%: 0,44–1,89) | 40,1R | 6/7 | – | mốc so, giữ |
| S2 H4 BTC | 12,3 | 1,08 | 15,7R | 5/7 | 28% | trượt điều 1 |
| S3 A2 BTC | 23,0 | 1,24 | 26,4R | 6/7 | 55% | trượt điều 1 |
| S4 ba tốc độ | 23,9 | 1,25 | 25,9R | 6/7 | 65% | trượt điều 1 |
| S5 rổ 8 coin, H4 | 5,7 | 0,92 | 6,4R | 7/7 | 22% | trượt điều 1 |
| S6 rổ 8 coin, H4 + A2 | 8,7 | 1,06 | 6,0R | 7/7 | 35% | trượt điều 1 |
| S7 trend coin/BTC | ≈ 0 | ≈ 0 | – | – | – | loại |
| S8 động lượng chéo tuần | – | 0,85 | – | – | 83% (thêm vào S1) | đạt trên giấy, **loại sau thử ép** |
| S9 vào FX Dream, giữ theo la bàn | 5,5 | 0,27 | 53,9R | 2/7 | – | loại |

- **B0 tách ra:** phần C7 +32,5R/năm; phần FX Dream **−23,9R/năm, âm cả bảy năm lịch** (2020 −10,5; 2021 −2,7; 2022 −36,3; 2023 −39,0; 2024 −16,0; 2025 −27,5; 2026 −16,6). Trước phí, 652 lệnh FX Dream đó cộng lại −5,9R, tức hòa. Dù phí thấp nhất có thể (LIMIT và TP đều maker) vẫn −103R.
- **S1 theo năm:** 60,7 / 10,3 / −3,4 / 86,0 / 38,4 / 3,6 / 31,3. 12 tháng xấu nhất −26,5R. Bốn pha nến Sharpe 1,22 / 1,00 / 1,13 / 1,23.
- **S6** với N = 5 Sharpe 1,10, N = 12 Sharpe 1,26. Rổ êm hơn (lãi mỗi năm ÷ sụt 1,44 so với 0,91) nhưng phần lãi nằm ngoài BTC và trend BTC chỉ 17%, t 0,66.
- **S8 bị loại vì:** đổi ngày cân lại sang sáu ngày kia thì Sharpe chỉ 0,11–0,59; chia đều bảy ngày 0,55 (t 1,49); trượt giá 0,2% còn 0,33; bỏ 10 coin đóng góp nhiều nhất thì −0,25; tuần tệ nhất −128% vốn của phần này. Thứ Hai là ngày may nhất trong bảy ngày.
- **S9:** 144 trong 1.641 tín hiệu cùng chiều la bàn. 86 lệnh +41R, nhưng 65R đến từ 15 lệnh Event Key. Chỉ hơn vào ngẫu nhiên 60% số lần (cần 95%).

## Ba phép đo phụ

- **Khoá chéo:** C7 290R → 288R trước phí. Gần như không mất gì.
- **Bấm duyệt:** bỏ hẳn ngẫu nhiên 20% số lệnh → giữa 33R/năm (19–43); 40% → 25R/năm (9–38), so với 40R/năm nếu đủ (trước funding). Vào trễ 30 phút: 35,6. Bỏ tín hiệu 00–06 giờ: 37,6.
- **Trend có phải ôm BTC:** alpha 28,9R/năm, t 2,26, tức 79% lãi không đến từ việc BTC tăng. Mua giữ BTC ở cùng biến động: 21,1R/năm, Sharpe 0,71, sụt 63R.

## Phần thêm sau, KHÔNG nằm trong danh sách ghi trước

**ETH.** Cùng engine C7 (engine của bot và mô phỏng trùng 422/423 lệnh).

| Mỗi mã nửa rủi ro | R/năm | Sharpe | Sụt | Năm dương | 12 tháng xấu nhất | P(hơn riêng BTC) |
|---|---:|---:|---:|---:|---:|---:|
| ETH C7 một mình | 27,1 | 1,01 | 28,7R | 7/7 | −23,5 | |
| **BTC + ETH C7** | **31,8** | **1,27** | **22,8R** | 7/7 | −15,3 | 60% |
| BTC + ETH A2 | 22,1 | 1,36 | 12,4R | 7/7 | −12,4 | 81% |
| BTC + ETH H4 | 11,3 | 1,19 | 8,8R | 7/7 | −4,7 | 82% |

Engine Turtle và Fast cũ cho cùng hướng (BTC + ETH 1,33 và 1,21; riêng BTC 1,25 và 1,07). Bốn pha nến của ETH C7: 1,01 / 0,99 / 1,14 / 1,17. Tương quan lãi ngày BTC–ETH 0,57. Lâu nhất không có đỉnh mới: 317 ngày (riêng BTC 735). BTC + ETH theo năm: 31,9 / 15,8 / 7,9 / 51,4 / 41,6 / 18,7 / 30,6.

**Vàng.** C7 trên PAXG 6,3 năm −3,8R/năm, A2 −1,4, H4 +0,3. XAUUSDT thật mới có một năm: C7 +6,9R, trong đó ba lệnh lớn nhất nhiều hơn cả tổng.

**Đặt TP** (trung bình BTC và ETH, R/năm): không TP 32,6; TP 20R 29,6; 10R 21,2; 5R 14,5; 3R 9,0; 2R 3,9. Kéo SL về hòa vốn khi đã lời 1R / 2R / 3R: 32,6 / 30,8 / 32,4.

**Bấm duyệt muộn** (BTC, R/năm): ngay 37,2; 1 giờ 38,6; 2 giờ 37,6; 4 giờ 39,0; 8 giờ 38,4; 12 giờ 33,7. Lỡ ngẫu nhiên một nửa số đề nghị nhưng bot báo lại ở lần phá sau: 37 (32–39).

**Hình dạng của lãi** (BTC + ETH): 127 lệnh mỗi năm, thắng 27%, chuỗi thua dài nhất 25, bỏ 5% lệnh lớn nhất thì +396R thành −228R.

**FX Dream trong sóng lớn:** chạy riêng, trong 27 lệnh C7 lời từ 5R trở lên, FX Dream có 151 lệnh, −46R trước phí (118 lệnh ngược chiều). Ngoài các đoạn đó 849 lệnh, +11R trước phí.

**Cỡ lệnh ở giá hôm nay** (BTC 48.600, ETH 1.564; sàn lệnh $50 và $20, bước 0,001): $2,5 mỗi mã thì đặt được 70% số lệnh BTC nếu đêm vào nửa cỡ (86% nếu không), 99–100% số lệnh ETH; lãi khoảng $151–155/năm, sụt khoảng $91–110. $2 mỗi mã thì chỉ còn 57–72% số lệnh BTC.

**Một năm bất kỳ** (bốc lại khối 90 ngày, $5 mỗi lần vào; 5% / giữa / 95%; xác suất lỗ):

| | 5% | giữa | 95% | lỗ |
|---|---:|---:|---:|---:|
| Bot kép, BTC | −190 | +12 | +338 | 47% |
| C7 BTC | −81 | +134 | +514 | 17% |
| C7 BTC + ETH | −34 | +139 | +385 | 10% |
| C7 BTC + ETH, lợi thế chỉ còn nửa | −114 | +60 | +308 | 32% |

Sụt trong ba năm, mức xấu 5%: BTC + ETH 34R ($170); C7 BTC 51R; bot kép 90R.

**Rổ cũ (Turtle/Fast nhồi lệnh) tính cả coin đã chết:** top 8 theo tháng cho Sharpe 1,05 (Turtle) và 0,90 (Fast); CORE8 cho 1,64. Không hơn C7 trên BTC. Ghép C7 BTC với rổ Turtle: Sharpe 1,33, P(hơn riêng C7) 74%, chưa tới 80%.

**Sharpe ở khung dài hơn (tháng / quý):** C7 BTC 0,92 / 0,90; BTC + ETH 1,03 / 1,18; S6 1,06 / 1,30. Sharpe tính theo ngày của C7 hơi đẹp hơn thực tế.

## Đọc sao cho đúng

- FX Dream ở đây là **bot vào mọi tín hiệu**, không phải mắt duyệt của người. Muốn biết mắt duyệt có hơn không thì xem `/stats` trên Telegram.
- Lợi thế trend có bằng chứng khá (alpha t 2,26 trên BTC, ETH dương 7/7 năm) nhưng dựa vào vài lệnh rất lớn.
- Cửa sổ bắt đầu 10/2020 nên năm 2020 chỉ có ba tháng.
- `/bias all off` tắt đặt lệnh của FX Dream, kể cả Event Key và ban đêm, vẫn gửi ảnh và ghi sổ giấy (`bias-skip`). Mã mới thêm vào `DUAL_SYMBOLS` mặc định là bật.
