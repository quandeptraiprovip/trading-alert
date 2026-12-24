# Kiểm định lại bot trend C7: có lợi thế thật không, có overfit không

Viết ngày 23/12/2026, TRƯỚC khi tải dữ liệu mới và trước khi tính bất kỳ số nào ở dưới.

## Vì sao phải làm lại

C7 (la bàn H1 168/336/224 nến, 4×ATR; vào M15 phá 24 nến; SL 2×ATR H1; thoát khi la bàn đổi) được chọn ngày 21/12/2026 trong phiên Antigravity. Đọc lại các script ở đó: khoảng 60–70 kiểu trend đã được so với nhau (H4: 15 kiểu; M15 và H1 nhiều độ dài: 16 kiểu; đa khung: khoảng 20 kiểu; vòng cuối A/B/C: 18 kiểu), tất cả chấm trên BTC 2020–2026, vàng và 7 coin (có ETH). Vì vậy lãi 2020–2026 của C7 đã bị "chọn cái đẹp nhất", không dùng để chứng minh chính nó.

Đã biết trước khi viết: BTC+ETH 2020–2026 Sharpe 1,27; 16 coin lớn 0,97; 40 coin chưa từng dùng 0,41 (P không lời 14,7%, không đậu); vào bừa thuận la bàn đạt 88% tiền của C7 trên BTC+ETH.

## Quy ước

Phí và trượt 0,07% mỗi chiều. Funding thật từ 2020; trước đó và trên giá giả lập: chiều mua trả 0,01% mỗi 8 giờ. Vào ở giá mở nến sau tín hiệu, SL khớp cả khi giá nhảy qua. Lãi lỗ tính theo ngày. Khoảng tin cậy: bootstrap khối 28 ngày. BTC và ETH mỗi mã nửa tiền. Không đổi tham số nào của C7.

**Lưới** (mọi kiểu "hàng xóm" mà người chọn có thể đã lấy): độ dài la bàn 48, 72, 96, 120, 168, 240, 336 nến H1 (short gấp đôi, thoát 4/3); la bàn 3, 4, 5×ATR; phá M15 16, 24, 32, 48, 96 nến; SL 1,5; 2; 2,5; 3; 4×ATR. Tổng 525 kiểu.

## Các phép

- **T1 (chính): dữ liệu trước giai đoạn chọn.** C7 nguyên bản trên BTC từ 01/2012 (Bitstamp, rồi Binance giao ngay từ 08/2017) và ETH từ 06/2016 (Coinbase, rồi Binance giao ngay), chỉ tính tới 30/11/2019, trước mọi dữ liệu mà lúc chọn đã dùng. **Đậu** khi P(Sharpe ≤ 0) < 5% cho BTC+ETH gộp.
- **T1b.** Cùng giai đoạn chưa ai nhìn, 16 coin có cặp USDT trên Binance giao ngay trước 07/2018, gồm cả coin đã chết: BNB BCC NEO LTC QTUM ADA XRP EOS IOTA XLM ONT TRX ETC ICX NULS VET. Đậu cùng ngưỡng.
- **T2. Trừ phần may do chọn nhiều kiểu.** Deflated Sharpe với 100 và 525 lần thử. Đậu khi ≥ 95% ở 100 lần thử.
- **T3. Xác suất overfit (PBO, CSCV 16 khối) trên lưới 525 kiểu.** Đậu khi < 25%. Kèm vị trí của C7 trong lưới và Sharpe giữa lưới.
- **T4. Đi tới từng năm.** Đầu mỗi năm 2022–2026, chỉ dùng quá khứ để chọn kiểu tốt nhất trong lưới, rồi chạy năm đó. Đậu khi Sharpe ghép lại ≥ 60% của C7 cùng năm và P(≤ 0) < 5%.
- **T5. Giá không có trend.** Lật dấu ngẫu nhiên từng ngày (cùng dấu cho BTC và ETH, theo phần trăm), giữ nguyên biên độ và nhịp trong ngày. (a) C7 thật so với C7 trên 1.000 lịch sử giả; (b) khắt khe hơn: C7 thật so với kiểu TỐT NHẤT trong 525 kiểu trên mỗi lịch sử giả, 300 lịch sử. Đậu khi p(b) < 5%.
- **T6. Có hơn mua rồi để đó không.** Hồi quy lãi ngày của C7 theo lãi BTC và ETH; phần dư (alpha) phải dương với p < 5%.
- **T7. Dời mốc nến H1** 0/15/30/45 phút, cả hai mã. Đậu khi cả bốn mốc đều có Sharpe ≥ 60% của mốc gốc.
- **T8. Tập trung.** Bỏ 1%, 2%, 5% lệnh lớn nhất; bỏ từng năm. Mô tả.
- **T9. Đời thật.** $2,5 mỗi mã, đêm 0–6h nửa tiền tự vào; ban ngày duyệt trễ ngẫu nhiên 0–25 phút và lỡ 20% đề nghị; khối lượng làm tròn xuống, bỏ lệnh dưới mức tối thiểu của sàn; giá BTC và ETH quy về mức hôm nay. Mô tả bằng $/năm.
- **T10. Bot có làm đúng cái đã đo không.** Chạy chính lớp `H4TrendLive` của bot với sàn giả trên 180 ngày gần nhất, so từng lệnh với bộ chạy lại. Đậu khi ≥ 95% lệnh trùng giờ vào và chiều.

