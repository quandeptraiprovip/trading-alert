# Kênh FX Dream có lời đều, không dựa vào lệnh to hay không?

Viết tối 23/12/2026, TRƯỚC khi tính các số ở dưới.

**Câu hỏi của người dùng:** "tôi thấy kênh ytb (fx dream dựa vào phương pháp key volume) lời rất đều đặn chứ không phải chỉ dựa vào các lệnh lãi to như bot hiện tại. hãy kiểm tra".

**Đã biết trước khi viết** (nói ra để không giả vờ mù):
- Đã đọc lời tác giả về chuyện này trong phụ đề và bài đăng: nhiều lần nói kèo 2–4R chỉ để cầm hòa, lời thật đến từ vài kèo dài. Có loạt "tổng kết tuần" từ 14/02 tới 30/03/2025.
- Đã biết kết quả gộp của vòng nhật ký Telegram: 95% lệnh được đăng khi đang lời, vào sau 10 phút thì −0,24R/lệnh.
- CHƯA tính: lời theo tháng, phần lời đến từ lệnh to, và so với chuỗi ngẫu nhiên có cùng thói quen đăng bài.

## Thế nào là "lời đều, không dựa vào lệnh to"

Phải đạt cả hai:
- **Đ1:** ít nhất 60% số tháng có lệnh là tháng dương.
- **Đ2:** bỏ 10% lệnh lời nhiều nhất đi thì tổng vẫn dương.

## Các phép

**S1. Bảng thành tích đẹp nhất có thể của kênh.** Mọi lệnh BTC và vàng trên Telegram đọc được giá vào và SL, mỗi lệnh một lần. Cho kênh hưởng trọn: vào đúng giá ghi trên ảnh, không phí. Đi tiếp từ lúc chụp ảnh bằng nến 1 phút, tối đa 30 ngày, cùng nến chạm cả hai thì tính SL. Ba cách giữ:
- (a) SL gốc, TP như ảnh.
- (b) chốt nửa ở 2R, nửa còn lại kéo SL về hòa. Đây là cách tác giả dạy nhiều nhất và là cách êm nhất.
- (c) kéo SL về hòa ở 2R, không chốt nửa.

Đơn vị R là SL gốc. Tháng tính theo lúc đăng.

**S2. Chuỗi ngẫu nhiên có cùng thói quen đăng bài.** Với từng lệnh của S1: vào ở một phút ngẫu nhiên trong ±90 ngày, cùng mã, chiều, SL%, TP theo R. Nếu chạm SL trước khi lời tới mức lúc kênh đăng thì coi như lệnh thua không được đăng, bốc lại. Nếu tới thì "đăng" và đi tiếp đúng ba cách trên. Làm 1.000 chuỗi. Hỏi: bao nhiêu chuỗi ngẫu nhiên có số tháng dương và tổng R bằng hoặc hơn kênh; mỗi lệnh được đăng thì có mấy lệnh thua bị giấu.

**S3. Soi bot bằng đúng cái kính đó.** Lệnh Trend C7 trên BTC từ 04/2023: bảng đầy đủ, và bảng chỉ "đăng" những lệnh từng lời tới 1,9R (mức giữa lúc kênh đăng bài).

**S4. Kênh tự báo số R.** Các bài đóng lệnh có ghi số R: cộng lại, 5 lệnh to nhất chiếm bao nhiêu.

**S5. Clip YouTube.** Bốc ngẫu nhiên 100 clip trong Shorts và video thường (không tính livestream), hạt giống 2312, đọc phụ đề, đếm clip có lệnh cụ thể: thắng, thua, hòa, hoặc chỉ là kế hoạch.

**S6. Muốn bot lời đều thì giá phải trả là gì.** C7 trên BTC và ETH, 2014–08/2026, sau phí và funding: chốt ở 1R, 2R, 3R, 5R, 10R, chốt nửa ở 2R, và như hiện tại. Báo tỉ lệ thắng, tỉ lệ tháng dương, chuỗi thua dài nhất, R mỗi năm, Sharpe theo tháng, đợt sụt lớn nhất.

