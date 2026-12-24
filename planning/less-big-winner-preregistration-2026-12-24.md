# Bớt phụ thuộc kèo lãi to: luật chấm chốt trước (24/12/2026)

Viết TRƯỚC khi tính kết quả. Mới tải giá ngày (Yahoo), danh sách mã và funding Binance. Đã biết sẵn: C7, và tài liệu chung về các hiệu ứng N1, N4 (có trong sách/báo trước 2009), nên đây không phải dữ liệu hoàn toàn mới với tôi.

**Câu hỏi:** thêm gì vào bot Trend C7 (BTC+ETH) để tổng lời bớt dựa vào vài kèo to, ở CÙNG mức dao động vốn?
Đã đóng, không thử lại: TP ngắn, chốt nửa, dấu hiệu quay đầu, thêm coin, bỏ phiếu tốc độ, RSI2 trên coin, funding cash-and-carry, vàng trend riêng.

## Bốn nguồn (mỗi nguồn một luật, không quét tham số)
Phí 0,07% mỗi chiều. Tín hiệu lúc đóng nến ngày, khớp giá MỞ cửa hôm sau. Giá đã chỉnh cổ tức, trừ lãi suất T-bill (perp trả lãi vay). R = 3×ATR(20 ngày) cho N1, N4; 2×ATR cho N2.
- **N1 mua nhịp giảm chỉ số Mỹ (SPY, QQQ):** đóng > SMA200 và RSI(2) < 10 thì mua; đóng > SMA5 thì thoát. Chấm 2009–2026 (sau khi luật được in sách, 11/2008). Đối chứng: ngày vào ngẫu nhiên trong các ngày trên SMA200, cùng số lệnh, cùng độ dài giữ.
- **N2 trend nhiều thị trường ngoài coin:** SPY QQQ IWM EWJ EWY EWT EWZ, vàng GLD, bạc SLV, bạch kim PPLT, palladium PALL, đồng CPER, dầu USO/BNO, gas UNG, FXE FXB FXY (đều có perp trên Binance; quỹ ETF đã gồm chi phí cuộn hợp đồng). Đóng vượt đỉnh/đáy N ngày thì long/short, thoát khi đóng qua đáy/đỉnh N/2 ngày; N = 20, 50, 100, mỗi tốc độ 1/3. Mỗi nhóm (chỉ số, kim loại, năng lượng, tiền tệ) rủi ro bằng nhau. Chấm 2007–2026. Đối chứng: dịch vòng tín hiệu.
- **N3 giữ rủi ro đều trong lúc gồng C7:** mỗi ngày 00:00 UTC, phần giữ = min(1, ATR lúc vào / ATR lúc này), đổi khi lệch >20%. Đối chứng: C7 đánh nhỏ lại cùng tỉ lệ. Chấm 2014–2026.
- **N4 giao tháng (SPY, QQQ):** giữ long từ phiên cuối tháng đến hết phiên thứ 3 tháng sau. Chấm 2009–2026. Đối chứng: cửa sổ cùng độ dài ở ngày khác trong tháng.

**Đạt khi:** Sharpe dương sau phí, p một phía so với đối chứng < 5% sau Holm (4 phép), VÀ dương ở cả hai nửa. N3 đạt khi lời/sụt hơn C7 ở cả hai nửa và p bootstrap < 5% (Holm).

## Ghép (kết quả chính)
Mỗi nguồn đạt được ghép với C7: dao động ngày của phần mới bằng nửa C7 (kiểm thêm: bằng 1/4 và bằng C7), rồi co tổng về đúng dao động của C7. Đo vốn từng ngày kể cả lời lỗ đang treo, đoạn chung.
Thước phụ thuộc kèo to: (a) lời còn lại khi bỏ 6 tháng tốt nhất; (b) tỉ lệ cửa sổ 12 tháng lỗ; (c) thời gian dài nhất chưa về đỉnh cũ; (d) tháng dương. Đề xuất chỉ khi (a) và (b) đều tốt hơn, ở cả hai nửa, và Sharpe ghép > C7 với xác suất bootstrap ≥ 90%.
Nếu không nguồn nào đạt: báo đúng như vậy; con số ghép chỉ là tham khảo.

