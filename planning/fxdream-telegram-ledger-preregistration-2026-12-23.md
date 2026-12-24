# Chấm chính lệnh của kênh FX Dream: nhật ký Telegram 04/2023–12/2026

Viết ngày 23/12/2026, TRƯỚC khi gán nhãn và TRƯỚC khi so bất kỳ bài đăng nào với giá.

**Vì sao làm.** Người dùng nói: "tôi không phải là youtube fx dream nên không thể vào chính xác, bạn có thể tham khảo thêm ở kênh đó". Các vòng trước chỉ chấm hướng tác giả NÓI trên 123 livestream (12/2025–12/2026, 162 lần, p 0,06–0,11: chưa phân biệt được với may rủi). Mô tả video có link kênh Telegram công khai của tác giả. Xem không cần đăng nhập được 3.726 tin và 2.743 ảnh, giờ đăng chính xác tới giây, từ 05/04/2023 tới 16/12/2026. Đây là nhật ký lệnh thật dài gấp nhiều lần bộ livestream, và 32 tháng đầu chưa vòng nào đụng tới.

**Đã thấy trước khi viết** (nói ra để không giả vờ mù): chữ của tháng 07/2024 và của 22/09–16/12/2026, vài chục tin lẻ ở các năm khác, khoảng 25 ảnh. Biết tác giả khoe lệnh short BTC 156R (10–12/2026), long vàng từ 4.031 (07/2026), short từ 123 nghìn. Chưa so tin nào với giá.

**Tính vẹn của nguồn.** Số hiệu tin chạy tới 4.369; trừ 241 ảnh phụ trong album còn thiếu 402 số (tin hệ thống hoặc tin đã xoá), nhiều nhất 10/2025–01/2026. 437 tin có dấu "đã sửa". Tin đã xoá thì không cứu được, nên mọi kết quả đẹp phải trừ hao điều này.

## Nhãn

Người đọc (AI) chỉ thấy chữ và ảnh của từng tin, không thấy giá sau đó, mỗi người nhận các tin cách xa nhau. Mỗi tin một nhãn:

- **kind:** `entry` (đang có lệnh, lần đầu khoe: hộp vị thế, vé lệnh, "vừa short/long") · `hold` (cập nhật lệnh đang giữ) · `plan` (kịch bản sắp tới) · `exit` (đóng, chốt, dính SL) · `recap` (khoe hoặc giảng lại chuyện đã xong) · `info` (tin tức, kiến thức, quảng cáo, khác).
- **sym**, **dir** (`long`/`short`/`both`/`none`): hướng tác giả nghiêng về cho đoạn SẮP TỚI. "Trên key thì long, dưới key thì short" mà không nghiêng bên nào là `both`. Không chắc là `none`.
- **entry, sl, tp** nếu nhìn thấy số; **zone** nếu là kịch bản chờ giá về một vùng; **res** cho tin đóng lệnh (SL, hòa hoặc SL dương, chốt một phần, TP, kèm số R nếu nói).

Bỏ trước khi đọc: tin trùng chữ với tin cũ hơn, tin quảng cáo lớp học, tin chỉ có chữ mà không có từ nào về lệnh. Khoảng một phần mười số tin được hai người đọc để đo độ trùng. Số giá của các lệnh dùng cho P2 được đọc lại lần hai ở cỡ ảnh gốc và đối chiếu với giá thật tại phút đăng.

## Giá

BTCUSDT perp nến 1 phút (2023 → 12/2026). Vàng: XAUUSDT perp nến 1 phút từ 11/12/2025, trước đó PAXGUSDT nến 15 phút. Mức giá vàng trên chart của tác giả là XAUUSD giao ngay nên nhân với (giá Binance / giá trên chart) tại phút đăng. Funding thật.

## P1, phép chính: hướng của kênh có mang tin không

- Lấy tin `entry`, `hold`, `plan` của BTC và vàng có `dir` là long hoặc short. Cùng mã, cùng hướng trong 12 giờ thì chỉ giữ tin đầu.
- Điểm = dấu × lãi log 72 giờ, chia ATR ngày (14 nến ngày đã đóng). Bắt đầu ở nến mở ít nhất 5 phút sau giờ đăng. Đây đúng là thước của vòng livestream nên là phép lặp lại.
- **Mẫu chính: tin trước 09/12/2025**, tức phần chưa vòng nào chấm. Phần sau báo riêng.
- Đối chứng: xáo dấu trong từng mã, và xoay vòng chuỗi dấu trong từng mã (giữ thói quen nói một hướng nhiều ngày liền). 10.000 lần mỗi kiểu.
- **Đạt** khi p hai phía < 5% ở CẢ hai kiểu và khoảng tin cậy khối 7 ngày không chứa 0.
- Phụ, chỉ mô tả: 24 giờ, 7 ngày, 30 ngày; riêng BTC, riêng vàng; từng năm; từng `kind`; bỏ tin đã sửa; kịch bản chờ vùng thì đo từ lúc giá chạm vùng.