## Cách kết luận (khoá trước)

- **"Có lợi thế thật"** khi T1 và T5(b) đều đậu.
- **"Overfit không đáng kể"** khi T3 và T4 đậu, và Sharpe giữa lưới ≥ 60% của C7.
- Rớt phép nào thì nói rõ phép đó. Không đổi ngưỡng sau khi thấy số. Kỳ vọng đưa cho người dùng lấy số THẤP hơn giữa: giữa lưới, đi tới từng năm, và T1.

## Bổ sung 1 (viết sau khi có T1–T10 của C7, TRƯỚC khi chạy FX Dream trên dữ liệu cũ)

FX Dream đúng cấu hình bot đang chạy (4 nhánh key volume, 1 vị thế mỗi lúc), không đổi tham số, trên BTC và ETH từ 01/2014 (ETH từ 06/2016) tới 30/11/2019. Bỏ 2012–2013 vì nhiều nến không có giao dịch nên so khối lượng vô nghĩa. Event Key không chạy được (lịch tin chỉ có từ 2020). **Đậu** khi P(Sharpe sau phí ≤ 0) < 5% cho BTC. Báo cả trước phí.

Phép thêm cho C7, không khoá trước: xáo thứ tự các ngày nhưng giữ mức tăng cả giai đoạn hoặc từng năm; lưới 525 kiểu trên 16 coin lớn và 40 coin chưa dùng; la bàn tính bằng 1.000 nến như bot thật.

---

# KẾT QUẢ (viết sau; mọi thứ phía trên đường kẻ giữ nguyên)

SHA-256 của phần luật: `ec3c63d6…` (bản đầu, 08:40) và `fb39646d…` (có Bổ sung 1, 08:55).

Bộ chạy lại viết bằng C, trùng từng lệnh với bộ TypeScript cũ (788/788). Trên giá lật ngẫu nhiên từng nến, trước phí ra 0 (−0,6 ± 1,0 R/năm), nên không nhìn trước tương lai.

| Phép | Kết quả | Đậu? |
|---|---|---|
| T1 BTC 2012 + ETH 2016 tới 11/2019 | Sharpe 1,62 [1,05; 2,13], P(≤0) 0,0%; +49,5 R/năm; năm nào cũng dương. Cắt ở 31/8/2019: 1,61. Chỉ giá Binance từ 9/2017: 1,24, P 0,5%. Phí 0,25% mỗi chiều: 1,32 | Đậu |
| T1b 16 coin khác tới 11/2019 | Sharpe 0,88, P 4,3%; 13/16 coin dương. Cắt ở 31/8/2019 thì P 7,2% | Đậu sát ngưỡng |
| T2 Deflated Sharpe, 100 lần thử | 87,0% (độ tản của lưới); 74,3% nếu coi các lần thử là độc lập | **Rớt** |
| T3 PBO trên lưới 525 kiểu, 2020–2026 | 2,7%; C7 hạng 196/525; giữa lưới 0,95 = 75% của C7 (1,26); 525/525 kiểu dương | Đậu |
| T4 Đi tới từng năm 2022–2026 | Sharpe 1,31 = 110% của C7, P 0,5% | Đậu |
| T5a C7 so với C7 trên 1.000 lịch sử không trend | p 0,001 | Đậu |
| T5b C7 so với kiểu may mắn nhất trong 525, 300 lịch sử | p 0,0066 | Đậu |
| T6 Alpha so với mua giữ BTC + ETH | +25,4 R/năm [5,4; 46,0], P 0,5% | Đậu |
| T7 Dời mốc nến 0/15/30/45 phút | Sharpe 1,26 / 1,12 / 1,29 / 1,34 | Đậu |
| T8 Tập trung | Bỏ 1% lệnh lớn nhất (8 lệnh) còn 28% lãi; bỏ 2% thì hết lãi | Mô tả |
| T9 Đời thật $2,5 mỗi mã | $139/năm; lỡ một nửa số đề nghị còn $124; trượt giá gấp đôi còn $116; lùi vốn giữa khoảng $98 | Mô tả |
| T10 Phát lại `H4TrendLive` 180 ngày | 63/63 lệnh trùng giờ vào, chiều, giờ ra và R | Đậu |