**S7. Đánh ngắn bằng key volume.** 1.000 tín hiệu BTC của bot FX Dream (10/2020–12/2026): chốt ở 1R, 2R, 3R, 5R, trước và sau phí, cùng các chỉ số của S6.

## Cách kết luận

- S1 rớt Đ2 ở cả ba cách giữ: ngay những lệnh kênh chọn đăng cũng sống nhờ vài lệnh to ⇒ cảm nhận "đều" không đúng.
- S1 đạt Đ1 và Đ2 nhưng S2 cũng đạt ngang (kênh không vượt 95% chuỗi ngẫu nhiên): vẻ đều đến từ việc chọn lệnh để đăng ⇒ chưa có bằng chứng lời đều.
- S1 đạt và vượt 95% chuỗi ngẫu nhiên ở cả số tháng dương lẫn tổng R: có bằng chứng ủng hộ, phải nghiên cứu tiếp cách họ làm.
- S6: chỉ đề nghị xem tiếp một cách chốt lời nếu nó tăng tỉ lệ tháng dương ít nhất 10 điểm phần trăm VÀ Sharpe không thấp hơn hiện tại ở cả hai nửa thời gian. Không tự đổi bot.
- S3, S4, S5, S7 là mô tả.

---

## KẾT QUẢ (23/12/2026, chạy sau khi khoá; SHA-256 phần trên: `c4d0c515dd79c00013368a32e15f85129fb28cc426442efb45c2895e68d8b6d6`)

**Kết luận theo luật đã khoá: S1 đạt Đ1 và Đ2, S2 cũng đạt ngang ⇒ vẻ đều đến từ việc chỉ đăng lệnh khi đã chạy; chưa có bằng chứng kênh lời đều.** Không kết luận kênh thua, không kết luận cố ý giấu: không thấy sao kê hay lịch sử tài khoản nào để kiểm.

**S1 (145 lệnh, 37 tháng, giá vào của tác giả, chưa phí).** Lúc đăng: 95% đang lời (giữa +1,94R), 5% quanh giá vào, 0% đang lỗ.

| Cách giữ | Lệnh thắng | Tháng dương | Tổng | 5 lệnh to nhất | Bỏ 15 lệnh to nhất |
|---|---|---|---|---|---|
| SL gốc, TP trên ảnh | 32% | 65% | +429R | 163R | +116R |
| Chốt nửa ở 2R, SL về hòa | 85% | 92% | +306R | 71R | +160R |
| SL về hòa ở 2R | 27% (hòa 58%) | 68% | +389R | 132R | +126R |

**S2 (1.000 chuỗi vào ngẫu nhiên, đăng cùng thói quen).** Tháng dương 65% / 89% / 62%, tổng 424R / 312R / 416R, ngang kênh ở cả ba cách; tỉ lệ chuỗi ngẫu nhiên cũng đạt Đ1+Đ2: 76% / 100% / 52%. Với lệnh vào ngẫu nhiên, mỗi lệnh đăng đi kèm khoảng 3,2 lệnh không đăng (đây là tính chất của lệnh ngẫu nhiên, không phải số đo về tác giả).
- Kiểm máy chấm: viết lại bằng Python thường, 435/435 lệnh khớp.
- Độ nhạy: lợi thế thật 1R mỗi lệnh sau khi đăng sẽ bị nhận ra 49% số lần ở cách 1, 96% ở cách 2; 0,5R thì 22% và 52%. Lợi thế nhỏ có thể lọt.

**S3 (C7 BTC, 04/2023–25/08/2026, sau phí).** Bảng đủ: 215 lệnh, thắng 27%, 23/41 tháng dương, +91R, chuỗi thua dài nhất 14. Chỉ giữ lệnh từng lời ≥1,9R: 76 lệnh, thắng 71%, +228R, 40/41 tháng có ít nhất một lệnh để khoe. Bảng đủ đi ngang 24 tháng (cuối 7/2024 +50R → cuối 7/2026 +62R) rồi riêng tháng 8/2026 +29R.