---
## Kết quả vòng 1 và bổ sung (viết sau khi có N1–N4, TRƯỚC khi ghép và trước khi tính N5)
N1 ĐẠT (+0,088R/lệnh, p 0,0017, Holm 0,007; 2009–17 +0,13R, 2018–26 +0,045R; Sharpe 0,42). N2 rớt (Sharpe 0,20, p 0,050 → Holm 0,15). N3 rớt (p 0,13; lời/sụt 1,58 so với 1,81). N4 rớt (p 0,51).
- **N5 giữ chỉ số (SPY, QQQ) khi đóng > SMA200:** cỡ = 1/ATR20, đổi cỡ đầu tháng, ngoài thì đứng yên; khớp mở cửa hôm sau, phí và lãi vay như trên. Thêm vì khi xem N1 thấy "mua giữ SPY" Sharpe 0,76: đây là ý NẢY RA SAU, nên chấm thêm trên ^GSPC, ^NDX từ 1970/1985 (giá không cổ tức, thận trọng). Đạt khi t > 2,33 trên toàn lịch sử và Sharpe dương ở cả ba đoạn (tới 1999, 2000–2012, 2013–2026).
- N1 kiểm thêm có SL cứng 3 ATR, vì bot thật phải có SL.
- Ghép đúng như đã khoá, cho N1; và cho N5, N1+N5 nếu N5 đạt. Các thước tính thêm trên chuỗi "đường thẳng" (phân phối chuẩn cùng Sharpe) để biết phần gồ ghề nào do kèo to, phần nào do Sharpe.

---
## Kết quả ghép và kiểm thêm (24/12/2026)
- **N5 đạt luật riêng:** ^GSPC+^NDX từ 1970: Sharpe 0,43, t 3,21; tới 1999 0,48 / 2000–2012 **0,03** / 2013–2026 0,66.
- **Ghép (cùng dao động với C7, 2014–8/2026):** C7 một mình bỏ 6 tháng tốt nhất còn 59% lời, tháng dương 54%, 12 tháng tệ nhất −31R. +N5 cỡ 0,5: 64%, 64%, −10R, P Sharpe hơn 0,87 → **KHÔNG đạt mức 0,90 đã khoá**, và (b) ở nửa đầu chỉ ngang (0%). +N1 cỡ 0,5: P 0,57, sụt 46 → 63R → rớt. Cỡ phụ 0,25: N5 P 0,96 (không phải phép chính).
- **Thận trọng** (C7 còn nửa lợi thế, chỉ số Sharpe 0,43): cửa sổ 12 tháng lỗ 31% → 26% (cỡ 0,25) / 22% (0,5).
- **Nước khác thay Mỹ:** EWT, EWY có lợi; IWM, EWJ, EFA, EEM, EWZ thì không. Lợi ích dựa vào chỉ số Mỹ tiếp tục mạnh.
- **Tiền ở C7 $2,5/R mỗi mã, cỡ 0,25:** SPY ~$134 + QQQ ~$99 vị thế; +$18–24/năm (C7 ~$208/năm trong quá khứ), lùi sâu nhất ~$61, từng 7 năm không về đỉnh. Perp Binance bám ETF: tương quan ngày 0,998+, funding 9 tháng gần 0. Hôm nay SPY −0,5%, QQQ −2,4% so SMA200 → đứng ngoài.
- **N1 với SL cứng 3 ATR** còn +0,053R/lệnh, t 1,84.
- **Kèo to:** 5% lệnh đã đóng (≈5/năm) mang 122% lời. "Đường thẳng" không có kèo to, cùng lời cùng dao động, cũng chỉ 67% tháng dương; muốn 80% cần Sharpe ~3.
- **Lỡ duyệt (hỏi lại ở lần phá sau):** kịp 100/50/15% → 78/72/61R/năm. Lỡ hết đêm, ngày kịp hết: 78R. Nhưng bỏ hẳn 25% lệnh không vào lại: 58R (46–70).
- **Đêm vào nửa volume:** Sharpe 1,28 → 1,26, không đáng đổi.

---
## Vòng 2: cố đánh đổ N5 (viết 24/12/2026, TRƯỚC khi tải dữ liệu mới)
User yêu cầu chứng minh. Luật N5 giữ nguyên: đóng > SMA200, cỡ theo biến động 20 ngày, đổi cỡ đầu tháng. Dữ liệu Ken French chỉ có lợi suất ngày nên dùng độ lệch chuẩn 20 ngày thay ATR, vào trễ trọn một phiên, phí 0,07% mỗi lần đổi cỡ.
- **T1 dữ liệu chưa dùng:** thị trường Mỹ 7/1926–12/1969, lời trên lãi vay. Đạt: t > 1,65.
- **T2 có phải chỉ do trộn thêm nhiễu không:** thay N5 bằng chính nó đã bỏ phần lời (trừ trung bình) rồi xê dịch vòng ≥ 60 ngày, 2.000 lần, cỡ 0,25 và 0,5. So Sharpe ghép, tháng dương, 12 tháng tệ nhất. Đạt: Sharpe ghép p < 5% ở cả hai cỡ. Hai thước kia báo kèm: nếu nhiễu cũng cho như vậy thì phần đó KHÔNG phải công của chỉ số.
- **T3 vùng khác từ 1990:** châu Âu, Nhật, châu Á–TBD trừ Nhật, các nước phát triển trừ Mỹ. Đạt: ≥ 3/4 vùng Sharpe dương.
- **T4 lúc xấu có rơi cùng nhau không:** tương quan với C7 trong 10% tháng C7 tệ nhất và 3 năm cuối; N5 lời hay lỗ trong các đợt C7 lùi sâu. Đạt: tương quan 3 năm cuối < 0,3 và N5 không lỗ trung bình ở 10% tháng tệ nhất.
- **T5 xác suất về sau:** rút khối tháng C7 (đủ và nửa lợi thế) và khối tháng N5 từ toàn bộ 1926–2026; xác suất bản ghép (0,25) hơn C7 sau 1, 3, 5, 10 năm. Chỉ báo cáo.
"Hiệu quả" chỉ được nói là "có bằng chứng tốt" khi T1–T4 đều đạt; không bao giờ nói "chắc chắn".

