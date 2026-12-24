# Rút kinh nghiệm từ lệnh thua của hai bot — luật chấm chốt trước khi tính (23/12/2026)

Người dùng hỏi: có học được gì, rút kinh nghiệm được gì từ các lệnh thua của bot không.

## Đã thấy trước khi viết

Danh sách và hình nến của mọi lệnh bot trong khung chart đang xem: Trend C7 120 ngày (BTC 24 lệnh, vàng 21 lệnh; 31 thua, 14 thắng), FX Dream 45 ngày (BTC 36 lệnh, vàng 7 lệnh). Mọi "bài học" dưới đây rút từ nhìn các lệnh này, nên đoạn từ 25/08/2026 **không** được dùng để chấm. Cũng đã biết từ trước: dời SL về giá vào khi +1R không hại không lợi; đặt TP làm mất lãi; vào trễ tới 8 giờ không đổi kết quả; mắt AI không chọn được lệnh C7 lớn; 10 đặc điểm lúc vào của FX Dream trên 1 năm không tách được thắng thua.

## Dữ liệu chấm

- **A:** BTC + ETH, 10/2020 → 24/08/2026. **B:** BTC 2014 và ETH 06/2016 → 11/2019. **C:** 56 coin khác, 10/2020 → 24/08/2026.
- Lệnh do đúng bộ chạy lại đã trùng 788/788 lệnh với bot. R sau phí 0,07% mỗi chiều. Vào ở giá mở nến sau tín hiệu.

## Trend C7: 15 bài học lúc vào lệnh

Mỗi câu nói một nhóm lệnh **thua nhiều hơn** phần còn lại. Đo tại nến tín hiệu, chỉ dùng quá khứ. "Một phần ba" lấy ngưỡng trên tập A rồi giữ nguyên cho B, C. ATR = biên độ trung bình một nến H1.

| # | Bài học nếu tin vào lệnh thua gần đây | Nhóm bị coi là xấu |
|---|---|---|
| H1 | Đừng đuổi cú dựng đứng | giá đã chạy 4 giờ cùng chiều, tính bằng ATR: một phần ba nhiều nhất |
| H2 | Đừng vào khi nến phá quá to | biên độ nến tín hiệu so với trung bình 96 nến trước: một phần ba to nhất |
| H3 | Nến phá đóng yếu, có râu ngược thì bỏ | vị trí giá đóng trong nến: một phần ba yếu nhất |
| H4 | Đang giằng co thì bỏ | đi thẳng hay đi vòng trong 168 nến H1 (đoạn đường thẳng chia tổng quãng đi): một phần ba thấp nhất |
| H5 | Kèo đầu tiên của sóng hay thua | lệnh số 1 kể từ khi la bàn H1 đổi chiều |
| H6 | Thua 2 lần trong một sóng thì thôi | đã có từ 2 lệnh dính SL trong cùng sóng |
| H7 | Vừa dính SL thì đừng vào lại ngay | dính SL cùng chiều trong 12 giờ trước |
| H8 | Sóng già thì thôi | tuổi sóng: một phần ba già nhất |
| H9 | Phá mà volume thấp thì bỏ | volume nến tín hiệu so với giữa 96 nến trước: một phần ba thấp nhất |
| H10 | Ngược hướng 30 ngày thì bỏ | chiều lệnh ngược với thay đổi giá 30 ngày |
| H11 | Đừng SHORT | mọi lệnh SHORT |
| H12 | Cuối tuần thì bỏ | tín hiệu vào thứ Bảy, Chủ nhật (UTC) |
| H13 | Biến động đang quá lớn thì bỏ | ATR/giá so với giữa 90 ngày trước: một phần ba lớn nhất |
| H14 | Hộp trước khi phá quá rộng thì bỏ | bề rộng kênh 24 nến M15 tính bằng ATR: một phần ba rộng nhất |
| H15 | Đang thua 4 lệnh liền thì nghỉ | trước đó có từ 4 lệnh thua liên tiếp của mã đó |

## Trend C7: 4 bài học khi đang giữ lệnh

