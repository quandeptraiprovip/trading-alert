# Đăng ký trước: chấm nhận định livestream FX Dream bằng giá thật (22/12/2026)

Viết TRƯỚC khi tính bất kỳ kết quả nào. Sau khi có số, chỉ được thêm mục "Kết quả", không sửa phần này.

## Vì sao làm

Mọi backtest `key-volume.ts` tới nay chấm **bản máy** của phương pháp, và mức key do máy chọn không hơn
mức giả. Chưa ai chấm **chính tác giả**. Livestream cho phép làm việc đó: tác giả nói kịch bản trước khi
giá chạy, mỗi buổi có giờ phát sóng chính xác tới giây (`release_timestamp`), nên mỗi câu khớp được với
một thời điểm trên nến 5 phút.

## Dữ liệu

- Toàn bộ livestream công khai lấy được phụ đề tiếng Việt gốc. Buổi chỉ dành cho hội viên: không đụng tới.
- Giá: BTCUSDT và XAUUSDT perpetual Binance, nến 5 phút (XAUUSDT có từ 11/12/2025; trước đó dùng PAXGUSDT).
- Tiêu đề video hay ghi sai ngày, nên chỉ dùng `release_timestamp`.

## Cách gán nhãn

Mỗi cặp (buổi, mã) có đúng MỘT nhãn hướng, lấy theo phát biểu cuối cùng về mã đó trong buổi:

| nhãn | nghĩa |
|---|---|
| `long` / `short` | đang giữ lệnh, hoặc nói rõ sẽ ưu tiên/canh chiều đó |
| `none` | đứng ngoài, hai chiều như nhau, hoặc không nhắc tới |

Kèm độ mạnh: `position` (đang giữ lệnh) · `plan` (kế hoạch rõ) · `lean` (nghiêng). Mỗi nhãn phải có câu
trích nguyên văn và mốc phút:giây; câu trích không tìm thấy trong phụ đề thì nhãn bị loại.

**Chống nhìn trước tương lai:** người gán nhãn chỉ thấy lời nói, KHÔNG thấy giá; các buổi được chia xen
kẽ để không ai đọc hai buổi liền nhau.

## Phép đo chính

1. **Chính:** dấu nhãn × lợi suất log sau **72 giờ**, chia cho ATR ngày (14) tại thời điểm nói. Gộp BTC và vàng.
2. **Phụ:** 24 giờ và 7 ngày; và "đi đúng 1 ATR ngày trước khi đi sai 1 ATR ngày" trong 7 ngày.

## Đối chứng

- **B1:** xáo nhãn giữa các buổi cùng mã (giữ nguyên tỉ lệ long/short và độ trôi thị trường), 10.000 lần.
- **B2:** luật máy ngây thơ tại đúng các thời điểm đó: dấu của lợi suất 72 giờ trước (đà), và màu nến ngày
  vừa đóng. Hỏi thêm: ở những lần tác giả **ngược** B2 thì ai đúng?
- Khoảng tin cậy: block bootstrap, khối 7 ngày, vì các buổi cách nhau 1–3 ngày nên cửa sổ chồng nhau.

## Điều kiện kết luận

- p < 0,05 ở phép đo chính, hai phía: "lời nói trên live có mang tin về hướng".
- Không đạt: "không phân biệt được với may rủi", kèm mức nhỏ nhất mà mẫu này phát hiện nổi.
- BTC riêng, vàng riêng, từng độ mạnh riêng: chỉ mô tả, không dùng để kết luận.

## Phần hai: nhãn KEY do người chọn

Với các lần tác giả chỉ vào một mức và nói sẽ đợi ở đó, chụp khung hình đúng giây ấy, đọc giá từ trục.
Cần tối thiểu 20 mức. Đo: chạm mức rồi bật 1 ATR(M15×14) trước khi bị xuyên 1 ATR, so với mức giả đặt
ngẫu nhiên cùng khoảng cách tới giá hiện tại. Cùng cách đo đã cho kết quả null với key do máy chọn.

## Bổ sung trước khi có số (22/12/2026, chưa tính kết quả nào)

Người đọc lượt một báo rằng tác giả hay đổi mã mà không nói tên, nên một số nhãn có thể gán nhầm mã.
Thêm một lượt soát mù: người đọc thứ hai chỉ nhận đoạn lời quanh câu trích (4 phút trước, 2,5 phút sau),
xáo thứ tự, không thấy nhãn cũ, không thấy giá, và trả lời hai câu: đang nói về mã nào, hướng nào.

- **Tập chính** = nhãn mà hai lượt trùng cả mã lẫn hướng.
- **Độ nhạy** = toàn bộ nhãn lượt một. Hai tập phải kể cùng một câu chuyện; nếu không thì ghi rõ là không chắc.
- Thời điểm tính giá: giây của câu trích, vào ở giá mở của nến 5 phút KẾ TIẾP.
- **B1b (thêm trước khi có số):** tác giả hay giữ một hướng nhiều tuần liền, nên xáo rời từng nhãn làm p nhỏ giả
  tạo. Vì vậy tính thêm p bằng cách dịch vòng cả chuỗi nhãn của từng mã theo thời gian (giữ nguyên tính "dính").
  Chỉ kết luận "có tin" khi CẢ B1 lẫn B1b đều p < 0,05.
- **Phân xử nhãn lệch (trước khi có số):** hai lượt trùng 143/164. Trong 21 nhãn lệch, 19 lệch về MÃ: mở khung hình
  đúng giây đó (tên mã nằm trên chart) hoặc tên mã nằm ngay trong câu trích, cả 19 đều đúng như lượt một nên giữ.
  2 nhãn lệch về HƯỚNG bị loại khỏi tập chính. Tập chính = 162; báo thêm hai tập độ nhạy: 143 (trùng tuyệt đối) và 164 (tất cả).

## Kết quả phần một (22/12/2026)

**Không đạt điều kiện đã đăng ký: lời tác giả nói trên live chưa phân biệt được với may rủi.** Nó nghiêng về phía đúng,
nhưng mẫu này chỉ phát hiện nổi lệch từ khoảng ±0,3 ATR ngày trở lên.