**S4.** 14 bài đóng lệnh có ghi R: 5 lệnh lời +20, +10, +10, +5, +5 (50R), 9 lệnh lỗ tổng −5,5R. Trong mọi bài có R dương (26 bài, lẫn lệnh đang mở và R lý thuyết), 5 số to nhất chiếm 78%. Bài 4121 (01/07/2026): "10R nhẹ nhàn cover tất những lệnh sai trước đó".

**S5 (100 clip, hạt giống 2312; 80 clip ngắn đọc hết, 20 clip dài đọc lướt theo từ khoá).** 15 clip không có lời nói. Không thấy clip nào lấy một lệnh thua của chính tác giả làm nội dung; 2 clip nhắc qua chuyện thua (UtC2Y1nEfec "coi như hòa… bữa hổm cũng thua cái chỗ này"; 6gMprN9-G_Y "nhây nhây thì bỏ"). Phần lớn là bài giảng trên chart cũ đã chạy đúng. Trong livestream thì tác giả nói thẳng chuyện thua.

**S6 (C7 BTC+ETH 2014–08/2026, sau phí và funding; mỗi mã 1R).** Bản có TP trùng engine cũ 1.261/1.261 lệnh khi tắt TP.

| Cách chốt | Thắng | Tháng dương | Thua liền | R/năm | Sharpe tháng (nửa đầu / nửa sau) | Sụt |
|---|---|---|---|---|---|---|
| Hiện tại, không TP | 29% | 55% | 25 | +77,9 | 1,20 (1,39 / 0,96) | 37R |
| Chốt hết 1R | 54% | 51% | 11 | +5,2 | 0,25 (0,64 / −0,09) | 66R |
| Chốt hết 2R | 39% | 51% | 18 | +24,1 | 0,93 (1,51 / 0,31) | 62R |
| Chốt hết 3R | 34% | 58% | 17 | +36,4 | 1,19 (1,64 / 0,67) | 35R |
| Chốt hết 5R | 30% | 59% | 26 | +46,4 | 1,40 (1,86 / 0,89) | 41R |
| Chốt hết 10R | 29% | 60% | 25 | +57,0 | 1,51 (1,92 / 1,08) | 39R |
| Chốt nửa 2R, SL về hòa | 38% | 59% | 15 | +42,0 | 1,25 (1,55 / 0,89) | 27R |
| Chốt nửa 2R, giữ SL gốc | 39% | 60% | 15 | +44,5 | 1,31 (1,57 / 0,98) | 25R |

Không cách nào tăng tháng dương ≥10 điểm ⇒ theo luật khoá, không đề nghị cách nào. Chốt 10R có Sharpe cao hơn ở cả hai nửa nhưng không đều hơn theo nghĩa user hỏi (tháng dương +5 điểm, chuỗi thua và đợt sụt không giảm) và mất 27% lời. Muốn giảm sụt về 25R thì hạ tiền mỗi lệnh còn 2/3 giữ được ~53R/năm, hơn chốt nửa 2R (44,5R).

**S7 (1.000 tín hiệu BTC của bot FX Dream).** Trước phí ≈ 0 ở mọi mức chốt (1R +0,03; 2R 0,00; 3R −0,01; 5R −0,04 R/lệnh); sau phí −0,22 đến −0,29R/lệnh, 27–31% số tháng dương. Phí giữa 0,21R mỗi lệnh.

**Lời tác giả (phụ đề tự động).** `_0TE2IUFvNw` 09/10/2026 t=4696 "Em không cần phải ngày nào cũng lời… em chỉ cần cầm hòa thôi"; `MgK5TMqnpcM` 19/06/2026 t=825 "lúc nào anh em cũng muốn cái tài khoản… tăng hoài lên là nó bị sai"; `EFJa93VaOtU` 13/05/2026 t=3553 "tất cả những cái kèo mà thắng lớn của em, nó đến từ vĩ mô hết… những cái kèo vàng như hồi tối là trade cầm hòa"; `hf2rIBhFfI4` 06/05/2026 t=4473, 4730 (tài khoản của một người theo dõi: đi ngang rất dài, lâu lâu một kèo bay vèo lên). Bảng kết quả tự công bố duy nhất tìm được: 7 tuần 02–03/2025 = 3 tuần lời, 3 tuần hòa, 1 tuần không trade.