- **M1:** 4 giờ mà chưa xanh thì cắt. **M2:** 12 giờ mà chưa xanh thì cắt. **M3:** đã lên +1,5R thì dời SL về giá vào. **M4:** đã lên +2R thì dời SL lên +1R.

## FX Dream (BTC): 5 bài học, chấm bằng R trước phí

Tập A: 10/2020 → 24/08/2026. Tập B: 2014 → 11/2019. Không có nhánh tin (lịch tin chỉ có từ 2020).

| # | Bài học | Nhóm bị coi là xấu |
|---|---|---|
| F1 | Ngược sóng H1 thì bỏ | la bàn H1 của C7 đang ngược chiều lệnh |
| F2 | Hai nhánh quét và 3 trap thua hết thì bỏ | nhánh sweep-reclaim và key-trap |
| F3 | Đừng bắt dao rơi | 24 giờ trước giá chạy ngược chiều lệnh: một phần ba mạnh nhất, tính bằng ATR |
| F4 | Thua 2 lần cùng chiều trong 24 giờ thì thôi | từ 2 lệnh thua cùng chiều trong 24 giờ trước |
| F5 | Đừng LONG khi giá dưới mức 30 ngày trước | LONG và giá thấp hơn 30 ngày trước |

## Cách chấm

- Phép chính cho H và F: hiệu R trung bình (nhóm xấu trừ phần còn lại) trên A+B. p một phía theo chiều đã ghi, xáo nhãn trong từng mã × năm, 20.000 lần. Hiệu chỉnh Holm riêng cho C7 (19 phép) và FX Dream (5 phép).
- Phép chính cho M: đổi R/năm so với C7 nguyên bản trên A+B, bootstrap cặp theo khối 28 ngày, p một phía.
- **"Đúng là bài học"** khi đủ cả bốn: p sau Holm < 5%; cùng chiều ở cả A và B; cùng chiều ở C (chỉ C7); và nhóm bị bỏ có R trung bình ≤ 0 (nếu nhóm đó vẫn lời thì bỏ nó là mất tiền).
- **"Bài học ngược"** khi nhóm đó tốt hơn hẳn: p theo chiều ngược sau Holm < 5%.
- Còn lại là "không học được gì từ dấu hiệu này". In kèm sai số để biết phép đủ sức thấy cỡ nào.
- Bài học nào đậu mới cài thử vào bộ chạy lại (bỏ lệnh thì bot vào ở lần phá sau) và so với bỏ ngẫu nhiên cùng số lệnh.

## Chỉ mô tả, không kết luận bằng p

Các kiểu chết của lệnh thua; lệnh ngay sau một lệnh thua thắng bao nhiêu; chuỗi thua dài nhất và bao lâu gặp một lần; sau khi dính SL giá có quay lại đúng hướng không.

## Bổ sung 1 (viết sau khi có số H, M, F ở trên, TRƯỚC khi chạy phần này)

Đã thấy: H13 p 0,0001 (Holm 0,003), cùng chiều ở A, B, C, nhưng nhóm xấu vẫn +0,12R trên A+B nên **chưa đậu** điều kiện bốn. M1 và M4 làm bot kém đi rõ. FX Dream: F2, F3, F4, F5 đậu trên BTC ở cả hai giai đoạn; F1 không.

**FX Dream, thử lại trên mã chưa dùng.** Giữ nguyên định nghĩa và ngưỡng (F3 dùng đúng con số ngưỡng của BTC tập A).

- E: ETH, 10/2020 → 24/08/2026 và 06/2016 → 11/2019. K: BNB, SOL, XRP, DOGE, ADA, LINK, LTC, AVAX cùng thời với tập A, và vàng PAXG (bỏ nến lúc thị trường vàng đóng cửa như bot).
- Bài học được coi là **lặp lại** khi trên E và trên K đều cùng chiều với p một phía < 5% sau Holm cho 4 phép.
- Gộp: bỏ mọi lệnh thuộc nhóm đã lặp lại. Phần còn lại phải có R **sau phí** > 0 trên BTC, ETH và K thì mới nói FX Dream đáng dùng tiền. Không thì các bài học chỉ giúp lỗ ít đi.

**H13, biến động đang quá lớn.** Đo bằng ATR H1/giá chia cho mức giữa 90 ngày trước.