## P2: chép lệnh theo bài đăng có lời không

- Tin `entry` hoặc `hold` của BTC và vàng có SL nhìn thấy, mỗi lệnh chỉ tính lần đăng đầu.
- Người chép vào giá thị trường 10 phút sau khi đăng, SL và TP y như bài. Không có TP thì giữ tối đa 30 ngày. Có TP cũng tối đa 30 ngày. Cùng một nến chạm cả SL lẫn TP thì tính SL. Bỏ lệnh nếu lúc đó SL đã bị chạm, hoặc cách giá dưới 0,15%.
- R sau phí 0,07% mỗi chiều và funding thật, tính theo khoảng SL của NGƯỜI CHÉP.
- Đối chứng: cùng mã, cùng hướng, cùng SL% và TP%, vào ở phút ngẫu nhiên trong ±15 ngày (trừ ±12 giờ).
- **Đạt** khi R trung bình sau phí dương với P(≤ 0) < 5% (bootstrap khối tuần) VÀ hơn đối chứng với p < 5%.

## P3: lấy kênh làm "mắt" cho bot FX Dream

- 1.000 tín hiệu BTC của bot (10/2020–12/2026), lấy phần từ 05/04/2023. Hướng gần nhất của kênh về BTC trong 72 giờ trước tín hiệu: cùng chiều, ngược chiều, hoặc không có.
- **Đạt** khi R trước phí của nhóm cùng chiều hơn nhóm ngược chiều với p một phía < 5% (khối tuần). Dùng được tiền thật chỉ khi nhóm cùng chiều còn dương sau phí.
- Mô tả thêm: cùng phép đó trên lệnh C7 BTC, hạn 7 ngày.

## P4: đi theo hướng của kênh như một hệ

- BTC: giữ theo hướng mới nhất của kênh, hết hạn sau 7 ngày nếu không nhắc lại, cỡ lệnh nghịch với biến động 30 ngày, phí 0,07% trên phần thay đổi, funding thật.
- **Đạt** khi Sharpe hơn các chuỗi xoay vòng với p một phía < 5%, VÀ ghép cùng dao động với C7 BTC+ETH làm Sharpe tăng với xác suất ≥ 80%.

P2, P3, P4 chỉnh Holm cho ba phép. P1 đứng riêng ở 5%.

## Mô tả, không dùng để kết luận

Tác giả tự báo bao nhiêu lần SL, hòa, chốt, TP; SL rộng bao nhiêu; TP gấp mấy lần; thuận hay ngược la bàn C7; mỗi tháng mấy lệnh; tỉ lệ lệnh đi được 3R, 5R, 10R trước khi chạm SL so với đối chứng; lệnh to nhất có bài đăng trước khi giá chạy không.

## Quyết định

- P1 đạt: hướng của kênh có tin thật. Vòng sau (luật viết thêm trước khi tính) thử đưa hướng đó vào bot và thử dạy máy bắt chước quyết định của tác giả từ chính các bài này.
- P2 đạt: đề nghị chế độ chép lệnh trên giấy, có người duyệt.
- P3 đạt: đề nghị bot chỉ hỏi những tín hiệu cùng chiều kênh.
- Không phép nào đạt: nói thẳng là chép kênh cũng không ra lời, và cái đáng học chỉ là cách giữ lệnh. Không đổi bot.

---

# KẾT QUẢ

Ghi tối 23/12/2026, sau khi chấm. Phần phía trên không sửa.

**Cả bốn phép đều không đạt.** Hướng của kênh không hơn may rủi, chép lệnh theo bài đăng không ra lời, dùng kênh để lọc bot không giúp, đi theo hướng kênh thì lỗ. Theo đúng phần "Quyết định": không đổi bot.

## Chất lượng dữ liệu

- 2.287 bài được đọc sau khi bỏ bài trùng, quảng cáo và tin không nói về lệnh. 223 bài có hai người đọc: 213 bài cùng hướng. Trong 63 bài dùng cho P1 thì 61 bài cùng hướng, không bài nào ngược hẳn.
- 306 lệnh BTC và vàng được đọc lại số ở cỡ lớn. Giá đang chạy trên mọi ảnh BTC đọc được đều khớp giá Binance tại phút chụp. Bài thường đăng 5 phút sau khi chụp.
- Còn 148 lệnh khác nhau có SL đọc được (BTC 81 short, 27 long; vàng 20 short, 20 long), 79 bài là đăng lại lệnh cũ.
- Quét lại 108 lệnh BTC bằng một đoạn mã viết riêng: không lệnh nào khác kết quả máy chấm.

## Bốn phép