| tập | n | dấu nhãn × 72h (ATR ngày) | trừ phần xáo nhãn | p xáo nhãn | p dịch vòng | CI95 khối tuần |
|---|---|---|---|---|---|---|
| **Chính** | 162 | +0,21 | +0,17 | 0,062 | 0,108 | [-0,06; +0,50] |
| Hai lượt trùng tuyệt đối | 143 | +0,23 | +0,19 | 0,055 | 0,088 | [-0,02; +0,49] |
| Tất cả nhãn lượt một | 164 | +0,23 | +0,20 | 0,032 | 0,055 | [-0,04; +0,51] |

- 24 giờ: +0,04 so với xáo nhãn (p 0,41 / 0,39). 7 ngày: +0,28 (p 0,07 / 0,14). Đi đúng 1 ATR ngày trước: 79/155, xáo nhãn 47% (p 0,24).
- Máy ngây thơ tại đúng các thời điểm đó: đà 72h -0,00; màu nến ngày +0,03. Khi tác giả NGƯỢC đà (65 lần): +0,27, CI [-0,01; +0,54];
  ngược màu nến ngày (71 lần): +0,21, CI [-0,11; +0,52].
- Mô tả, không dùng để kết luận: sau 72h đúng hướng BTC 50%, vàng 63%. Vàng dồn gần hết vào quý 1/2026 (20/23 lần đúng, đúng lúc vàng tăng mạnh);
  các quý sau không còn thấy.
- Mốc giờ: đối chiếu đồng hồ TradingView trên 8 khung hình, lệch 6–36 giây so với giờ tính ra, nên không có nhìn trước.

## Phần hai: luật chấm chi tiết (viết sau khi có số phần một, TRƯỚC khi đọc mức nào hay có số phần hai)

- **Nguồn mức.** Họ A = mức tác giả đang đợi: các câu "đợi giá về đây rồi mới vào" (184 câu, chọn theo lời nói). Họ B = mọi đường ngang/hộp tác giả đã
  vẽ sẵn trên đúng khung hình đó; riêng nhóm có chữ KEYVOLUME là chính của họ B. Người đọc chỉ thấy khung hình và lời nói tại giây đó.
- **Lọc cơ học.** Long thì mức phải nằm dưới giá, short thì nằm trên. Họ B: mức trên giá chấm như short, dưới giá chấm như long. Cùng mã, cùng phía,
  cách nhau dưới 0,15% trong 7 ngày thì chỉ giữ lần đầu.
- **Quy đổi.** Chart vàng là XAUUSD giao ngay, dữ liệu là XAUUSDT perp: nhân mức với (giá perp / giá trên chart) tại đúng phút đó. BTC dùng thẳng;
  khung nào nhãn giá hiện tại lệch giá thật quá 0,15% thì loại.
- **Chạm** = nến 1 phút đầu tiên chạm mép gần của mức, trong 7 ngày kể từ phút sau câu nói. Không chạm thì không tính, thật và giả như nhau.
- **Kết cục chính:** từ lúc chạm, bật 1 ATR(M15×14) khỏi mép gần trước khi xuyên 1 ATR qua mép gần. Trong chính phút chạm chỉ tính phần xuyên
  (phần bật có thể xảy ra trước khi chạm). Phút nào chạm cả hai thì bỏ.
- **Mức giả:** cùng thời điểm, cùng phía, cùng bề rộng, khoảng cách tới giá nhân hệ số ngẫu nhiên 0,5–2 (log đều), tránh quanh mức thật 0,3 ATR; 200 mức mỗi
  mức thật. Đối chứng thứ hai: cùng khoảng cách tính theo ATR nhưng ở thời điểm ngẫu nhiên trong ±15 ngày.
- **Kết luận "mức của tác giả có tin"** chỉ khi tỉ lệ bật hơn mức giả với p < 0,025 (hai họ, Bonferroni) VÀ CI khối tuần không chứa 0.
- **Phụ:** cùng phép đo với ±3 ATR(M15); và lệnh mô phỏng: limit ở mép gần, SL cách mép xa 1 ATR(M15), TP 3R, hết 7 ngày thì đóng; R thuần, so với mức giả.

## Kết quả phần hai (22/12/2026, tính một lần theo luật đã khoá)

184 khung hình, sáu người đọc độc lập với kết quả giá. Tôi mở lại 17 mức rút ngẫu nhiên hoặc bị nghi ngờ: cả 17 trùng đúng đường/hộp trên ảnh. Kiểm bằng mức ngẫu nhiên trước khi chấm: không báo động giả ở phép chính.

| | Số mức chạm | Mức của tác giả bật trước | Mức giả cùng lúc | Chênh | Kết luận |
|---|---|---|---|---|---|
| Họ A: mức đang đợi | 83 | 47,0% | 47,8% | −0,8 điểm, CI [−9,3; +8,5], p 0,90 | Không hơn mức ngẫu nhiên |
| Họ B chính: đường ghi KEYVOLUME | 15 | 60,0% | 48,2% | +11,8 điểm, CI [−7,8; +29,9], p 0,41 | Quá ít để nói |
| Họ B: mọi đường/hộp vẽ sẵn | 199 | 48,2% | 47,8% | +0,4 điểm, CI [−5,1; +6,8], p 0,94 | Không hơn mức ngẫu nhiên |

- Đối chứng thứ hai (cùng khoảng cách, lúc khác) cho cùng kết luận: −2,1 / +12,6 / −1,5 điểm.
- Phép phụ ±3 ATR ở họ A: 59,0% so với 51,0% (p 0,054, CI [−0,4; +16,0]). Lệnh limit TP 3R: +0,18R so với +0,07R của mức giả (p 0,36), chưa trừ phí. Cùng dấu dương nhưng không qua ngưỡng, và là phép phụ.
- Bỏ các mốc người đọc nghi ngờ không đổi kết luận.
- Biên phát hiện: ±14 điểm ở họ A, ±9 điểm ở họ B toàn bộ. Mức tốt hơn ngẫu nhiên vài điểm thì phép này không thấy được.

**Ý nghĩa:** chỗ tác giả kẻ đường, tự nó, không làm giá bật nhiều hơn một đường kẻ ngẫu nhiên cách giá cùng khoảng. Điều này khớp với các lần đo key máy trước đây, và lần này là key do chính tác giả chọn.