- V1: chia năm phần, R giảm dần ở cả A, B, C không.
- V2: cài vào bộ chạy lại, bỏ hẳn tín hiệu khi vượt ngưỡng (bỏ thì bot chờ lần phá sau). V3: không bỏ mà vào nửa tiền. So Sharpe và R/năm với C7 nguyên bản.
- Nhóm đối chứng: dịch vòng chuỗi "biến động lớn" đi một khoảng ngẫu nhiên từ 90 ngày trở lên, 500 lần, để giữ nguyên độ dài các đợt biến động.
- V4: mức giữa 30 và 180 ngày; ngưỡng 1,2 / 1,35 / 1,5; lệch pha nến H1 15/30/45 phút. V5: từng năm và 730 ngày cuối.
- **Đáng đề nghị sửa bot** khi Sharpe tăng ≥ 0,05 ở cả A và B, p so với đối chứng < 5% trên A+B, C cùng chiều, và R/năm không giảm quá 5%.

## Sửa lỗi (23/12, sau khi chạy lần đầu)

F4 lần đầu bị tính sai: lệnh chết ngay trong nến vào (3,4% số lệnh, đều thua) tự đếm chính nó là "một lệnh thua trước đó". Số sai: hiệu −0,34R, p 0,0002. Số đúng: hiệu −0,22R, p 0,020. Lỗi này không có ở H6, H7, H15 vì các số đó lấy lúc có tín hiệu, và đếm lại bằng Python trùng 1.260/1.260 lệnh.

Kết quả "nới/siết SL" ở phần quản lý lệnh đo bằng R/năm là không công bằng vì đổi luôn đơn vị R. So bằng Sharpe thì nới SL ngang hoặc nhỉnh hơn, siết SL kém hơn. Không rút bài học từ đó.

## Bổ sung 2: so cả hình nến (viết TRƯỚC khi chạy)

Câu hỏi: hình nến trước lúc vào có cho biết lệnh nào sẽ thua không, khi để máy so toàn bộ hình thay vì từng đặc điểm.

- Hình của một lệnh gồm ba khối, tính bằng ATR H1 và lật theo chiều lệnh: đường giá M15 24 giờ qua (32 điểm), đường giá 10 ngày qua (40 điểm), 8 nến M15 cuối (mở, cao, thấp, đóng). Mỗi khối nặng bằng nhau.
- Với mỗi lệnh, lấy 100 lệnh giống nhất của cùng loại bot ở mọi mã, **bỏ mọi lệnh trong vòng 30 ngày** quanh nó vì các coin chạy cùng nhau. Dự đoán = R trung bình của 100 lệnh đó, chặn trên ở 5R và dưới ở −1,5R.
- Nhóm xấu = một phần ba có dự đoán thấp nhất. Chấm như H1–H15: hiệu R trên A+B, xáo nhãn trong mã × năm, cùng chiều trên C, và nhóm xấu phải có R ≤ 0. FX Dream: chấm trên BTC, rồi ETH và K.
- Cặp ảnh trong báo cáo do máy chọn: lệnh thua gần đây đi với lệnh lời từ 2R trở lên có hình giống nhất, không chọn bằng mắt.

## Kết quả (23/12/2026)

Bộ chạy lại có thêm số đếm sóng/chuỗi thua trùng bộ cũ 788/788 lệnh. A 743 lệnh, B 517, C 21.835. Lệnh gần đây chạy liền mạch từ 2020, trùng bảng "Lệnh của bot": BTC 24/24, vàng 21/21. (Bật bot giữa chừng từ 25/08 thì sinh 4 + 5 lệnh ảo, vì lúc đó bot thật đang ôm lệnh +36R.)

**C7, 15 bài học lúc vào: không bài nào đậu.** Cả 15 nhóm "xấu" đều có R trung bình dương trên A+B (0,12 tới 1,59R; mọi lệnh 0,83R).