**Theo luật kết luận đã khoá:** có lợi thế thật (T1 và T5b đậu); overfit không đáng kể (T3, T4 đậu, giữa lưới ≥ 60%). T2 rớt: riêng dữ liệu từ 2020 thì chưa đủ, phần bằng chứng mạnh nhất đến từ giai đoạn 2012–2019.

**Kỳ vọng** lấy số thấp nhất như đã hứa, là giữa lưới: 21,5 R/năm = 68% của C7. Đổi ra đời thật với $2,5 mỗi mã: một năm giữa khoảng $81, một phần mười xấu nhất từ −$63 trở xuống, 25% số năm lỗ; ba năm liền lỗ 11%. Lùi quá $170 trong ba năm: 10% nếu như quá khứ, 27% nếu còn 68%, 82% nếu hết lợi thế.

## Phép thêm (không khoá trước)

- **Xáo thứ tự ngày, giữ nguyên mức tăng từng năm:** C7 giả còn Sharpe 0,36 (2012–2019) và 0,01 (từ 2020). 85% và 97% tiền đến từ sóng nhiều ngày, không phải nhờ giá lên. Alpha 2012–2019: +33 R/năm [14,5; 51,0].
- **Tốc độ tốt nhất đã đổi giữa hai thời.** Hạng của 525 kiểu ở hai giai đoạn tương quan −0,81. La bàn 2 ngày: 2,24 → 0,55; 7 ngày: 1,67 → 1,27; 10 ngày: 1,68 → 1,48; 14 ngày: 1,45 → 1,42. Lấy kiểu tốt nhất của 2012–2019 đem chạy 2020–2026 chỉ được Sharpe 0,48. PBO gộp 2014–2026 là 76%. Nghĩa là đừng chọn tham số theo kết quả gần đây; C7 không đứng đầu thời nào nhưng sống được cả hai.
- **Lợi thế mòn ở rìa.** 16 coin lớn: 1,43 (2020–2023) → 0,36 (2024–2026). 40 coin chưa dùng: 0,85 → −0,05. BTC+ETH: 1,28 → 1,23. La bàn dưới 5 ngày trên BTC+ETH, 730 ngày cuối: −0,20 đến 0,29.
- **730 ngày cuối, R/năm của C7:** BTC+ETH 23,2 (cả giai đoạn 31,5); 16 coin lớn −2,2 (16,4); 40 coin nhỏ −6,5 (5,2). Năm 2025 và 2026 cả hai nhóm coin kia đều âm. La bàn 2/3/4 ngày trên BTC+ETH: −4,3 / 5,5 / 6,5, trước đó khoảng 20–24.
- **La bàn của bot chỉ tải 1.000 nến H1** nhưng trùng 100% với bản đủ lịch sử. Tải 500 nến thì sai (16/27 lệnh lớn của BTC ra đúng lúc), nên đừng giảm số nến.

## FX Dream (Bổ sung 1)

BTC 2014–11/2019: 1.413 lệnh, trước phí +0,03R mỗi lệnh (P(≤0) 13%), sau phí Sharpe −2,72. **Rớt.** Riêng giá Binance từ 9/2017: trước phí −0,11R mỗi lệnh. ETH 2016–2019: trước phí +0,05R, sau phí Sharpe −1,20. Cùng giai đoạn trên BTC, C7 được Sharpe 1,69 sau phí. Không giai đoạn nào FX Dream khác 0 trước phí, và giai đoạn nào cũng lỗ rõ sau phí.

## Giới hạn

- Trước 2017 thị trường mỏng, trượt giá thật có thể lớn hơn 0,25%; giá là giao ngay, chiều xuống coi như đánh được. Lãi thời đó gần hết từ chiều lên.
- Ai cũng biết BTC có trend mạnh trước 2019, nên loại luật "đi theo trend" không hẳn là chọn mù; chỉ tham số là chưa từng thấy dữ liệu đó.
- Bản H4 anh em từng chạm giá từ 8/9/2019; vì vậy có thêm mốc cắt 31/8/2019.
