# FX Dream: phần tinh hoa bị bỏ lỡ

Ngày 22/12/2026. Đọc 599 video công khai của kênh @fxdreamtrading, tổng 158 giờ. Còn 105 video công khai khác đã dùng ở các đợt trước.

- Bấm vào ngày để mở đúng đoạn video.
- **Đã chấm** nghĩa là luật chấm viết trước, rồi mới đem lời tác giả đối chiếu với giá thật. Số liệu đầy đủ: `planning/fxdream-livestream-preregistration-2026-12-22.md`.
- Mục lục 716 luật kèm trích dẫn: `planning/fxdream-rules-index-2026-12-22.md`.
- Chỗ nào là suy luận của tôi thì ghi rõ "nhận định của tôi".

## Kết luận

1. **Phần bị bỏ lỡ là lời nói trên livestream.** 122 buổi công khai, 135 giờ. Các đợt trước lấy mô hình từ bài giảng và short. Phần tác giả ra quyết định ngay trước chart thì gần như chưa ai đọc.
2. **Tinh hoa là bốn câu hỏi quanh mỗi lệnh, không phải một mô hình mới:** giờ này có nên trade không, giá đang tới bằng kiểu gì, lệnh vừa vào có chạy không, con sóng này đã ăn xong chưa. *(Nhận định của tôi sau khi đọc.)*
3. **Key không có công thức kẻ.** Bị hỏi thẳng nên kẻ ở giá đóng hay giá mở, tác giả đáp: "đóng cửa mở cửa gì cũng được ha… không có một cái công thức nhất định đâu" [26/05/26 · 10:15](https://youtu.be/1UwYFGZR01o?t=615). Hai năm trước cũng vậy: "nó gần là được rồi" [10/02/24 · 03:30](https://youtu.be/C40nDidafRE?t=210).
4. **Đem giá ra chấm thì chỉ một câu đứng vững:** mức nào bị chạm nhiều lần thì dễ thủng. Câu đó đúng với mọi mức giá của BTC, không riêng key volume, và chỉ lệch khoảng 4 điểm phần trăm. Khung giờ đúng về độ mạnh, không đúng về hướng. Các câu còn lại ngang may rủi khi viết thành luật máy.
5. **Vì vậy phần này để trade tay kỷ luật hơn. Chưa có gì đáng đưa vào bot.**

## 1. Một ví dụ đủ cả: vàng ngày 06/10/2026

Short [07/10/26 · 00:00](https://youtu.be/VvdH7gIZqVg?t=0), vàng M15. Bot vàng đã có luật lấy từ chính video này (commit `4a290de`), nhưng lần đó chỉ lấy phần hình. Phần lời mới là chỗ đáng học.

- **Tác giả đang nghiêng về short.** Key là vùng quanh nến ra Nonfarm hôm 02/10, giá đã rơi mạnh từ đó.
- **09:30, giá quét đáy, râu dưới rất dài, volume gấp tám lần bình thường.** Gặp hình này ai cũng muốn long ngay. Tác giả vẫn lên kế hoạch short, nhưng có điều kiện: giá phải phá xuống trước, hồi lên tạo bull trap, lúc đó mới short. "Chưa break thì chưa có lệnh nào hết" [07/10/26 · 00:17](https://youtu.be/VvdH7gIZqVg?t=17).
- **13:00, giá về lại đúng giá đóng của cây 09:30 và có thêm một cây volume to.** "Hai lần tiền lớn… vào cùng một mức giá", phe mua đang giữ [07/10/26 · 00:48](https://youtu.be/VvdH7gIZqVg?t=48). Điều kiện short không xảy ra, nên bỏ kế hoạch đó và chuyển sang long.
- Trên hình, SL chưa tới 7 giá, TP cách khoảng 56 giá. Giá thật tới đó lúc 19:00 cùng ngày.
- Câu chốt: "Trader không phải người đi cãi nhau với thị trường. Lúc nào cũng có plan dự phòng. Và phải biết mình đang chờ cái gì" [07/10/26 · 01:00](https://youtu.be/VvdH7gIZqVg?t=60).

Giá và volume tôi đã đối chiếu với dữ liệu thật. Đoạn vào lệnh trong video dựng bằng chế độ xem lại, nên không biết tác giả có vào thật hay không.

## 2. Bốn câu hỏi quanh mỗi lệnh

### 2.1. Có nên ngồi vào bàn không

- **Chỉ trade lúc ngân hàng làm việc:** sáng 7–10h, chiều 13–16h, tối khoảng 19–24h (giờ Việt Nam). 10–13h giá "chỉ đi xoay thôi, rồi nó quét hai đầu" [01/01/26 · 29:11](https://youtu.be/rEiVVgETM8c?t=1751). Lỡ giờ thì bỏ luôn cả buổi [02/08/26 · 40:37](https://youtu.be/CvXh3wnmn8o?t=2437).
  - Đã chấm: trong các giờ này giá chạy xa hơn thật, vàng rõ hơn BTC, nhưng không đi thẳng hơn. Riêng 13–16h lặng gần như buổi trưa. BTC còn chạy tới khoảng 2h sáng.
- **Chủ yếu thứ ba, tư, năm.** Từ tối thứ sáu tới hết sáng thứ hai thì nghỉ [20/04/26 · 66:32](https://youtu.be/TC8Mk2RRAiw?t=3992).
- **Tuần Fed họp thì gần như bỏ cả tuần,** trừ khi kèo rất đẹp [20/09/26 · 21:05](https://youtu.be/Z97tgjlj3QY?t=1265); sang tuần sau thị trường mới "đi chuẩn bài bản" [19/06/26 · 32:19](https://youtu.be/MgK5TMqnpcM?t=1939).
  - Đã chấm: trước tin BTC có hẹp hơn một chút. Nhưng tuần sau không đi thẳng hơn tuần họp.
- **Biên hẹp thì đứng ngoài:** chưa ăn được 1R giá đã quay lại quét [02/02/26 · 05:23](https://youtu.be/mlj3rZr-W30?t=323).
- **Thua một hai lệnh thì "đi ngủ đi"** [16/12/25 · 41:39](https://youtu.be/3nz2Yy1vEE8?t=2499).

### 2.2. Giá đang tới mức đó bằng kiểu gì

Đây là phần được nói rất nhiều trên livestream mà bài giảng chỉ lướt qua.

- **Đâm thẳng một mạch vào mức thì dễ bật; đục đi đục lại thì sắp vỡ.** Như đóng đinh: phải giở búa lên rồi nện xuống, ấn từ từ thì không vào [29/07/26 · 43:27](https://youtu.be/7XALv9dX0nI?t=2607), [25/05/26 · 16:27](https://youtu.be/n1oJIJn1ddo?t=987).
  - Đã chấm: vế "đục nhiều thì vỡ" đúng (mục 5). Vế "đâm thẳng thì bật" đã thử hôm 31/10, ngang may rủi.
- **Quét xong phải rút về ngay.** Lình xình ngoài mức nhiều nến thì không phải quét mà là phá thật [22/05/26 · 09:49](https://youtu.be/IQybubE0kik?t=589). Đâm xuống dưới vùng đỡ rồi nằm lại đó tích lũy thì lần hồi lên là chỗ short [17/08/24 · 03:24](https://youtu.be/AItcPohJWn4?t=204).
- **Cùng một vùng, thứ tự đổi thì nghĩa đổi.** Râu dưới chưa lấp mà giá đã hồi lên order block thì short mạnh; xuống lấp râu xong mới hồi lên thì order block đó hết giá trị [14/10/25 · 01:21](https://youtu.be/2taRjN3Ytk4?t=81). Đây là thứ tác giả hay gọi là "bối cảnh".
- **Cụm tích lũy nào cũng phải có một cú trap thì giá mới đi xa** [26/07/25 · 02:02](https://youtu.be/PIR4Y__mST8?t=122). Lệnh "vào phát là chạy luôn" là nhờ "em cứ đợi cho nó tích lũy cho đã đi rồi mới coi" [28/10/26 · 64:05](https://youtu.be/LmSGEMAOP1U?t=3845).
  - Đã chấm: viết thành luật máy thì BTC còn hơi ngược lại.
- **Trong vùng đi ngang, giá tới biên nào trước thì đánh ngược ở biên đó** [25/05/26 · 38:17](https://youtu.be/n1oJIJn1ddo?t=2297). Đã chấm: không rõ.
- **Nhịp đầu thường để dụ, nhịp hai mới đi thật** [17/06/26 · 76:50](https://youtu.be/uk4PLAA3i1s?t=4610). Đã chấm: ngang may rủi.
- **Hồi về key mà volume cạn dần thì chưa vào**, giá còn đi ngược tiếp [15/04/23 · 00:21](https://youtu.be/X2gH_tt28jE?t=21). Cây kích ở key không cần to bằng cây tạo key [03/04/23 · 00:21](https://youtu.be/ComHe8dfoZ4?t=21).
- **Volume to ở chỗ không quan trọng là đi tiếp, ở chỗ quan trọng mới đảo chiều** [09/09/26 · 71:41](https://youtu.be/HG9pcUzUdOA?t=4301). Nên đối chiếu cây volume với sàn lớn khác như Coinbase [04/04/26 · 41:42](https://youtu.be/MdOLrb7y8ps?t=2502).

### 2.3. Vào xong, lệnh có chạy không

- **Đúng thì chạy ngay.** Lúc vào là lúc thanh khoản nhiều nhất, "nó không chạy là nó có vấn đề liền"; ba bốn nến vẫn nhây thì thoát [23/01/26 · 44:59](https://youtu.be/Hzd2hmETmTU?t=2699). Tháng 10 tác giả nói rõ hơn: 5, 10, 20, 30 phút tùy setup; chỉ được ở lâu trong thị trường khi lệnh đã có SL dương [31/10/26 · 17:00](https://youtu.be/6VTf98f-V9E?t=1020).
- **Nhìn nến ĐÓNG, không nhìn râu.** Râu xuyên thì cho lệnh "thở"; nến đóng sai bên thì bỏ, không chờ SL [25/09/26 · 38:20](https://youtu.be/zcHnlDq2br4?t=2300), [11/05/26 · 25:47](https://youtu.be/SmE3ca1GSKc?t=1547). Order block bị ăn quá nửa cũng bỏ [12/10/24 · 03:25](https://youtu.be/RpMCbMwLUP4?t=205).
- **1R là mức thua tối đa, không phải mức thua thường.** Cắt sớm còn 0,3–0,7R thì có thêm lượt thử [02/09/26 · 43:00](https://youtu.be/N04iAOr6Gy4?t=2580). 1R khoảng 1% tài khoản [30/03/24 · 10:14](https://youtu.be/4M5oH7Yeu64?t=614), không quá 2% [09/11/24 · 15:20](https://youtu.be/UBFs_U5oDcM?t=920).
  - Đã thử "ba bốn nến không chạy" và "nến đóng sai bên" trên lệnh của bot: thua nhỏ đi thật, nhưng cũng cắt luôn lệnh thắng cần thời gian, cộng lại không lợi hơn. Đây là cách giữ vốn và giữ tâm lý, không phải lợi thế giá.
- **Mỗi vùng hai cơ hội.** Đánh hai lần không đi thì hết lưu luyến [09/12/25 · 46:55](https://youtu.be/8sAhiVE5TeQ?t=2815). Bắt đáy chỉ thử ở đáy hai và đáy ba, tới đáy bốn thì bỏ [25/09/26 · 26:57](https://youtu.be/zcHnlDq2br4?t=1617), [17/10/26 · 10:05](https://youtu.be/_Niszj08P58?t=605).
- **Chỉ đánh một đầu.** Đã long rồi, thấy trap phía trên thì cũng không nhảy sang short [19/06/26 · 17:57](https://youtu.be/MgK5TMqnpcM?t=1077).

### 2.4. Con sóng này ăn xong chưa

- **"TP tùy lòng tham" nghĩa là gì.** Đây là câu cửa miệng trong các short. Livestream tháng 10 mới giải thích: vào ở đáy cao hơn, giá vượt đỉnh gần nhất là con sóng đó đã xong, cầm 3–4R là đủ; gồng sang sóng sau là hên xui, quay xe thì ra bằng SL dương [28/10/26 · 47:20](https://youtu.be/LmSGEMAOP1U?t=2840).
- **SL đặt sát đáy vừa tạo.** Đặt tận đáy xa rồi chốt ở đỉnh gần thì chỉ còn 1R, đường dài sẽ thua dù lệnh đó thắng [28/10/26 · 48:10](https://youtu.be/LmSGEMAOP1U?t=2890), [21/12/24 · 00:00](https://youtu.be/1YzYw9X8hJc?t=0).
- **Dời SL theo cấu trúc mới, sau khi giá đã quay lại test.** Dời sớm dễ bị quét rồi giá mới chạy [26/05/26 · 29:20](https://youtu.be/1UwYFGZR01o?t=1760), [10/06/26 · 129:19](https://youtu.be/gAy6Z5EhJLE?t=7759), [31/10/26 · 21:05](https://youtu.be/6VTf98f-V9E?t=1265).
- **Tới cản đầu tiên thì bỏ túi một phần:** kỳ vọng xa chốt 1/3, lình xình chốt 1/2, không kỳ vọng chốt 2/3 [09/01/26 · 19:30](https://youtu.be/ZhwAMi68XjE?t=1170).
- **Nhồi chỉ sau khi giá phá thêm cấu trúc.** Vào hai lần cùng một chỗ không phải nhồi mà là tăng rủi ro [25/09/26 · 62:31](https://youtu.be/zcHnlDq2br4?t=3751).
- **Tiền thật đến từ vài con sóng lớn.** Các lệnh ngắn "cái thắng cái thua… cầm hòa thôi"; lãi thật đến khi đón đúng trend Daily và giữ được [01/07/26 · 49:16](https://youtu.be/tvJ3RMFujT4?t=2956). Tác giả tự khai thắng khoảng 40% [02/05/26 · 71:02](https://youtu.be/XF29byE61GE?t=4262) và coi lệnh từ 3R trở xuống là hòa [15/04/26 · 13:09](https://youtu.be/0YNxVrnuki8?t=789).

### 2.5. Khung và mã

- **Không dùng H4,** vì một nến H4 trộn hai phiên nên đọc nến và volume đều sai. Xem Daily xong thì vào H1, rồi M15 [17/03/26 · 43:32](https://youtu.be/7jVFqqmcxo4?t=2612).
- Bắt ngược đà ("chặn tàu") thì chỉ vàng, vì vàng là tài sản thanh khoản [01/07/26 · 21:08](https://youtu.be/tvJ3RMFujT4?t=1268).
- SL vàng khoảng 5–10 giá; kèo cần 15–20 giá thì "rất là dễ sai" [06/08/26 · 69:49](https://youtu.be/NSiY-1WLWdo?t=4189).
- Ôm lệnh vàng qua cuối tuần thì SL có thể khớp ở giá mở gap, 1R thành 3R [19/01/26 · 06:34](https://youtu.be/LBfRxIe2iiY?t=394).
- Vàng xem chart OANDA, BTC xem Binance USDT perpetual [28/10/26 · 65:05](https://youtu.be/LmSGEMAOP1U?t=3905).

## 3. Key: chọn cây nào, kẻ ở đâu

### 3.1. Chọn cây nào

- **Cây volume do tin tạo ra.** FOMC, CPI, Nonfarm: "có giá trị rất là lâu… định hình cái trend cho tuần sau" [19/06/26 · 33:22](https://youtu.be/MgK5TMqnpcM?t=2002), [13/12/25 · 00:00](https://youtu.be/Z1-Re38AMcI?t=0), [11/06/25 · 01:02](https://youtu.be/WfBzATbWoao?t=62). Có hẳn một bài về việc đọc tin để lấy key [05/10/24 · 06:49](https://youtu.be/d6gIr1hAj5I?t=409). Ví dụ 06/10 ở trên và lệnh "+50R" ở dưới đều dùng key nằm ngay chỗ ra tin.
  - Đã chấm: cây do tin không bật tốt hơn cây volume thường.
- **Hai cây volume ở cùng một mức giá** [19/04/25 · 01:24](https://youtu.be/cDVO1MV-CQU?t=84), [07/10/26 · 00:48](https://youtu.be/VvdH7gIZqVg?t=48).
- **Cây quét hết cụm tích lũy ngay trước nó,** rồi giá được giữ ở đó [13/09/25 · 00:40](https://youtu.be/P6CR7LiplWs?t=40).
- **Cây nằm ở mép vùng tích lũy** [08/02/25 · 00:00](https://youtu.be/J4qvhM6fdhI?t=0).
- Cây volume to mà không đọc được cấu trúc quanh nó thì chưa phải key [19/10/24 · 03:26](https://youtu.be/p3Kl3hqehiU?t=206).

### 3.2. Kẻ ở giá nào của cây nến

Tôi dò ngược 17 đường có nhãn key về đúng cây nến gốc trên Binance. Giá khớp tới khoảng 0,01–0,03%. Vài cây tiêu biểu:

| Cây volume (giờ VN) | Tác giả kẻ ở | Bot kẻ ở (giá mở) |
|---|---|---|
| 29/12/2025 16:30, đỏ | 88.191, giá đóng | 89.284 |
| 04/03/2026 16:30, xanh | 71.731, giá đóng | 71.289 (bot không nhận cây này) |
| 04/05/2026 21:45, xanh | 80.522 (đỉnh nến) và 79.482 (giá mở) | 79.484 |
| 15/06/2026 04:15, xanh | 64.999, đỉnh nến | 64.076 |
| 21/09/2026 15:30, xanh | 84.270 (đỉnh nến) hôm 23/09, dời xuống 83.501 (giá đóng) hôm 28/09 | 82.205 |

- **14 trong 17 đường nằm ở cuối cú đẩy** (giá đóng, hoặc đầu râu theo hướng chạy). Bot kẻ ở giá mở, tức đầu cú đẩy.
- Lời nói thì không thống nhất: giá nào cũng được [26/05/26 · 10:15](https://youtu.be/1UwYFGZR01o?t=615), [10/02/24 · 03:30](https://youtu.be/C40nDidafRE?t=210); giá mở [16/07/26 · 00:21](https://youtu.be/qfxKZcZnDKI?t=21); giá đóng [23/09/26 · 59:17](https://youtu.be/OstjlThSwkM?t=3557), [07/10/26 · 00:43](https://youtu.be/VvdH7gIZqVg?t=43). Cây 21/09 cho thấy đường còn bị dời sau khi giá đã phản ứng.
- Vẽ bằng tia bắt đầu từ cây nến gốc, không vẽ đường ngang vô tận, để còn nhớ key sinh ra ở đâu [24/06/23 · 03:29](https://youtu.be/6jH5vxKuBWk?t=209).
- Trong 15 cây nến khác nhau, bộ dò của bot thấy 11. Bốn cây bị sót đều có volume dưới 5 lần bình thường.
- Đã chấm trên 15.132 cây volume BTC: kẻ ở giá mở, giá đóng hay đầu râu đều không hơn nến thường một cách đáng kể. **Không có lý do bằng số để sửa chỗ kẻ của bot.** Nếu đổi thì chỉ để chart giống cách tác giả vẽ.

## 4. Lệnh "+50R" thật sự là gì

Video [24/08/26 · 00:00](https://youtu.be/A3jCR_Gtw1M?t=0) không có lời. Tôi đọc từ hình và đối chiếu giá.

- **Kế hoạch có trước.** Ảnh đăng 21:50 ngày 01/08 đã đánh dấu vùng key quanh 4.013–4.026 và mũi tên lên khoảng 4.330.
- **Vùng đó là chỗ giá quét đáy tối 29/07, ngay trước cây volume lúc Fed ra tin** (01:00 ngày 30/07, gấp 16 lần bình thường). Tối 03/08 giá quay lại chạm vùng một lần rồi đi.
- **SL chỉ 11 giá,** từ 4.024 xuống 4.013. SL ngắn cộng ba tuần giữ lệnh mới ra con số R lớn.
- **"+50R" là lãi đang chạy lúc quay clip,** không phải lệnh đã chốt. Giá trên màn hình là 4.603 tới 4.623, tức lãi chạy +52 tới +53R, còn đích là 4.688. Clip đăng thứ Hai 24/08 nhưng nhiều khả năng quay cuối tuần: giá trên thẻ trình duyệt đứng im suốt clip, gần đúng mức đóng cửa thứ Sáu.
- **Đích chỉ được chạm sáng 25/08,** sau khi clip đã đăng, và trước đó giá không chạm SL lần nào. Hình quay ở chế độ xem lại nên tôi xác nhận được kế hoạch và giá, không xác nhận được lệnh thật.
- **Lý do dám giữ nằm ở quan điểm vĩ mô có trước.** Cùng trong hình là bài đăng 26/06: gom vàng quanh 4.000 tới 70% vị thế, vì cho rằng thị trường định giá Fed tăng lãi suất "một cách phi lý". Key chỉ cho chỗ vào với SL ngắn. *(Nhận định của tôi.)*
- Video chỉ cho xem một lệnh thắng, nên không nói được bao nhiêu lệnh tương tự đã thua.

## 5. Đem giá ra chấm

| Tác giả nói | Kết quả | |
|---|---|---|
| Mức bị nhai nhiều lần thì thủng [17/10/26 · 10:05](https://youtu.be/_Niszj08P58?t=605) | Từ lần chạm thứ ba thủng 55%, hai lần đầu 51% (BTC, nến 1 phút, dữ liệu chưa dùng) | **Đúng**, nhưng mức giá nào cũng vậy |
| Trade đúng phiên [01/01/26 · 29:11](https://youtu.be/rEiVVgETM8c?t=1751) | Giá chạy xa hơn 1,2 lần ở BTC, 1,6 lần ở vàng | **Đúng về độ mạnh**, không về hướng |
| Hướng gọi miệng (162 lần) | Hơi nghiêng về phía tác giả | Chưa đủ để nói hơn may rủi |
| Mức đang đợi (83 lần giá tới) | Bật 47%, mức giả bật 48% | Ngang may rủi |
| Key do tin tạo ra có giá trị lâu [19/06/26 · 33:22](https://youtu.be/MgK5TMqnpcM?t=2002) | Bật 43%, cây volume thường 48% | Không ủng hộ |
| Qua tuần Fed giá mới đi bài bản [19/06/26 · 32:19](https://youtu.be/MgK5TMqnpcM?t=1939) | Tuần sau không thẳng hơn tuần họp | Ngang may rủi |
| 3–4 nến không chạy thì thoát [23/01/26 · 44:59](https://youtu.be/Hzd2hmETmTU?t=2699) | Sau đó vẫn 50/50; áp cho bot BTC thì mất khoảng 20R trong một năm | Không phải lợi thế giá |
| Nến đóng sai bên thì bỏ [25/09/26 · 38:20](https://youtu.be/zcHnlDq2br4?t=2300) | Thoát ngay hay giữ tiếp như nhau | Không phải lợi thế giá |
| Đợi tích lũy cho đã rồi mới vào [28/10/26 · 64:05](https://youtu.be/LmSGEMAOP1U?t=3845) | Sau tích lũy chặt, cú quét chạy ngay ít hơn (BTC) | Không ủng hộ |
| Râu ngày "99%, 96,69%" sẽ được lấp [04/11/26 · 33:32](https://youtu.be/bBVzac2u-xE?t=2012) | Khoảng một nửa, như ngày bất kỳ. Con số này là câu cửa miệng, nghĩa là "gần như chắc" | **Sai** |
| Đi hết biên độ ngày thì hết đà [11/03/23 · 01:23](https://youtu.be/F4uL5an6r0w?t=83) | BTC hơi nghiêng về đi tiếp | Ngược |
| Mẫu nến: nhấn chìm, inside bar, 3-bar [19/11/22 · 18:41](https://youtu.be/ai-roODurjQ?t=1121) | 46–50% | Ngang may rủi |
| Vượt đỉnh là hết sóng, phải hồi [28/10/26 · 45:20](https://youtu.be/LmSGEMAOP1U?t=2720) | 51% | Ngang may rủi |
| Đáy cao dần dễ rớt thang máy [28/10/26 · 41:05](https://youtu.be/LmSGEMAOP1U?t=2465) | 51%, rớt cũng không nhanh hơn | Ngang may rủi |
| Nhịp hai mới là thật [17/06/26 · 76:50](https://youtu.be/uk4PLAA3i1s?t=4610) | Nhịp hai đi tiếp 49,6%, nhịp đầu 49,4% | Ngang may rủi |
| Phá đủ hai đáy mới là thật [13/05/26 · 74:29](https://youtu.be/EFJa93VaOtU?t=4469) | Hơn lúc vừa phá chưa tới 2 điểm, trong mức nhiễu | Ngang may rủi |

**Đọc bảng này thế nào.** Tôi chấm bản "viết thành luật máy" của từng câu. Kết quả không bác cách tác giả chọn từng trường hợp bằng mắt. Nó nói rằng câu đó, đứng một mình, không đủ làm luật. Chính tác giả cũng nói vậy khi có người hỏi làm chỉ báo tự động: làm được "nhưng mà nó sẽ không có cái bối cảnh" [17/10/26 · 29:05](https://youtu.be/_Niszj08P58?t=1745).

## 6. Những chỗ nói ngược, và cách hiểu

| Hai vế | Cách hiểu |
|---|---|
| Vào ngay theo nến tin [21/03/25 · 00:00](https://youtu.be/Sy_L3ZtgQAU?t=0) hay tránh tuần tin [20/09/26 · 21:05](https://youtu.be/Z97tgjlj3QY?t=1265) | Hai lời khác thời điểm: clip kia là 2025, lời khuyên tránh là 2026. Cách dung hòa là lấy cây do tin làm key, đợi giá ổn lại rồi mới vào. Vùng của "+50R" sinh ra đêm Fed 30/07 và được chạm lại ngày 03/08. *(Nhận định của tôi)* |
| SL sát [21/12/24 · 00:00](https://youtu.be/1YzYw9X8hJc?t=0) hay SL xa [18/01/25 · 10:59](https://youtu.be/2LzmMMupsOw?t=659) | Người mới: SL xa, ăn 1–2R là được [25/05/24 · 06:51](https://youtu.be/ZnEcURXmJIg?t=411). Quen rồi mới thu ngắn |
| Để yên ăn 1:2, hay canh từng nến | Tác giả tự phân: SL xa thì để yên; SL sát thì "một là chạy, hai là thoát ra liền" [31/12/25 · 90:42](https://youtu.be/6ZBtvYgDU84?t=5442) |
| Chốt từng phần [23/09/26 · 33:00](https://youtu.be/OstjlThSwkM?t=1980) hay không chốt gì [01/07/26 · 49:16](https://youtu.be/tvJ3RMFujT4?t=2956) | Lệnh ngắn thì nhặt dần; lệnh theo trend Daily thì chịu quay về SL dương. *(Nhận định của tôi)* |
| Lần chạm đầu dễ bật [06/02/26 · 07:40](https://youtu.be/2Ng8xFUWUDc?t=460) hay đợi lần hai [18/03/23 · 00:43](https://youtu.be/5AomtF9Aays?t=43) | Đã chấm: hai lần đầu gần ngang nhau, từ lần ba mới kém đi |
| Chỉ đánh một đầu [19/06/26 · 17:57](https://youtu.be/MgK5TMqnpcM?t=1077) hay sẵn sàng đổi hướng [07/10/26 · 00:48](https://youtu.be/VvdH7gIZqVg?t=48) | Chưa vào lệnh thì đổi kế hoạch theo giá; đã vào một đầu rồi thì không nhảy sang đầu kia. *(Nhận định của tôi)* |
| Đặt limit được [15/05/24 · 01:25](https://youtu.be/PCjuNxoLPV0?t=85) hay không bao giờ [23/12/23 · 04:06](https://youtu.be/xl2NIwuytW0?t=246) | Bản thân tác giả không đặt, vì "đâu phải trường hợp nào nó rướn là nó cũng đi xuống" [05/05/26 · 55:16](https://youtu.be/DLByP7VNtGU?t=3316). Limit chỉ dành cho người không canh được máy và chịu thêm rủi ro |

## 7. Dùng thế nào

### Tuần này

- **Noel và lễ Tây thì nghỉ.** Livestream 24/12/2025: thanh khoản cạn như lúc ra tin, giá "muốn chạy đâu chạy" và hay thành cú quét [24/12/25 · 03:01](https://youtu.be/R50t3NZjE_Q?t=181); không trade "là đỡ thua" [24/12/25 · 04:21](https://youtu.be/R50t3NZjE_Q?t=261); nghỉ hết tuần, qua tuần sau trade lại [24/12/25 · 07:27](https://youtu.be/R50t3NZjE_Q?t=447).
- Sáu năm qua, tuần 24–31/12 của BTC có năm gần như đứng im (2022), có năm vẫn chạy như thường. Vàng ngày 29/12/2025 chạy 4,6% trong một ngày. Khó đoán chứ không chắc là lặng.

### Khi trade tay

Trước khi vào, bốn câu:

1. Có đang trong giờ phiên, không phải tuần Fed, và chưa thua hai lệnh hôm nay không?
2. Giá tới đây lần thứ mấy? Từ lần ba thì không bắt bật nữa.
3. Nếu sai thì nến đóng ở đâu là sai? Viết ra trước khi bấm, cùng với kế hoạch cho hướng ngược lại.
4. SL xa hay SL sát? SL xa thì để yên. SL sát thì phải ngồi canh, không chạy thì ra.

Sau khi vào: vượt đỉnh gần nhất là xong một sóng, bỏ túi một phần; dời SL khi có cấu trúc mới, không dời vì sốt ruột.

### Với bot

- Giữ nguyên chỗ kẻ key, trần 7 lần chạm và cách thoát. Cả ba đã thử, không thay đổi nào tốt hơn.
- Nhánh Event Key (FOMC, CPI, NFP) là nhánh gần lời tác giả nhất về cách chọn key. Nhưng tiền đề đó không có số liệu đỡ, và 53 lệnh BTC trong hơn sáu năm chưa đủ để nói có lợi thế. **Đừng tăng tiền cho nhánh này.**
- SL vàng của bot rộng hơn lời tác giả: 71% lệnh vượt mức 5–10 giá. Nhóm 5–10 giá trông khá hơn nhưng chỉ có 18 lệnh, chưa kết luận được.
- Lịch tin trong `fxdream-event-key.ts` **đã sửa ngày 23/12/2026**: 5 ngày CPI (13/02/2020, 13/05, 11/06, 12/08, 11/09/2025) và 17 tháng NFP lệch so với lịch BLS. Gần hết là ngày đã qua nên chỉ ảnh hưởng kiểm định; một ngày chưa tới là NFP tháng 10/2027 (08/10, không phải 01/10). Tính lại với lịch đúng thì lợi thế của nhánh Event Key nhỏ đi: BTC + vàng còn +36R trước phí, +14R sau phí trên 112 lệnh (t 1,8).

## 8. Giới hạn

- **123 livestream (141 giờ) và 47 bài giảng (8,5 giờ) chỉ dành cho hội viên,** tôi không xem được. Trong đó có những bài nói thẳng về cách xác định key ("Cách xác định Key Volume", "Đọc nến – xác định key" bốn tập) và gần hết các buổi live tháng 12/2026.
- Nhóm Telegram và khoá học trả phí cũng không xem được.
- Phụ đề và bản chép tự động nghe nhầm nhiều. Trích dẫn trong mục lục đã được máy đối chiếu với bản chép; các câu dẫn trong tài liệu này tôi đọc lại cả đoạn xung quanh.
- Khoảng 111 lệnh tác giả kể có rất ít lệnh thua. Đó là kể có chọn lọc, không dùng để tính tỉ lệ thắng.
- Dữ liệu vàng trên Binance mới có một năm, nên mọi kết luận về vàng đều yếu hơn BTC.