| Bài | Hiệu A+B ± sai số | p | Hiệu C ± sai số |
|---|---|---|---|
| H13 biến động lớn | −1,01 ± 0,33 | 0,0001 (Holm 0,003) | −0,26 ± 0,07 |
| H11 SHORT | −0,64 ± 0,30 | 0,012 (Holm 0,22) | −0,06 ± 0,06 |
| H10 ngược 30 ngày | −0,59 ± 0,34 | 0,040 | +0,01 |
| H9 volume thấp | −0,57 ± 0,34 | 0,046 | −0,05 |
| Còn lại | | ≥ 0,10 | trong khoảng −0,12 tới +0,15 |

H4 (giằng co) còn ngược chiều: +0,91R, Holm 0,096.

**H13 cài vào bộ chạy:** bỏ hẳn thì Sharpe A 1,09→1,15, B 1,57→1,58, C 0,97→1,16; R/năm gần như giữ nguyên; p so với dịch vòng 0,010. B chỉ tăng 0,01 nên **không đạt** ngưỡng 0,05. Mức giữa 30 hoặc 180 ngày thì hết tác dụng hoặc kém đi. Vào nửa tiền: không được gì. Không sửa bot.

**C7, quản lý lệnh (R/năm mỗi mã, gốc khoảng 43):** M1 cắt 4 giờ −3,9 ± 1,3 (ngược chiều, Holm 0,014); M2 cắt 12 giờ −0,2; M3 +1,5R về hòa −2,5 ± 1,2 (Holm 0,18); M4 khoá +1R −7,4 ± 2,4 (ngược chiều, Holm 0,009). C cùng chiều cả bốn.
- M4 hại vì cắt cụt sóng to: 39/106 sóng bị ảnh hưởng, 35 kém đi, thường giữ được 62%.
- M1 **không** làm mất sóng to (11 kém, 11 khá hơn). Nó hại vì phải vào lại: 1.261 → 1.752 lệnh. Lệnh bị cắt, nếu để yên, trung bình +0,37R.

**So cả hình nến (Bổ sung 2):** nhóm "hình xấu" A+B +1,17R so với +0,66R, C +0,10 so với +0,16 (p 0,19). FX Dream: BTC p 0,32, ETH 0,23, K 0,45. Đối chứng: cài sẵn −0,45R cho 1/3 số lệnh thì C bắt được (p 0,004), riêng A+B thì không, kể cả −0,9R.

**FX Dream, 5 bài học (số đã sửa lỗi F4):** trên BTC, F2, F3, F4, F5 đậu (Holm 0,01–0,04), F1 không. Trên ETH và K (8 coin + vàng) không bài nào lặp lại: p nhỏ nhất 0,079, F4 trên ETH và F5 trên K đổi chiều. Bỏ hết bốn nhóm thì phần còn lại: K −0,006 ± 0,03R trước phí, và **âm sau phí ở cả 11 thị trường**. Bốn tháng gần nhất trên BTC: 65 lệnh, +2,3R trước phí, −16,9R sau phí (không tính nhánh tin tức).

**Mô tả (C7):**
- Kiểu chết trên 10 lệnh thua, tập A: 3,5 chưa lên nổi 0,5R; 2,0 lên 0,5–1R; 2,5 lên ≥1R rồi quay về; 2,0 hết sóng, thua nhỏ.
- Lệnh ngay sau lệnh thua: thắng 2,7/10 so với 3,0/10 (A); 3,4 so với 3,5 (B). Lệnh ≥5R đến ngay sau một lệnh thua: 7,4–7,5/10.
- Chuỗi thua dài nhất BTC+ETH: 25 lệnh sau phí (−24,9R, tháng 7–8/2023), tiếp theo là +8,4R và +6,5R.
- Sau khi dính SL, giá quay lại lên +1R trước: 2,7–3,1/10, ngang bước ngẫu nhiên (3,3/10). "Bị quét SL rồi giá đi đúng hướng" là ảo giác.
- Đoạn 24 lệnh BTC liền nhau có tổng ≤ +0,9R: 2,6/10 (A).
- Ngoài luật đã khoá: sau ≥2 lệnh thua cùng chiều trong 24 giờ, A+B 37 lệnh −0,23R (p 0,087), C −0,15 ± 0,15 (p 0,16). Chưa đủ.

**Kết luận:** không sửa bot Trend theo lệnh thua. FX Dream không có kiểu lệnh xấu nào bỏ đi mà thành lời.