| Phép | Kết quả | Đạt? |
|---|---|---|
| P1 hướng, trước 09/12/2025 | 414 lần, −0,04 ATR sau 72 giờ, đúng 45%; p xáo 0,50, p xoay 0,51 | không |
| P2 chép lệnh sau 10 phút | 145 lệnh, trước phí −0,09R, sau phí −0,24R mỗi lệnh; P(≤ 0) 0,92; đối chứng −0,21R, p 0,56 | không |
| P3 lọc bot FX Dream | cùng chiều 161 lệnh −0,25R sau phí, ngược chiều 176 lệnh −0,37R; chênh lệch p 0,20 | không |
| P4 đi theo hướng kênh trên BTC | Sharpe −0,99, kém 96% chuỗi xoay | không |

Kết quả P1 cũng là phép lặp lại của vòng livestream (162 lần, +0,21 ATR, p 0,06 đến 0,11). Mẫu mới lớn hơn 2,5 lần mà không thấy lại, nên con số livestream nhiều khả năng là may rủi.

P2 theo các cách khác, chỉ mô tả, sau phí mỗi lệnh: vào sau 1 phút −0,16R; 1 giờ −0,22R; 4 giờ −0,14R; 24 giờ −0,27R; bỏ TP giữ 30 ngày −0,36R. Đặt lệnh chờ đúng giá vào của tác giả trong 24, 72, 168 giờ: −0,57R, −0,19R, −0,28R. BTC −0,11R, vàng −0,60R. Nhóm tốt nhất là BTC long: 27 lệnh +0,35R, nhưng bỏ 3 lệnh to nhất thì còn −0,30R.

## Vì sao kênh trông như thắng nhiều

Tính trên 143 lệnh đọc được cả giá vào lẫn SL gốc:

- **95% số lệnh được đăng khi đã có lời, 5% khi giá còn quanh điểm vào, không lệnh nào khi đang lỗ.**
- Lúc đăng, lệnh trung bình đã lời sẵn 3,1R (giữa 1,9R). Từ lúc đăng tới lúc chạm SL hoặc TP, trung bình là −0,2R.
- 107 lệnh BTC tính từ lúc đăng tới 30 ngày sau: 71 lệnh giá quay về SL gốc, 34 lệnh tới TP, 2 lệnh chưa chạm bên nào.
- Đường giá trung bình theo chiều lệnh: chạy khoảng 0,5% trước khi đăng, gần hết trong 2 giờ cuối, rồi đi ngang trong 3 ngày sau.
- Kênh tự báo 13 lần dính SL, 29 lần hòa, 20 lần chốt một phần, 29 lần TP trong gần 4 năm. Với SL giữa 0,41%, một người vào lệnh ngẫu nhiên cũng chỉ đi tới +1,9R trước khi chạm SL khoảng 1 trong 3 lần, nên số lệnh thua ngay mà không được đăng có thể nhiều. Bài đăng không cho biết con số này.

Đây là suy luận từ thời điểm đăng, không phải bằng chứng tác giả thua lỗ hay cố ý giấu.

## Lệnh của kênh khác bot ở đâu

| | Kênh, BTC | Bot FX Dream, BTC |
|---|---|---|
| SL (giữa) | 0,51% | 0,60% |
| TP so với SL (giữa) | 9,4 lần | 3,7 lần |
| Số lệnh mỗi tháng | 3 lệnh có SL được đăng (cả vàng) | 15 |
| Thuận / ngược / trung tính so với la bàn C7 | 15 / 22 / 71 | 45 / 173 / 446 |

Trên BTC, kênh nêu hướng short nhiều gấp khoảng 3,6 lần long, trong lúc BTC tăng từ 28 nghìn lên 126 nghìn rồi về 47 nghìn.

## Giới hạn

- 402 số hiệu tin bị thiếu (có thể đã xoá) và 437 tin đã sửa. Nếu bài bị xoá là lệnh thua thì sự thật còn xấu hơn kết quả này.
- Chất lượng số SL của 148 lệnh: 81 lệnh cả hai người đọc cùng thấy nhãn số và khớp nhau; 38 lệnh ảnh không in nhãn, cả hai ước theo trục giá và ra gần như cùng số; 29 lệnh chỉ người đọc thứ hai thấy rõ (3 lệnh trong đó hai người đọc lệch nhau, lấy số lần hai). Chia ba nhóm sau khi đã biết kết quả thì được +0,06R, −0,66R và khoảng −0,5R sau phí. Nhóm 81 lệnh rõ nhất cũng không đạt: P(≤ 0) 0,44, và bỏ 3 lệnh to nhất thì còn −0,29R. Chênh lệch giữa các nhóm nhiều khả năng là may rủi, vì nhãn in hay không in không liên quan tới lệnh.
- Vàng trước 12/2025 dùng PAXG 15 phút thay cho giá giao ngay.
- Chỉ nói về bài đăng công khai. Tác giả viết rằng giá vào chính xác và cách quản lý lệnh dành cho học viên, nên tài khoản riêng lời hay lỗ thì không kiểm chứng được.