## Phần ba: sáu khẳng định cụ thể của tác giả (viết TRƯỚC khi tính)

Dữ liệu chính BTCUSDT perp nến 15 phút 01/2020–12/2026; vàng XAUUSDT perp 12/2025–12/2026 chỉ để xem có cùng dấu không. Ngày = ngày UTC (nến D trên chart
Binance). ATR ngày = 14 nến ngày đã đóng. "Bật/đi tiếp" luôn là hai rào bằng nhau, nên không có gì thì là 50%. Sáu phép thử, mỗi phép cần p < 0,008.

| | Tác giả nói | Cách thử |
|---|---|---|
| T1 | Nến ngày rút râu quét đáy mà không đóng thành outside bar thì "96,69%" vài ngày sau giá quay lại fill râu (bBVzac2u-xE 33:32) | Nến D có đáy thấp hơn đáy hôm trước, râu dưới ≥ 50% cây, đóng cửa không vượt đỉnh hôm trước (và đối xứng cho râu trên). Tỉ lệ 3 ngày sau giá chạm lại nửa râu và chạm hết râu; so với ngày bất kỳ có cùng khoảng cách tính theo ATR |
| T2 | Ngày đã đi quá ATR ngày thì đừng vào tiếp hướng đó, dễ rút râu (F4uL5an6r0w 01:23) | Nến 15' đầu tiên trong ngày làm biên độ ngày ≥ 1 ATR; từ giá đóng nến đó, quay đầu 0,25 ATR trước hay đi tiếp 0,25 ATR trước |
| T3 | Biên nào chạm trước thì đánh ngược ở đó; đã lấy thanh khoản dưới rồi mới lên thì đừng short key trên (n1oJIJn1ddo 38:17, foOky81NNAI 00:00, c4X53kmzWP8 67:05) | Biên = đỉnh/đáy ngày hôm trước. So tỉ lệ bật 0,25 ATR trước khi xuyên 0,25 ATR: biên chạm ĐẦU TIÊN trong ngày với biên chạm SAU khi biên kia đã bị chạm |
| T4 | Ngoài 7–10h, 13–16h, 19–24h giờ VN giá "đi xe quay" (rEiVVgETM8c 28:44, CvXh3wnmn8o 40:24, b1d06rgc_bI 66:13) | Độ thẳng của đường đi 2 giờ (quãng thực / tổng các bước 15') trong giờ và ngoài giờ |
| T5 | Nhịp phá đầu là dụ, nhịp hai mới chạy (uk4PLAA3i1s 76:50, IQybubE0kik 32:57) | Vùng = 24 giờ trước. Nhịp 1 = nến 15' đầu tiên đóng ra ngoài; quay lại đóng trong vùng trong 6 giờ; nhịp 2 = lại đóng ra ngoài cùng phía trong 24 giờ. Đi tiếp 0,5 ATR trước khi ngược 0,5 ATR: nhịp 2 so với nhịp 1 |
| T6 | Phá thật cần hai đáy thấp hơn liên tiếp (U3K3hWlcgeU 40:35, EFJa93VaOtU 74:29) | Sau nhịp phá 1, giá hồi ≥ 0,1 ATR rồi đóng vượt cực trị của nhịp 1 = lần xác nhận. Đi tiếp 0,5 ATR trước: lúc xác nhận so với lúc vừa phá |

Bổ sung hai phép (viết sau khi có số T1–T6, TRƯỚC khi tính T7, T8; tổng cộng tám phép, mỗi phép cần p < 0,006):

- **T7: mẫu nến đúng định nghĩa của tác giả** (ai-roODurjQ 18:41–23:17; "nhấn chìm dễ giả nhất, ưu tiên inside bar và 3-bar reversal", pE57GMW6LrE 25:49).
  Chỉ tính thân nến. *Nhấn chìm tăng*: nến đỏ rồi nến xanh đóng cao hơn giá mở nến đỏ, thân đỏ > 30% thân xanh. *Inside bar tăng*: nến đỏ, nến 2 có thân nằm trong thân nến 1,
  nến 3 đóng cao hơn giá mở nến 1. *3-bar reversal tăng*: nến đỏ, nến 2 đóng thấp hơn nến 1 với thân < 1/3 biên độ, nến 3 đóng cao hơn giá mở nến 1. Mẫu giảm lật ngược.
  Chỉ lấy mẫu có đáy (đỉnh) thấp (cao) nhất trong 20 nến. Vào ở giá đóng nến xác nhận; đi đúng 1 ATR(14) của khung trước hay sai 1 ATR trước. BTC M15 và H1, 2020–2026.
- **T8: "vào xong 3–4 nến không chạy là hỏng, thoát ngay"** (Hzd2hmETmTU 44:59, SmE3ca1GSKc 53:03, pE57GMW6LrE 72:32, 5KBlXAZA7BE 19:43). Key = key volume thô của bot trên M15 BTC 2020–2026;
  lần chạm đầu sau khi giá đã rời key ≥ 1 ATR; hướng lệnh = bật lại. Sau 4 nến M15: *không chạy* = chưa từng xanh 0,5 ATR và chưa sai 1 ATR; *đã chạy* = từng xanh ≥ 0,5 ATR và chưa sai 1 ATR.
  Từ giá đóng nến thứ 4: đi tiếp đúng hướng lệnh 1 ATR trước hay ngược 1 ATR trước. Lời tác giả đúng nếu nhóm *không chạy* dưới 50% rõ rệt và kém nhóm *đã chạy*.
- **T7b (thêm SAU khi thấy số T7, nên chỉ là thăm dò, viết trước khi tính T7b):** tác giả không mua ở giá đóng nến xác nhận mà "lấy cái vùng" rồi chờ "giá rớt vô đây" (ai-roODurjQ 21:30–21:48).
  Vùng = từ giá mở nến 1 tới giá đóng nến 1 (nhấn chìm, inside bar) hoặc giá đóng nến 2 (3-bar). Đặt chờ ở mép vùng gần giá nhất (giá mở nến 1), hiệu lực 20 nến; khớp rồi đi đúng 1 ATR trước
  hay sai 1 ATR trước. Trong nến khớp chỉ tính phía thua. Mốc so là cùng phép đo trên bước ngẫu nhiên, không phải 50%. Kèm bảng theo năm của T7.

## Kết quả phần ba (22/12/2026)

Mốc "không có gì" là 50% với T2, T5–T8; T1, T3, T4 và T7b có đối chứng riêng. Chạy cùng script trên bước ngẫu nhiên không ra tín hiệu giả nào ở T1–T8.

| | BTC 2020–2026 | Vàng (1 năm) | Kết luận |
|---|---|---|---|
| T1 râu ngày được fill 96,69% | Chạm hết râu trong 3 ngày: 50%, ngày bất kỳ cùng khoảng cách: 52% (n=488, p 0,40). Nửa râu: 72% và 72% | 60% và 52% (n=52, p 0,24) | **Sai.** Râu không hút giá hơn chỗ bình thường |
| T2 đi quá ATR ngày thì dễ quay đầu | Quay đầu trước 46,0% (n=993, p 0,011) | 52,6% (p 0,54) | **Không đúng ở BTC**, còn hơi nghiêng về đi tiếp (chưa qua ngưỡng) |
| T3 biên chạm trước mới đánh ngược | Biên chạm trước bật 46,6%, biên chạm sau 42,6% (p 0,22) | Ngược dấu (p 0,29) | Chưa chứng minh được |
| T4 ngoài giờ là "đi xe quay" | Đường đi thẳng hơn rất ít trong giờ (p≈0); quãng đi 2 giờ gấp 1,17 lần | Gấp 1,63 lần | **Đúng một phần**: giờ quyết định độ dài cú chạy, không quyết định hướng |
| T5 nhịp hai mới chạy | Nhịp hai 49,6%, nhịp đầu 49,4% (p 0,86) | p 0,28 | Không thấy |
| T6 hai đáy liên tiếp mới là phá thật | 51,2%, hơn lúc vừa phá 1,8 điểm (p 0,13) | p 0,82 | Chưa chứng minh được |
| T7 inside bar và 3-bar tốt hơn nhấn chìm | M15: nhấn chìm 50,3%, inside bar 49,7%, 3-bar **46,4%** (p 0,005). H1: 50,2 / 49,5 / 45,4% | – | **Không.** 3-bar là mẫu hay quay về nhất nếu vào ngay ở giá đóng |
| T7b chờ giá về vùng rồi mới vào (thăm dò) | Ngang nến bất kỳ có cùng khoảng cách chờ ở cả ba mẫu, M15 lẫn H1 (chênh từ −2,9 tới +1,5 điểm, p ≥ 0,36) | Ngang (p ≥ 0,43) | Hình nến không thêm gì |
| T8 3–4 nến không chạy là hỏng | Nhóm không chạy đi tiếp đúng hướng 50,0% (n=132), nhóm đã chạy 49,5% (n=1.977), p 0,92 | – | Không thấy, nhưng nhóm không chạy ít mẫu (CI 41–59%) |

Phụ chú:

- T4: tối 19–24h giờ VN chạy mạnh nhất, vàng thêm 7–10h sáng. Khung 13–16h mà tác giả hay nhắc thực ra yên gần bằng buổi trưa. BTC còn chạy tới khoảng 2h sáng, trái với "sau 23h là hết phiên".
- T5: 72% cú phá đầu quay lại vùng trong 6 giờ, nên nhìn chart rất dễ tin "nhịp đầu là dụ". Nhưng ngay trên bước ngẫu nhiên con số này đã là 80%.
- T8 dùng key máy và lệnh giả định vào đúng mức key, không phải lệnh tác giả chọn. Nó không bác bỏ thói quen thoát sớm như một cách giữ lỗ nhỏ, chỉ nói rằng "chưa chạy" không báo trước hướng đi tiếp.
- Các con số trên đều chưa trừ phí.

## Phần bốn: tác giả kẻ key ở giá nào của cây volume? (22/12/2026)

**Nhận diện (mô tả, không phải phép thử lời lỗ).** Trên livestream, đường tác giả ghi chữ KEYVOLUME (hoặc đường đỏ cùng loại) bắt đầu ngay tại cây nến có cột volume vọt lên.
So giá đường với nến BTCUSDT perp Binance M15 cùng lúc:

| Đường | Cây nến (giờ VN) | Volume | Trùng giá nào |
|---|---|---|---|
| 80.522 | 04/05/26 21:45, xanh | 15,9× | Đỉnh râu (80.528,9) |
| 79.482 | cùng cây | 15,9× | Giá mở, cũng là đáy (79.484,5) |
| 81.622 | 05/05/26 20:00, xanh | 7,6× | Đỉnh râu (81.626,3) |
| 80.750 | 06/05/26 05:30, đỏ | 5,6× | Đáy râu (80.752,8) |
| 80.470 | 08/05/26 19:30, đỏ | 3,2× | Đỉnh râu (80.478,0) |
| 88.191 | 29/12/25 16:30, đỏ | 20,6× | Giá đóng (88.194,0) |
| 71.731 | 04/03/26 16:30, xanh | 4,9× | Giá đóng (71.731,1) |
| 78.702 | 15/05/26 20:45, đỏ | 11,6× | Giá đóng (78.727,8) |
| 78.560 | 17/05/26 17:15, xanh | 4,2× | Đỉnh râu (78.564,3) |
| 64.999 | 15/06/26 04:15, xanh | 17,7× | Đỉnh râu (64.999,9) |
| 76.393 | 21/08/26 18:30, đỏ | 5,0× | Đáy râu (76.393,1) |
| 80.096 | 20/09/26 10:15 (cây thứ ba sau cú 14,6×) | 4,0× | Đáy râu của cả cụm (80.095,9) |
| 84.270 | 21/09/26 15:30, xanh, vẽ ngày 23/09 | 34,2× | Đỉnh râu (84.275,5) |
| 83.501 | cùng cây, vẽ ngày 28/09 | 34,2× | Giá đóng (83.501,5) |
| 84.830 | 23/09/26 21:15, đỏ | 15,7× | Giá mở (84.836,6), cũng là giá đóng cây đỏ 10,8× ngay trước |
| 89.245 | 29/12/25 09:00, xanh | 35,0× | Giá đóng (89.240) |
| 78.012 (ghi Key_MSS) | 03/09/26 14:00, xanh | 3,2× | Giá đóng (78.023) |

14 trong 17 đường nằm ở **cuối cú đẩy** (giá đóng hoặc đầu râu theo hướng chạy); nếu chọn bừa một trong bốn giá thì chỉ kỳ vọng một nửa (p khoảng 0,006). Bot đang kẻ ở **giá mở** (`detectKeyVolumeLevels`, `const price = candles[event].open`).
Cây 21/09 được tác giả kẻ ở đỉnh râu rồi năm ngày sau chuyển về giá đóng, sau khi giá đã phản ứng quanh 83,5k: chỗ kẻ có phần chỉnh theo chuyện đã xảy ra.

**Tác giả nói gì về chỗ kẻ?** Năm câu, không khớp nhau:
- 26/05/2026, `1UwYFGZR01o` [10:15–10:34], có người hỏi thẳng kẻ ở giá đóng hay giá mở: "đóng cửa mở cửa gì cũng được ha. Mình xác định khi [key] là mình sẽ tùy theo cái bói [bối] cảnh… không có một cái công thức nhất định đâu."
- 16/07/2026, short `qfxKZcZnDKI` [00:21]: "Điểm phá vỡ thật không nằm ở đỉnh cũ, nó nằm ngay tại giá mở cửa của cây volume spike này."
- 23/09/2026, `OstjlThSwkM` [59:17]: "Còn nếu mà lấy key từ cái điểm đóng nến này nè."
- 07/10/2026, short `VvdH7gIZqVg` [00:43]: "một cây volume spike nằm ngay điểm đóng nến của cây volume rút dâu lúc nãy… Hai lần tiền lớn có [vol] spike vào cùng một mức giá."
- Bài giảng `C40nDidafRE` [03:30], key M15: "chưa biết lấy râ[u] hay là lấy ha[i]… kệ đi, nó gần là được rồi… cứ lấy đại đi nhiều nó quen rồi."

Câu thứ nhất và câu cuối là hai lần tác giả nói thẳng về chỗ kẻ, và đều khớp với cách vẽ thật (xê dịch theo từng lúc). Vậy giá mở mà bot đang dùng không sai lời tác giả, chỉ khác chỗ tác giả hay đặt bút.

**Bot có thấy cùng cây nến không?** 15 cây nến khác nhau trong bảng: bộ dò của bot nhận ra 11 (cho lệch một nến), 6 cây còn sống sau luật chín và trần 4 key.
Bốn cây bot bỏ sót đều có volume dưới 5× trung vị. Ở những cây cả hai cùng thấy, bot kẻ ở giá mở nên đường nằm cách đường của tác giả cả thân nến
(ví dụ 21/09/26: bot 82.205, tác giả 83.501 rồi 84.275).

**T9 (viết trước khi tính).** BTC M15 2020–2026, nến có volume ≥ 4× trung vị 96 nến trước. Bốn giá: mở, đóng, râu cuối cú đẩy, râu đầu. Lần chạm đầu sau khi giá đã rời mức ≥ 1 ATR(M15×14),
trong 15 ngày kể từ nến đó; kết cục: bật 1 ATR trước khi xuyên 1 ATR (trong nến chạm chỉ tính phần xuyên). Mức giả: cùng cây nến, dời giá mức ± 0,5–3 ATR ngẫu nhiên, cùng luật.
Kết luận "kẻ ở đó tốt hơn" cần p < 0,0125 so với mức giả VÀ hơn giá mở với p < 0,05.

**Đối chứng bổ sung T9 (viết sau khi thấy giá đóng hơn mức giả 3,2 điểm, trước khi tính đối chứng này).** Mức giả nằm sẵn cách giá 0,5–3 ATR nên hay bị chạm ngay lúc nến còn to, còn giá đóng thì phải đi ra rồi quay về.
Vì vậy so thêm với bốn giá y hệt của nến KHÔNG có volume (0,5–1,5× trung vị) trong ±5 ngày quanh từng cây volume, và với nến không volume có cùng thời gian từ lúc sinh tới lúc chạm. Volume chỉ có ý nghĩa nếu cây volume hơn cây thường.

**Kết quả T9** (15.132 cây volume, khoảng 13.300 lần chạm mỗi loại giá):

| Kẻ ở | Cây volume bật | Hơn mức giả dời đi | Cây thường bật | Hơn cây thường |
|---|---|---|---|---|
| Giá mở (bot đang dùng) | 48,2% | +1,8 điểm (p 0,001) | 48,3% | 0,0 điểm (p 0,97) |
| Giá đóng | 49,6% | +3,2 điểm (p < 0,001) | 48,2% | +1,4 điểm (p 0,05) |
| Râu cuối cú đẩy | 45,8% | −0,6 điểm (p 0,21) | 46,8% | −1,0 điểm (p 0,14) |
| Râu đầu | 46,4% | 0,0 điểm (p 0,91) | 47,5% | −1,2 điểm (p 0,07) |

- Theo đúng luật đã viết, giá đóng thắng mức giả và thắng giá mở. Nhưng phần lớn chênh lệch đó cũng có ở nến bất kỳ không volume, nên là hiệu ứng cấu trúc của phép đo.
- Phần riêng của volume ở giá đóng còn +1,4 điểm, đúng ngưỡng nhiễu, và volume càng to không càng mạnh (6–12×: 49,5%; trên 12×: 48,0%). Tương đương khoảng 0,03R mỗi lệnh 1:1 trước phí, nhỏ hơn phí nhiều lần.
- **Không có lý do bằng số để sửa chỗ kẻ key của bot.** Nếu sửa thì chỉ để chart giống cách tác giả vẽ hơn.

## Phần năm: ba ý từ livestream 28/10/2026 (viết TRƯỚC khi tính)

Buổi `LmSGEMAOP1U` YouTube không có phụ đề dùng được, tôi chép lời bằng Whisper. Ba ý kiểm được bằng giá, ngưỡng p < 0,017 mỗi ý (ba phép):

- **T10. "Em entry phát là chạy luôn tại vì em cứ đợi cho nó tích lũy cho đã đi rồi mới coi"** [27, 63–64]. BTC M15 01/2020–12/2026. Vùng = N nến M15 ngay trước nến quét;
  chính N = 32 (8 giờ, "nguyên buổi sáng"), phụ 16 và 64. Độ chặt = bề rộng vùng / (ATR14 × √N), xếp hạng trong 90 ngày trước đó: "tích lũy" là một phần ba chặt nhất, "không tích lũy" là một phần ba rộng nhất.
  Nến quét: râu vượt mép vùng, đóng lại bên trong. Mỗi chiều lấy tối đa một nến trong N/2 nến. Vào ở giá đóng; đo đi đúng 1 ATR trước khi sai 1 ATR.
  Tác giả đúng nếu nhóm tích lũy hơn nhóm không tích lũy (p < 0,017) VÀ tự nó trên 50% (CI không chứa 50%). Phụ: tỉ lệ đạt +1 ATR trong 4 nến; mốc ±3 ATR; vàng 1 năm.
- **T11. "Hơn cái đỉnh này thôi là nó đã hết sóng rồi", phải có nhịp hồi** [41, 44–46]. BTC H1. Đỉnh/đáy = nến cao/thấp nhất trong 5 nến (hai nến mỗi bên, chỉ biết sau hai nến). Sự kiện: nến H1 đầu tiên đóng vượt đỉnh gần nhất
  khi đáy gần nhất cao hơn đáy trước đó (và ngược lại cho chiều giảm). Tác giả đúng nếu giá lùi 1 ATR(H1×14) trước khi đi tiếp 1 ATR trong hơn 50% lần (p < 0,017).
- **T12. "Liên tục đáy cao dần thì rất dễ rớt xuống thang máy"** [41–42; thêm `6ZBtvYgDU84` 97:27]. BTC M15, đỉnh/đáy như trên. Sự kiện: xác nhận đáy thứ tư cao dần liên tiếp mà cả bốn đáy chỉ nâng lên tối đa 4 ATR (bò chậm); đối xứng cho đỉnh thấp dần.
  Tác giả đúng nếu giá đi ngược 3 ATR trước khi đi tiếp 3 ATR trong hơn 50% lần (p < 0,017). Phụ: số nến để rớt 3 ATR so với số nến để đi tiếp 3 ATR.
- Trước khi chạy dữ liệu thật phải chạy hai chuỗi bước ngẫu nhiên: cả ba phép phải ra khoảng 50% / chênh 0.

**Kết quả phần năm** (chạy một lần; hai chuỗi bước ngẫu nhiên trước đó ra 48,6–51,0%, chênh +0,3 và +1,9 điểm, không báo động giả):

| Ý của tác giả | BTC 2020–2026 | Vàng 1 năm | Kết luận |
|---|---|---|---|
| T10. Đợi tích lũy cho đã, quét xong mới vào | sau tích lũy 48,6% đi đúng trước (n = 3.189), không tích lũy 51,1%; chênh −2,5 điểm, CI [−5,4; +0,3], p 0,078 | +4,5 điểm, p 0,30 (n = 338) | Không ủng hộ |
| T10 phụ. "Entry phát là chạy luôn" (đạt +1 ATR trong 4 nến) | 36,5% so với 41,2%; −4,7 điểm, CI [−7,5; −1,8], p 0,002 | +2,6 điểm, p 0,51 | BTC ngược lời tác giả |
| T11. Vượt đỉnh là hết sóng, giá lùi trước | 51,0%, CI [49,3; 52,7], p 0,26 (n = 3.190) | 51,1%, p 0,66 | Không hơn may rủi |
| T12. Đáy cao dần dễ rớt thang máy | 50,8%, CI [49,2; 52,4], p 0,31 (n = 3.766); rớt 3 ATR mất 18 nến, đi tiếp 3 ATR mất 15 nến | 50,9%, p 0,74 | Không thấy, rớt cũng không nhanh hơn |

Giới hạn: đây là bản quy thành luật máy của câu nói. Nó không bác cách tác giả chọn từng trường hợp bằng mắt, chỉ nói rằng riêng câu đó không đủ để làm luật cho bot.

## Phần sáu: hai cách thoát chủ động, thử lên lệnh của bot (viết TRƯỚC khi tính)

Mười luật thoát đã thử ngày 04/10/26 chỉ gồm chốt lời, hoà vốn, bám swing và EMA, chưa có hai cách tác giả nhắc nhiều nhất trên livestream. Ngưỡng p < 0,025 mỗi phép chính.

- **T13. "Nến đóng sai bên thì bỏ luôn, không chờ SL"** (`DLByP7VNtGU` 49:30, `SmE3ca1GSKc` 25:47, `efjTnM82ILU` 00:20, `tvJ3RMFujT4` 13:58). BTC M15 2020–2026, key thô của bot như T8: vào tại key ở lần chạm đầu, SL 1 ATR(M15×14) sau key, TP 3 ATR.
  Sự kiện chính: nến M15 đầu tiên đóng quá key ≥ 0,1 ATR khi chưa chạm SL hay TP (phụ: ≥ 0,5 ATR). So hai lựa chọn trên cùng lệnh: thoát ngay ở giá đóng, hay giữ tới SL/TP (hết 400 nến thì đóng).
  Tác giả đúng nếu giữ tiếp KÉM hơn thoát ngay (trung bình chênh < 0, p < 0,025). Đối chứng: cùng luật trên mức giả (dời key ± 0,5–3 ATR).
- **T14. Áp cho 281 lệnh của bot trong một năm (BTC 199, vàng 82), R thuần.** Hai luật thêm vào cách thoát hiện tại: (a) hết 4 nến M15 mà giá chưa từng đi đúng ≥ 0,5R thì thoát ở giá đóng nến thứ tư;
  (b) nến M15 đóng ngược ≥ 0,5R thì thoát ở giá đóng. Chênh R từng lệnh so với kết quả gốc, CI theo khối tuần. Chỉ đề nghị sửa bot nếu CI không chứa 0 ở BTC và vàng cùng dấu.
- **Kiểm script T13 (trước khi chấm thật).** Bản mô phỏng đầu đi bước quá thô nên "giữ tiếp" luôn lợi 0,05–0,10R (giá nhảy qua SL mà vẫn tính khớp đúng −1R); đã sửa bước nhỏ hơn 60 lần. Sau khi sửa, 15 chuỗi ngẫu nhiên cho lệch trung bình +0,007R,
  độ lệch chuẩn 0,033R, nhưng báo động giả khoảng 10% ở ngưỡng 5%. Vì vậy **ngưỡng T13 siết xuống p < 0,01**.

**Kết quả phần sáu** (chạy một lần, R thuần):

| Phép | BTC | Vàng | Kết luận |
|---|---|---|---|
| T13. Nến đóng quá key thì thoát (n = 1.610 lần, 2020–2026) | thoát ngay được −0,34R; giữ tiếp hơn thoát ngay +0,015R, CI [−0,06; +0,08], p 0,71 | không đủ mẫu | Hai cách ngang nhau; mức giả cũng vậy (−0,04R, p 0,24) |
| T14a. 4 nến không chạy thì thoát | −0,098R/lệnh, CI [−0,22; +0,02]; tổng −19,6R trên 199 lệnh | −0,03R/lệnh; tổng −2,2R trên 82 lệnh | Không thêm vào bot |
| T14b. Nến đóng ngược ≥ 0,5R thì thoát | −0,043R/lệnh, CI [−0,15; +0,05]; tổng −8,5R | +0,06R/lệnh, CI [−0,11; +0,19]; tổng +5,0R | Không thêm vào bot |

Thoát sớm làm mỗi lần thua nhỏ đi nhưng cũng cắt luôn các lệnh thắng cần thời gian, hai phần bù nhau. Tác giả dùng nó để có thêm lượt thử và để tâm lý nhẹ hơn, đó là lý do quản lý vốn chứ không phải lợi thế giá.

## Phần bảy: "nguyên tắc nhai" (viết TRƯỚC khi tính)

`_Niszj08P58` (17/10/2026) [10–13], cũng là chỗ tác giả tự mâu thuẫn ("lần chạm đầu ngon nhất" `anwbwEfZf7E` 09:34, "đợi lần hai" `5AomtF9Aays` 00:43). Ngưỡng p < 0,025 mỗi phép.

- **T15a. Lần chạm 1–2 còn giữ, lần 3–4 thì thủng.** BTC M15 2020–2026, key thô của bot, từ lúc xác nhận tới hết 15 ngày. Giá phải rời key ≥ 1 ATR(M15×14) rồi quay lại thì tính một lần chạm; kết cục mỗi lần: bật 1 ATR hay xuyên 1 ATR trước
  (trong nến chạm chỉ tính phần xuyên). Đếm tới khi bị xuyên. Tác giả đúng nếu tỉ lệ xuyên ở lần ≥ 3 cao hơn lần 1–2 (p < 0,025). Bước ngẫu nhiên thì tỉ lệ này không đổi theo số lần chạm. Đối chứng: mức giả dời ± 0,5–3 ATR.
- **T15b. Đã nhai nhiều thì khi thủng chạy nhanh.** Từ lúc xuyên 1 ATR: đi thêm 2 ATR trước hay quay về key trước (bước ngẫu nhiên: 1/3). Tác giả đúng nếu nhóm thủng ở lần ≥ 3 đi tiếp nhiều hơn nhóm thủng ở lần 1–2 (p < 0,025). Phụ: số nến để đi 2 ATR đó.
- **Kiểm script T15 (trước khi chấm thật).** Bốn chuỗi ngẫu nhiên, tám phép mỗi loại: T15a không báo động giả (p nhỏ nhất 0,098); T15b có một lần p = 0,004, nên **ngưỡng T15b siết xuống p < 0,01**.

**Kết quả T15** (BTC M15 2020–2026, chạy một lần): tỉ lệ thủng ở lần chạm 1/2/3/4/5/6+ là 52/54/57/57/55/64%.
- T15a: lần ≥ 3 thủng 57,2%, lần 1–2 thủng 52,9%; chênh +4,3 điểm, CI [+1,4; +7,3], **p 0,005, đạt**. Nhưng mức giả cũng có +3,1 điểm (CI [−0,2; +6,4], p 0,06).
- T15b: sau khi thủng, đi tiếp 2 ATR: 36,4% (nhai ≥ 3 lần) so với 33,2%; chênh +3,2 điểm, p 0,12, **không đạt**.

**Kiểm lỗi đo bằng nến 1 phút (1 năm, mô tả).** Trên M15, trong nến chạm chỉ đếm được phần xuyên, nên có thể thổi phồng tỉ lệ thủng. Đo lại cùng key, cùng năm bằng M1: BTC lần ≥ 3 thủng 57,9% so với 48,3% (chênh +9,6 điểm, CI [+3,7; +16,0], p 0,001);
mức giả −3,1 điểm (p 0,42). Vàng −4,1 điểm (p 0,39), không thấy. Hiệu ứng ở BTC không phải do lỗi đo.

**T15c, xác nhận trên dữ liệu chưa dùng (viết TRƯỚC khi tải).** Nến M1 BTC 01/2020–11/2025, key thô của bot sinh trong giai đoạn đó, đúng định nghĩa bản M1 ở trên. Coi là xác nhận nếu chênh (lần ≥ 3 trừ lần 1–2) > 0 với p < 0,025.
Coi là riêng của key volume nếu chênh của key lớn hơn chênh của mức giả với p < 0,05. Báo thêm từng năm.

**Kết quả T15c** (M1, 3.111.840 nến không thiếu phút nào, 3.843 key thô):

| | Lần chạm ≥ 3 thủng | Lần 1–2 thủng | Chênh |
|---|---|---|---|
| Key volume | 55,1% | 51,4% | +3,7 điểm, CI [+0,7; +6,8], **p 0,019: xác nhận** |
| Mức giá bất kỳ | 56,5% | 52,4% | +4,1 điểm, CI [+1,0; +7,2], p 0,009 |

Chênh của key trừ chênh của mức giả: −0,4 điểm (CI [−4,6; +3,9], p 0,88). Theo năm, key bị nhai ≥ 3 lần thủng 62/49/60/56/55/48% (2020→2025), không đều.
- **"Nhai nhiều thì thủng" là khẳng định duy nhất của tác giả qua được mọi cửa đã viết trước.** Nhưng nó đúng với mọi mức giá của BTC, không riêng key volume, và chỉ lệch khoảng 4 điểm phần trăm. Vàng 1 năm không thấy.
- Kiểm trên lệnh của bot (mô tả): BTC vào ở key đã chạm 0–2 lần +0,07R/lệnh (102 lệnh), ≥ 3 lần +0,08R/lệnh (73 lệnh); vàng −0,37R (50) và +0,19R (30). **Không có lý do hạ trần 7 lần chạm.** Nhánh của bot không đặt cược "key giữ được" ngay lúc chạm nên hiệu ứng này không chuyển thành lãi.
- Dùng cho trade tay: đừng bắt bật lại ở lần chạm thứ ba trở đi.

## Phần tám: key do tin tạo ra và tuần Fed (viết TRƯỚC khi tính)

Lý do thêm: đọc lại toàn bộ luật về tin thì thấy tác giả nhiều lần chọn cây volume lúc ra tin làm key (`MgK5TMqnpcM` 33:22 "có giá trị rất là lâu… định hình cái trend cho tuần sau"; `Z1-Re38AMcI` 00:00; `ZN3zFnnw_U0` 00:00;
`WfBzATbWoao` 01:02; `d6gIr1hAj5I` 06:49), và dặn sau tin Fed thì "qua tuần sau thị trường nó ổn định trở lại… mới đi chuẩn bài bản" (`MgK5TMqnpcM` 32:19; `c-x0r1OHHT8` 31:43).

- **T16. Cây volume do tin tạo ra làm key tốt hơn cây volume thường.** BTC M15 2020–2026, cây volume như T9 (≥ 4× trung vị 96 nến trước). "Key tin": cây nằm trong 30 phút đầu sau giờ công bố FOMC (14:00 ET), CPI, NFP (08:30 ET); mỗi tin lấy một cây to nhất.
  "Key thường": cây volume cách mọi tin ≥ 12 giờ, bội số volume và biên độ nến (tính bằng ATR) lệch không quá 30%, lấy tối đa 30 cây gần nhất về thời gian, tối thiểu 5 cây.
  Hai mức: giá mở, giá đóng. Lần chạm đầu sau khi giá rời mức ≥ 1 ATR(H1×14), trong 30 ngày. Kết cục: bật 1 ATR(H1) trước khi xuyên 1 ATR(H1); trong nến chạm chỉ tính phần xuyên. So từng key tin với trung bình các key thường ghép cặp, bootstrap theo tin.
  Kết luận "tốt hơn" cần p < 0,025 ở ít nhất một mức. Phụ (chỉ mô tả): đi được 3 ATR trước khi xuyên 1 ATR.
- **T17. Tuần Fed giá quay, tuần sau mới đi thẳng.** BTC H1, tuần từ 00:00 thứ hai tới 00:00 thứ bảy UTC. Độ thẳng = quãng đi ròng chia tổng quãng đường các nến H1. Với mỗi kỳ họp Fed theo lịch (bỏ hai kỳ khẩn cấp 03/2020): D = độ thẳng tuần sau − độ thẳng tuần họp.
  Đối chứng: mọi cặp hai tuần liền nhau mà tuần đầu không có họp. Kết luận "đúng" cần D trung bình lớn hơn đối chứng với p < 0,05 (hoán vị 20.000 lần). Phụ: biên độ thứ hai–ba trước tin, độ thẳng thứ năm–sáu sau tin.
- Lịch CPI 2025 trong bot có bốn ngày tôi ngờ là sai (15/05, 18/06, 13/08, 10/09; theo trí nhớ của tôi là 13/05, 11/06, 12/08, 11/09). Trước khi tính, so volume 08:30 ET của hai ngày để chọn ngày đúng.
- **Kiểm script T16 (trước khi chấm thật).** Lấy cây volume thường giả làm key tin, 240 phép: p < 0,025 xảy ra 3,8%, p < 0,05 xảy ra 7,1%. Hơi dễ báo động giả nên **ngưỡng T16 siết xuống p < 0,015** cho mỗi mức.
- Ngày CPI 2025: volume 08:30 ET của ngày tôi nhớ là 5,9 / 13,2 / 9,3 / 12,8 lần, của ngày trong lịch bot là 3,3 / 1,1 / 0,9 / 21,2 lần. Dùng 13/05, 11/06, 12/08, 11/09 (ngày 10/09 có volume lớn vì trùng tin PPI).
- Có 154 cây volume ≥ 4 lần nằm đúng giờ tin (FOMC 45/55 kỳ, CPI 58/83, NFP 51/83), so với 13.750 cây volume thường.

**Kết quả T16, T17** (chạy một lần):

| Khẳng định | Kết quả | Đọc |
|---|---|---|
| T16 kẻ ở giá mở | key tin bật 42,9% (n = 140), key thường 48,0%; chênh −5,2 điểm, CI [−13,2; +3,1], p 0,23 | Không ủng hộ |
| T16 kẻ ở giá đóng | key tin bật 39,5% (n = 147), key thường 49,1%; chênh −9,6 điểm, CI [−17,6; −1,6], p 0,018 | Không ủng hộ; hơi nghiêng ngược lại nhưng chưa qua ngưỡng 0,015 |
| T16 phụ, đi được 3 ATR | 21,4% so với 24,5% (mở); 21,8% so với 24,5% (đóng) | Không khác |
| T17 tuần sau Fed đi thẳng hơn | độ thẳng tuần họp 0,102, tuần sau 0,102, tuần thường 0,104; chênh 0,000, p 0,99 (55 kỳ họp) | Không ủng hộ |

- Phụ, chỉ mô tả: thứ hai–ba trước tin Fed BTC hẹp hơn tuần khác một chút (0,91 lần), khớp lời "đợi tin". Thứ năm–sáu sau tin thì rộng hơn 1,07 lần và **thẳng hơn** 1,28 lần, ngược lời "còn loạn".
- Theo loại tin, kẻ giá mở: FOMC bật 53% (n = 38), CPI 45% (n = 55), NFP 32% (n = 47); quá ít để kết luận riêng từng loại.
- Nhánh Event Key của bot dùng luật khác (nửa gốc thân nến, đợi nến bật, TP 3R), nên kết quả này không chấm thẳng nhánh đó. Nó chỉ nói tiền đề "cây volume do tin thì key tốt hơn" không có số liệu đỡ.