### Kết quả vòng 2 (24/12/2026): T1–T4 đều đạt
- **T1** Mỹ 1926–1969: Sharpe 0,87, t 5,97 (luôn giữ 0,60, t 4,16); từ 1970: 0,48, t 3,62. Dữ liệu trước 1970 có thể đẹp quá do cổ phiếu ít giao dịch. Thập kỷ yếu: 1970s 0,05; 2000s 0,15; 1930s 0,31.
- **T2** Sharpe ghép hơn nhiễu ở cả hai cỡ (p < 0,001). Nhưng nhiễu không lời cũng kéo tháng dương 54 → 59%, nên chỉ khoảng nửa phần tăng (tới 63%) là công của chỉ số. Xê dịch N5 mà giữ phần lời thì kết quả ngang ⇒ công nằm ở lời dài hạn của chứng khoán, KHÔNG ở canh giờ; SMA200 chỉ giúp sụt bớt sâu (3,3 so với 6,2 lần dao động năm). 12 tháng tệ −15R là may, xê dịch thì khoảng −23R.
- **T3** châu Âu 0,42; Nhật 0,09; châu Á–TBD 0,58; ngoài Mỹ 0,42: 4/4 dương, Nhật gần như không.
- **T4** tương quan tháng 0,07, tuần 3 năm cuối −0,09; 15 tháng C7 tệ nhất thì N5 lời 10; cả 5 đợt C7 lùi sâu nhất N5 đều lời.
- **T5** (cỡ 0,25): xem bảng dưới, gồm bản khắt khe chỉ dùng 1970–2026 và 2000–2012 (thêm sau khi thấy T1 đẹp).
    1970 2026 Sharpe 0.48, cần 12 năm mới đủ chắc
      C7 đủ 1 năm: chỉ số tự lời 67% | ghép hơn 61% | tháng dương 54→61% | thêm TB +10$/năm
      C7 đủ 3 năm: chỉ số tự lời 78% | ghép hơn 69% | tháng dương 54→61% | thêm TB +10$/năm
      C7 đủ 5 năm: chỉ số tự lời 85% | ghép hơn 74% | tháng dương 54→61% | thêm TB +10$/năm
      C7 đủ 10 năm: chỉ số tự lời 92% | ghép hơn 82% | tháng dương 54→61% | thêm TB +10$/năm
      C7 nửa 1 năm: chỉ số tự lời 69% | ghép hơn 65% | tháng dương 42→48% | thêm TB +13$/năm
      C7 nửa 3 năm: chỉ số tự lời 79% | ghép hơn 74% | tháng dương 42→48% | thêm TB +13$/năm
      C7 nửa 5 năm: chỉ số tự lời 85% | ghép hơn 79% | tháng dương 42→48% | thêm TB +13$/năm
      C7 nửa 10 năm: chỉ số tự lời 92% | ghép hơn 88% | tháng dương 42→48% | thêm TB +13$/năm
    2000 2012 Sharpe 0.21, cần 63 năm mới đủ chắc
      C7 đủ 1 năm: chỉ số tự lời 60% | ghép hơn 52% | tháng dương 54→59% | thêm TB +2$/năm
      C7 đủ 3 năm: chỉ số tự lời 68% | ghép hơn 55% | tháng dương 54→59% | thêm TB +2$/năm
      C7 đủ 5 năm: chỉ số tự lời 73% | ghép hơn 57% | tháng dương 54→59% | thêm TB +2$/năm
      C7 đủ 10 năm: chỉ số tự lời 81% | ghép hơn 60% | tháng dương 54→59% | thêm TB +2$/năm
      C7 nửa 1 năm: chỉ số tự lời 60% | ghép hơn 57% | tháng dương 42→47% | thêm TB +5$/năm
      C7 nửa 3 năm: chỉ số tự lời 69% | ghép hơn 62% | tháng dương 42→47% | thêm TB +5$/năm
      C7 nửa 5 năm: chỉ số tự lời 73% | ghép hơn 65% | tháng dương 42→47% | thêm TB +5$/năm
      C7 nửa 10 năm: chỉ số tự lời 81% | ghép hơn 71% | tháng dương 42→47% | thêm TB +5$/năm
