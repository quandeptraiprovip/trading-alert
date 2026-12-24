# Lời FX Dream đặt lên bot trend, và tìm thứ không cùng pha BTC

Viết ngày 23/12/2026, TRƯỚC khi tính bất kỳ con số nào ở dưới.

Vì sao làm: bạn nói đúng hai điều. (1) BTC và ETH thường chạy cùng pha, nên thêm ETH chỉ làm êm chứ không phải nguồn lời khác. (2) Các vòng trước đo FX Dream như một hệ ĐẢO CHIỀU tại key. Nhưng trong mục lục 716 luật có cả một lớp luật ĐI THEO TREND (chuỗi nến ngày, SFP thuận trend, phá rồi hồi về cây volume, nhồi sau cấu trúc mới, hợp lưu) chưa từng được đo trên một hệ trend có lời. Vòng này đo đúng lớp đó.

## Dữ liệu

- Nền: lệnh của bot trend C7 (la bàn H1 168/336/224, vào M15 phá 24 nến, SL 2×ATR H1, thoát khi la bàn đổi), pha 0 như bot thật, 10/2020–12/2026.
- **Tập khám phá:** BTC, ETH.
- **Tập xác nhận:** 16 coin khác có nến M15 (BNB XRP ADA SOL DOGE LTC LINK DOT AVAX BCH ETC EOS FIL TRX MATIC LUNA, gồm cả coin đã chết). Chỉ mở ra xem sau khi tập khám phá đã tính xong.
- R sau phí (0,07% mỗi chiều) và funding thật. ATR = ATR14 trên H1.

## Phần A — 14 điều kiện của tác giả, gắn vào lúc bot trend vào lệnh

Mỗi điều kiện có sẵn hướng theo lời tác giả ("có" phải tốt hơn "không"). d = chiều lệnh, i = nến M15 phát tín hiệu, L = mức vừa bị phá (đỉnh/đáy giá đóng 24 nến).

| Mã | Lời tác giả | Định nghĩa "có" |
|---|---|---|
| F1 | mức bị nhai nhiều lần thì thủng | trong 96 nến trước, giá chạm L (sai số 0,1 ATR, giữa hai lần phải rời ≥ 0,5 ATR) ≥ 3 lần |
| F2 | quét một đầu rồi mới chạy đầu kia | trong 96 nến trước, có nến chọc qua cực trị ngược chiều của 96 nến trước nó rồi đóng lại bên trong |
| F3 | tích luỹ chặt rồi mới chạy | biên độ giá đóng 24 nến trước ≤ 1,5 ATR |
| F4 | cây phá phải có volume lớn | volume nến i ≥ 2× trung vị 96 nến trước |
| F5 | đúng giờ | giờ VN lúc nến i đóng thuộc 7–10, 13–16, 19–24 |
| F6 | thứ 3-4-5 mới tốt | theo giờ VN |
| F7 | coin kia cũng phải có tín hiệu | la bàn của BTC (với BTC thì là ETH) cùng chiều d |
| F8 | chuỗi hai nến ngày cùng màu | hai nến ngày UTC đã đóng gần nhất cùng màu với d |
| F9 | hồi nông mới là trend mạnh | trong 96 nến trước: từ cực trị thuận chiều tới điểm hồi sâu nhất sau nó ≤ 2 ATR |
| F10 | hai đỉnh cao hơn, hai đáy cao hơn | hai cặp swing H1 (2 nến mỗi bên) gần nhất đều nâng theo d |
| F11 | bò chậm nhiều râu không phải trend khoẻ | độ thẳng 48 nến H1 (quãng thực / tổng bước) ≥ 0,2 |
| F12 | nhịp đầu là dụ, nhịp hai mới chạy | trong cùng một sóng la bàn, lệnh ngay trước đó đã dính SL |
| F13 | key ở sau lưng đỡ, không có key chặn trước mặt | có key (cây volume ≥ 4× trung vị 96 nến, 15 ngày gần nhất, kẻ ở giá đóng) trong 1 ATR phía sau giá vào VÀ không có key trong 1 ATR phía trước |
| F14 | chọn con mạnh hơn | lãi 7 ngày của coin trừ của BTC (với BTC thì trừ của ETH), nhân d, > 0 |

**Giả thuyết chính (một phép duy nhất): "hợp lưu càng nhiều càng tốt".** Điểm = số điều kiện có. Độ dốc R theo điểm phải > 0.

- Từng điều kiện: chênh R trung bình (có trừ không), bootstrap khối 28 ngày gộp các coin; kèm tỉ lệ lệnh đạt ≥ 5R (đuôi phải là nơi trend kiếm tiền).
- Đậu khám phá: đúng hướng và p một phía < 0,05 ở R hoặc ở tỉ lệ ≥ 5R. Đậu xác nhận: đúng hướng và p < 0,05/số điều kiện mang sang.
- Dùng được cho bot: ngoài hai cửa trên, bỏ lệnh thiếu điều kiện phải hơn bỏ NGẪU NHIÊN cùng số lệnh ở ít nhất 95% số lần gieo.

## Phần B — cách vào, giữ, nhồi của tác giả so với cách bot đang làm

| Mã | Lời tác giả | Luật đo |
|---|---|---|
| E1 | SL dưới đáy gần nhất | như C7 nhưng SL = đáy thấp nhất 24 nến M15 trước (short: đỉnh) thêm 0,1 ATR; tối thiểu 0,2% giá |
| E2 | phá rồi đợi test lại | đặt lệnh chờ ở L sau tín hiệu, hạn 32 nến, huỷ khi la bàn đổi; SL 2 ATR |
| E3 | cây phá có volume lớn, đợi hồi về cây đó, SL ở điểm khởi nguồn nhịp phá | chỉ khi F4 có; lệnh chờ ở giá MỞ của cây phá, hạn 32 nến; SL dưới đáy thấp nhất 24 nến trước thêm 0,1 ATR |
| E4 | SFP thuận trend | trong chiều la bàn: nến M15 chọc qua đáy thấp nhất 24 nến trước rồi đóng lại trên; vào nến kế; SL dưới râu quét thêm 0,1 ATR, tối thiểu 0,2% |
| E5 | key thuận trend | trong chiều la bàn: lệnh chờ tại key (như F13) ở lần giá quay về đầu tiên sau khi đã rời ≥ 1 ATR; SL 1 ATR. Đối chứng: key GIẢ từ nến volume thường |
| E6 | dời SL theo đáy cao dần | như C7, sau khi lệnh đã đi ≥ 1R thì SL kéo theo swing H1 gần nhất đã xác nhận |
| E7 | nhồi khi có cấu trúc mới | như C7, thêm một đơn vị cùng cỡ ở tín hiệu phá kế tiếp nếu giá đã đi ≥ 2 ATR từ lần vào trước, tối đa 3 đơn vị |
| E8 | chuỗi nến ngày là một hệ riêng | hai nến ngày cùng màu thì vào theo ở nến kế; thoát khi râu ngược của nến cùng màu cuối bị phá; SL = chính râu đó lúc vào |

Tất cả giữ tới khi la bàn đổi như C7 (trừ E8). So Sharpe từng cặp với C7 bằng bootstrap khối 28 ngày, từng coin và gộp. Đậu khi hơn C7 ở cả BTC, ETH, gộp hai coin với xác suất ≥ 90%, và gộp tập xác nhận cũng hơn với xác suất ≥ 90%. Lệnh chờ: chỉ tính khớp khi giá đi QUA mức; SL/thoát trong chính nến khớp tính theo hướng xấu.

## Phần C — thứ không cùng pha với BTC

| Mã | Ý | Luật đo |
|---|---|---|
| N0 | BTC và ETH cùng pha tới đâu (mô tả) | tương quan H1, tỉ lệ thời gian hai la bàn cùng chiều, bao nhiêu sóng ≥ 5R có ở cả hai |
| N1 | tác giả: vàng xả rất mạnh một phiên thì gần như luôn bật, altcoin không | vàng ngày 2004–2026: phiên giảm ≥ 3 lần ATR14 ngày (và riêng ≥ 4%); lãi 1/3/5/10 ngày sau so với ngày bất kỳ. Altcoin: cùng luật |
| N2 | tác giả: US100 về hỗ trợ thì mua được, short nguy hiểm | S&P/Nasdaq ngày: đóng ở đáy 5 ngày khi còn trên trung bình 200 ngày thì mua, thoát khi đóng trên trung bình 5 ngày; đối xứng cho short |
| N3 | altcoin mất giá dần so với BTC | mỗi tuần: long BTC, short đều 10 coin thanh khoản nhất lúc đó (gồm coin chết), cùng số tiền hai chân, funding thật; xoay cả 7 ngày trong tuần |
| N4 | ăn funding | mua giao ngay, short perp BTC/ETH: funding thật từng năm |
| N5 | BTC và ETH lệch pha thì con chậm đuổi theo | H1: chênh lãi 24 giờ (ETH trừ beta × BTC, beta 30 ngày) vượt 2 độ lệch chuẩn thì đặt ngược chênh, giữ 24 giờ |

Đậu khi: lời sau phí, dương ở cả hai nửa thời gian, không năm nào chiếm quá nửa lời, tương quan ngày với C7 BTC < 0,3, và ghép vào BTC+ETH làm Sharpe tăng với xác suất ≥ 90%.

## Bổ sung (viết sau khi xong A, B, N0–N5; TRƯỚC khi tính các phép dưới đây)

- **E9, đối chứng "vào bừa thuận la bàn".** Trong lúc la bàn có hướng và đang không có lệnh, mỗi nến M15 vào với xác suất sao cho số lệnh ngang C7; SL 2 ATR, giữ tới khi la bàn đổi, y như C7. Gieo 40 lần. Nếu C7 không hơn nhóm này thì cái kiếm tiền là HƯỚNG + GIỮ, không phải điểm vào.
- **N6, trend chậm trên hàng hoá và chỉ số.** Lý do mở lại: vòng 08/2026 loại vì phải mở sàn thứ hai và lời dồn vào 2025; nay Binance có sẵn hợp đồng XAU, XAG, XPT, XPD, COPPER, CL, BZ, NATGAS, SPY, QQQ, IWM, EWJ, EWY. Dữ liệu ngày Yahoo từ 2000. Luật chuẩn trong sách, không chỉnh: trung bình dấu của lãi 1, 3, 12 tháng; mỗi mã nhắm cùng độ biến động; chỉnh mỗi tuần, trễ một ngày; phí 0,07%/chiều, chiều mua trả thêm 5%/năm.
- **N7, short coin mới niêm yết.** Mọi hợp đồng USDT của tiền số niêm yết từ 10/2020 (gồm coin chết): short ở giá đóng ngày thứ 30 sau niêm yết, long BTC cùng số tiền, giữ 60 ngày; funding thật. Biến thể ghi trước: ngày thứ 7; và có SL khi coin tăng 50%.

Cửa đậu của N6, N7 y như phần C.

## Bổ sung 2 (viết TRƯỚC khi tính): "chỉ đánh thuận trend, ngược trend rất nguy hiểm"

Tác giả dạy câu này nhiều lần (UBFs_U5oDcM 03:30, 2LzmMMupsOw 10:19, mzpbuCfpwIw 05:30, 6iFV6nKzlYk 02:07). Bot FX Dream đang chạy thì vào NGƯỢC la bàn 303 lệnh, thuận chỉ 96. Đo cùng một kiểu vào, cùng SL/TP, chỉ khác thuận hay ngược la bàn:

- **G1.** SFP M15 như E4, SL dưới râu quét (tối thiểu 0,2%), TP 3R. **G2.** Key như E5 (lần quay về đầu tiên), SL 1 ATR, TP 3 ATR. Đo R trước phí. BTC+ETH rồi 16 coin. Đúng nếu thuận hơn ngược với p một phía < 0,05 ở CẢ hai tập.
- **G3.** 162 lần tác giả gọi hướng trên live (nhãn đã khoá 22/12): lãi 72 giờ theo hướng gọi, chia ATR ngày, thuận la bàn so với ngược la bàn.
- Mô tả kèm theo: thuận la bàn mà GIỮ tới khi la bàn đổi so với chốt 3R.

## Bổ sung 3 (viết sau khi thấy BTC, TRƯỚC khi chạy coin khác)

BTC: tín hiệu của bot FX Dream (4 nhánh key volume, đúng bộ máy `key-volume.ts`), chỉ lấy lúc thuận la bàn C7, SL 2 ATR H1, giữ tới khi la bàn đổi: 56 lệnh, +2,48R/lệnh trước phí. Đây là số nhìn thấy sau, 56 lệnh, 4/7 năm dương nên có thể chỉ là may.

- **G5.** Chạy y nguyên bộ máy và luật đó trên ETH và 16 coin xác nhận. Đối chứng: vào bừa thuận la bàn với cùng SL, cùng cách giữ, cùng số lệnh mỗi coin, 200 lần gieo.
- Đúng nếu gộp 17 coin: R trung bình mỗi lệnh hơn đối chứng với p < 0,05, và hơn ở ít nhất 11/17 coin.
- Nếu rớt: tín hiệu FX Dream không thêm gì ngoài việc đi thuận trend.

## Bổ sung 4 (viết TRƯỚC khi tính)

- **N9.** Đối chứng của N7 cho thấy coin CŨ cùng luật cũng lời chút ít (Sharpe 0,51). Nguồn coin mới đang cạn, còn coin cũ có hàng trăm. Luật: đầu mỗi tháng, short đều mọi altcoin niêm yết ≥ 270 ngày có volume ≥ 5 triệu $/ngày, SL khi coin tăng 50%, giữ 60 ngày, long BTC cùng số tiền, funding thật. Cửa đậu như phần C. Đây là biến thể thứ 13 của phần C, nên xác suất hơn phải ≥ 99% mới coi là chắc; 90–99% chỉ là "đáng theo dõi".

## Bổ sung 5 (viết sau khi thấy G2 và các mức giả, TRƯỚC khi tính các phép dưới)

Thấy được: key volume thuận trend giữ giá tốt hơn mức giả lấy ngẫu nhiên cả kỳ (BTC+ETH +0,079R p 0,049; 16 coin +0,067R p 0,007), ngược trend thì tệ hơn; càng nhiều volume càng rõ. Nhưng mức giả trong ±2 ngày quanh cây volume cho kết quả y như key. Giả thuyết: **volume nổ báo LÚC NÀO trend khoẻ, không báo GIÁ NÀO.** Mức giả ±2 ngày có lỗi nhìn trước (gồm cả nến trước khi volume nổ) nên phải làm lại.

- **V0.** Mức giả công bằng: nến volume thường trong 1–192 nến SAU cây volume. Nếu key thật ≈ mức này thì giá kẻ key không quan trọng.
- **V1.** Lệnh C7: trong 192 nến trước có cây volume ≥ 6× trung vị ("mới có volume nổ") so với không có. **V2.** Volume 48 giờ trước chia trung bình 30 ngày > 1 so với ≤ 1. Hướng: có volume phải tốt hơn. BTC+ETH rồi 16 coin; cả hai p < 0,05 mới đậu.
- **V3.** Đo thẳng, không qua luật vào: mọi giờ la bàn có hướng, lãi 24 giờ sau theo hướng la bàn chia ATR H1, nhóm volume 48 giờ > trung bình 30 ngày so với nhóm còn lại.
- Đậu V1 hoặc V2 thì tải ít nhất 25 coin CHƯA TỪNG dùng để xác nhận lần cuối.

## Bổ sung 6: phép quyết định cho "key volume có thật" (viết TRƯỚC khi tải dữ liệu)

V0 cho kết quả lẫn lộn: 16 coin thì key thật hơn mức giả khi thuận trend và kém hơn khi ngược trend; BTC+ETH thì không. Nên cần tập mới hoàn toàn.

- **Tập:** 40 coin chưa từng dùng trong vòng này, lấy theo thứ tự chữ cái trong danh sách coin từng vào nhóm thanh khoản cao, niêm yết trước 2023: 1000SHIB AAVE ALGO ALICE APE APT ARPA ATOM AXS BLZ CHZ COMP DASH DYDX ENS FTM FTT GALA GMT HBAR INJ IOST LINA LPT LRC MANA MASK MTL NEAR NEO OMG OP PEOPLE REEF RUNE RVN SAND STORJ SUSHI SXP.
- **Một phép chính duy nhất, K1:** key = cây M15 có volume ≥ 4× trung vị 96 nến, kẻ ở giá đóng; mức giả = nến volume thường trong 1–192 nến SAU cây đó; chạm lần đầu sau khi rời ≥ 1 ATR H1; +3R nếu đi 3 ATR trước khi ngược 1 ATR, không thì −1R. K1 = (thật − giả khi thuận la bàn) − (thật − giả khi ngược la bàn). Đúng nếu K1 > 0 với p một phía < 0,05, bootstrap khối 28 ngày.
- Phụ: từng nửa riêng. Sau đó gộp 58 coin để ước lượng cỡ hiệu ứng và so với phí.

## Bổ sung 7: kiểm xương sống trên 40 coin chưa từng dùng (viết sau khi K1 rớt, TRƯỚC khi tính)

Dữ liệu 40 coin của Bổ sung 6, cắt bỏ phần giá đứng im sau huỷ niêm yết (từ nến đầu tiên của chuỗi ≥ 96 nến volume 0). Không đổi luật nào của C7.

- **P1.** C7 nguyên bản, mỗi coin cùng một mức rủi ro, sau phí 0,07%/chiều và funding thật. Đậu nếu bootstrap khối 28 ngày cho P(Sharpe ≤ 0) < 5%.
- **P2.** Vào bừa theo hướng la bàn, cùng SL và cách giữ, cùng số lệnh (E9), trên 16 coin và 40 coin. Câu "hướng + giữ lệnh làm ra phần lớn tiền" đúng nếu vào bừa đạt ≥ 70% R/năm của C7 ở CẢ hai tập.
- **P3.** G2 (key thuận trend tốt hơn key ngược trend) trên 40 coin: đúng nếu chênh > 0 với p < 0,05.
- **P4.** Vào muộn: mẫu ở ngày thứ 3–14 của sóng, SL 2 ATR, giữ tới khi la bàn đổi. Trên BTC+ETH đã thấy dương. Đúng nếu trên 16 + 40 coin cũng dương với p < 0,05.

## Bổ sung 8: sáu công thức vào lệnh tác giả lặp nhiều nhất (viết TRƯỚC khi tính)

Nguồn: 292 ví dụ (đã bỏ bản đăng lại) trong 249 short. Tác giả nói rõ chiều trend ở 130 ví dụ: 120 thuận, 10 ngược. Trước đây các công thức này chỉ thử được trên vài chục tới vài trăm lệnh BTC/ETH; bộ 58 coin cho hàng chục nghìn lệnh.

**Chung.** Nến M15. A = ATR H1 của la bàn. Key = volume ≥ 4× trung vị 96 nến, kẻ ở giá đóng, sống 15 ngày. Giá rời ≥ 1A rồi quay lại chạm lần đầu; d = chiều bật khỏi key. Sau khi chạm chờ tối đa 32 nến; đóng cửa xuyên key ≥ 1A thì bỏ (A–E). Vào ở giá mở nến kế. SL ngoài cực trị từ lúc chạm tới lúc vào + 0,05A, tối thiểu 0,2% giá.

- **A. Volume lần hai:** nến volume ≥ 3× trung vị 96, đóng theo chiều d và ở đúng phía key.
- **B. Trap:** có nến đóng cửa xuyên key > 0,1A, rồi nến đóng quay lại đúng phía.
- **C. Order block tại key:** nến đóng vượt đỉnh (đáy) của nến ngược màu gần nhất trong 5 nến; đặt lệnh chờ ở mép gần của nến ngược màu đó, chờ 32 nến; SL ngoài mép xa + 0,05A.
- **D. Hai đỉnh/hai đáy tại key:** cực trị 1, bật ≥ 0,5A, quay lại trong ±0,15A của cực trị 1 và đóng theo chiều d.
- **E. Gãy cấu trúc nhỏ:** đóng cửa vượt pivot M15 (2–2) gần nhất theo chiều d.
- **F. Phá rồi test lại:** đóng xuyên key ≥ 0,5A, trong 96 nến sau quay lại key thì vào theo chiều phá, SL 1A.

**Thoát.** (i) TP 3R/SL; (ii) giữ tới khi la bàn H1 đổi, chỉ cho lệnh thuận trend. Nến khớp mà chạm SL tính là thua.
**Đối chứng.** Cùng công thức tại mức giả: nến volume thường trong 1–192 nến sau key, một mức giả mỗi key.
**Đậu, xét lệnh thuận trend.** (T1) có lãi sau phí 0,14% khứ hồi; (T2) key thật hơn mức giả. Khám phá trên 18 coin với p < 0,05/12, xác nhận trên 40 coin với p < 0,05.
**Kiểm máy đo trước khi đọc số:** chạy trên giá đã lật dấu ngẫu nhiên từng nến (giữ biên độ và volume, xoá hướng); lãi trước phí phải ≈ 0.

## Bổ sung 9: phần vĩ mô, thứ tác giả nói là nguồn lời thật (viết TRƯỚC khi ghép với giá)

Ít nhất 18 buổi nói cùng một ý: kèo 2–5R cộng lại chỉ hòa, phân tích kỹ thuật "giúp cầm hòa thôi", lời thật đến từ kèo dài đi theo vĩ mô (tvJ3RMFujT4 49:28; hf2rIBhFfI4 58:33; EFJa93VaOtU 58:12; b1d06rgc_bI 72:11; 1UwYFGZR01o 38:22; 0YNxVrnuki8 12:43). Chưa vòng nào kiểm phần này.

**Sáu dấu hiệu**, mỗi cái là chiều thay đổi trong 13 tuần (tác giả: "liên tục 2–3 tháng"). Chỉ dùng số đã công bố tại thời điểm đó.

- **M1.** Fed bơm: bảng cân đối WALCL tăng = thuận. Dùng từ thứ Sáu.
- **M2.** Thanh khoản ròng WALCL − TGA − RRP tăng = thuận. Dùng từ thứ Sáu.
- **M3.** Lợi suất 10 năm giảm = thuận. Trễ 1 ngày.
- **M4.** Chênh lợi suất doanh nghiệp Baa so với 10 năm giảm = thuận. Trễ 1 ngày.
- **M5.** Lạm phát CPI 12 tháng thấp hơn 3 tháng trước = thuận. Số tháng m dùng từ ngày 16 tháng m+1.
- **M6.** Đô la (DTWEXBGS) giảm = thuận. Trễ 7 ngày.
- **Điểm** = số dấu hiệu thuận (0–6). ≥ 4 là thuận, ≤ 2 là nghịch, 3 là đứng giữa.

**Phép thử.**

- **V1.** BTC (Coinbase, 12/2014–12/2026), nhịp tuần: lãi tuần kế khi thuận trừ khi nghịch. p một phía bằng dịch vòng chuỗi dấu hiệu ≥ 26 tuần. Đậu khi p < 0,05/7 (sáu dấu hiệu và điểm). Xác nhận ở thời kỳ khác hẳn: Nasdaq-100 từ 2003 tới 11/2014, cùng dấu, p < 0,05.
- **V2.** Lệnh C7 cùng chiều điểm vĩ mô so với ngược chiều. BTC+ETH, rồi 16 + 40 coin; cả hai p < 0,05.
- **V3.** Chỉ khi V2 đậu: C7 chỉ đánh lệnh cùng chiều vĩ mô, so Sharpe với C7.
- **V4.** Chỉ vĩ mô: mua BTC khi thuận, bán khi nghịch, đứng ngoài khi 3 điểm; cân lại mỗi tuần, phí 0,07%/chiều. Đậu khi p dịch vòng < 0,05 và trộn với C7 tốt hơn C7 với xác suất ≥ 90%.
- **M7 (mô tả).** Đồng tiền nào được bơm nhanh hơn thì yếu đi: EURUSD theo Fed so với ECB, USDJPY theo Fed so với BoJ, nhịp tuần, từ 2003.

**Giới hạn biết trước:** 12 năm BTC chỉ có khoảng 48 quý độc lập, nên chỉ thấy được hiệu ứng lớn.

## Bổ sung 10: lãi suất Fed, thứ được nhắc nhiều nhất mà Bổ sung 9 bỏ sót (viết TRƯỚC khi tải dãy lãi suất và trước khi tính)

Đếm lại 515 bản chép lời: "lãi suất" có trong 114 video, "bơm / hút tiền" 100 video, lạm phát 72, lợi suất 62, đô la 50. Sáu dấu hiệu ở Bổ sung 9 không có lãi suất Fed. Lời tác giả: "khi mà tăng lãi suất rồi thị trường nó rất là xấu" (l8h0i_KdQII 52:17); hạ lãi suất thì tài sản "up trend ngắn" (6rIyElPFOiE 12:37); "thị trường nó đang tăng lãi suất giùm Fed luôn rồi" (N04iAOr6Gy4 13:26).

- **M8.** Lãi suất Fed (DFF) thấp hơn 13 tuần trước từ 0,10 điểm trở lên = thuận; cao hơn từ 0,10 điểm trở lên = nghịch; còn lại đứng ngoài. Trễ 2 ngày.
- **M9.** Kỳ vọng lãi suất: lợi suất 2 năm (DGS2) giảm trong 13 tuần = thuận, tăng = nghịch. Trễ 1 ngày.

Cách tính y như V1: BTC 12/2014–12/2026, nhịp tuần, lãi tuần kế khi thuận trừ khi nghịch, p một phía bằng dịch vòng ≥ 26 tuần. **Đậu** khi p < 0,05/9 (bảy phép cũ cộng hai phép này). Xác nhận trên Nasdaq-100 từ 2003 tới 11/2014, cùng dấu, p < 0,05. Mô tả thêm, không dùng để kết luận: ETH, và điểm tám dấu hiệu.

## Không làm

Không đổi ngưỡng ở trên sau khi thấy số. Biến thể nảy ra sau ghi là thăm dò, không dùng để kết luận. Không đổi bot trong vòng này.

---

# KẾT QUẢ (viết sau khi tính xong, 23/12/2026)

Phần luật ở trên giữ nguyên như lúc khoá (SHA-256 bắt đầu bằng `db5d6910`). Mọi R là sau phí 0,07%/chiều và funding thật, trừ chỗ ghi khác. C7 mỗi coin một mức rủi ro.

## Kết luận

1. **BTC và ETH là một kèo.** Chia đôi tiền là cách tốt nhất; không tìm được nguồn khác pha nào đủ tin để đặt tiền.
2. **Câu đáng giá nhất của kênh đã đo và đúng:** kèo ngắn chỉ hòa (thật ra hơi lỗ vì phí), lời nằm ở chỗ giữ lệnh theo sóng lớn. Bot C7 đã làm đúng như vậy; bot FX Dream làm ngược.
3. **Key volume không có lợi thế riêng.** Phép quyết định K1 trên 40 coin chưa từng dùng rớt.
4. **Vĩ mô là phần hứa hẹn nhất nhưng chưa đậu.** Theo dõi, không đặt tiền.
5. **C7 yếu dần khi coin nhỏ dần,** và không đậu trên 40 coin mới. Giữ kỳ vọng thận trọng (lợi thế còn một nửa), không mở rộng rổ.
6. **Không đổi bot.**

## Phần A: 14 điều kiện của tác giả gắn vào lệnh C7 → RỚT

| | Khám phá BTC+ETH (788 lệnh, +0,502R) | Xác nhận 16 coin (6.437 lệnh, +0,254R) |
|---|---|---|
| Hợp lưu (giả thuyết chính) | độ dốc +0,184R mỗi điểm, p 0,030 | **−0,106R mỗi điểm [−0,198; −0,024]: ngược dấu** |
| F7 coin kia cùng chiều | −0,045R, p 0,57 (BTC +0,19, ETH −0,27) | +0,155R, p 0,22 |
| F14 con mạnh hơn | +0,161R, p 0,24 | −0,356R, p 0,92 |
| F4 volume lớn ở cây phá | +0,615R, p 0,027 | −0,002R, p 0,49 |
| F3, F5, F8, F12 (qua cửa khám phá nhờ tỉ lệ ≥5R) | p 0,02–0,04 | p 0,38–0,94 |

Không điều kiện nào qua xác nhận. Riêng F7 trả lời ý "BTC và ETH cùng pha": chờ coin kia cùng chiều không làm lệnh tốt hơn.

## Phần B: cách vào, giữ, nhồi của tác giả so với C7 → không cách nào hơn

Sharpe BTC+ETH / 16 coin; C7 là 1,27 / 0,97. SL dưới đáy gần nhất 1,21 / 0,88. Phá rồi đợi test lại 1,36 / 0,86. Cây phá volume lớn đợi hồi 1,08 / 0,57. SFP thuận trend 0,22 / −0,39. Key thuận trend 0,98 / 0,53. Dời SL theo đáy cao dần 0,54 / 0,18 (tệ nhất trong các cách giữ). Nhồi 1,26 / 0,82. Chuỗi nến ngày 0,40–0,70 / 0,42–0,69.

**E9.** Vào bừa thuận la bàn rồi giữ y như C7: Sharpe giữa 1,17 so với 1,27; C7 hơn 36/40 lần.

## Phần C và bổ sung: thứ không cùng pha BTC

- **N0.** Tương quan giá 0,82–0,84, cùng dấu 82–83% ở mọi khung. BTC có 27 sóng ≥5R, 22 sóng ETH cũng có lệnh ≥3R cùng chiều. Trong 36 kỳ 30 ngày C7 lỗ trên BTC, 25 kỳ lỗ luôn trên ETH. Tương quan lãi lỗ ngày 0,57.
- **N1.** Vàng xả rất mạnh thì bật: không đúng (32 lần, 1–10 ngày sau đều kém ngày thường).
- **N2.** Short chỉ số khi đang trên trung bình 200 ngày rất nguy hiểm: **ĐÚNG** (S&P −0,25R, Nasdaq −0,24R mỗi lệnh, lời 7–8 trong khoảng 40 năm). Mua hồi: gần bằng 0.
- **N3** long BTC short altcoin: loại. **N4** ăn funding: lịch sử 11%/năm, năm gần nhất chỉ 2,4–3,5%. **N5** con chậm đuổi theo: không đúng.
- **N6** trend chậm 13 mã hàng hoá và chỉ số: Sharpe −0,03 cả kỳ; ghép vào kéo 1,27 xuống 1,19.
- **N7** short coin mới niêm yết: 617 lệnh, Sharpe 0,98, tương quan 0,08, ghép 1,27 → 1,52 (94%). Nhưng 365 ngày gần nhất chỉ 0,21, SL trượt thêm 10% là gần hết lời, và số coin mới đang cạn. Chỉ theo dõi.
- **N9** short coin cũ: Sharpe 0,12, loại.

**Chia tiền BTC và ETH** (R/năm · sụt sâu nhất): chỉ BTC 36,4 · 40; chỉ ETH 27,1 · 29; **mỗi mã một nửa 31,8 · 23**; tín hiệu nào tới trước ăn cả 36,7 · 34; cả hai đủ tiền 63,5 · 46.

## Thuận trend và key volume

- **G1** SFP thuận/ngược: không khác. **G3** 162 lần tác giả gọi hướng: thuận hay ngược la bàn không khác. **G5** tín hiệu bot FX Dream thuận la bàn rồi giữ: +0,358R so với vào bừa +0,341R trên 17 coin → rớt; +2,48R trên BTC là may.
- **G2** qua cửa của chính nó (BTC+ETH p 0,006; 16 coin p 0,007) nhưng mức giả trên BTC+ETH cho kết quả y hệt, và **P3 trên 40 coin mới rớt** (+0,015, p 0,33).
- **V0** lẫn lộn; **V1, V2, V3** rớt.
- **K1: +0,019 [−0,036; +0,075], p 0,25 → RỚT.** Gộp 58 coin +0,043, p 0,057. Quy ra tỉ lệ thắng khi thuận trend: key hơn mức thường +0,6 điểm % [−0,2; +1,4]; tính mọi lần chạm (450.357): +0,1 [−0,3; +0,5].

## Xương sống C7 trên coin lạ

| | R/năm mỗi coin | Sharpe | P(không lời) | 365 ngày gần nhất | Vào bừa đạt |
|---|---|---|---|---|---|
| BTC+ETH | 31,8 | 1,27 | 0,3% | +30,6R | 88% |
| 16 coin lớn | 16,4 | 0,97 | 0,9% | −4,2R | 70% |
| **40 coin mới** | **5,1** | **0,41** | **14,7%** | −5,7R | 51% |

**P1 rớt** (cần < 5%). **P2 rớt** (cần ≥ 70% ở cả hai tập): trên coin nhỏ, điểm vào của C7 góp nửa tiền. **P4 rớt** (vào muộn ngày 3–14: 40 coin p 0,42; 56 coin p 0,18).

Thăm dò: xếp hạng volume tại lúc vào lệnh, hạng 1–2 +0,50R/lệnh, 3–40 khoảng +0,20R, 41–80 +0,13R, trên 80 +0,04R. Thêm 8 coin hạng 3–10 vào BTC+ETH: Sharpe 1,23–1,26, không hơn 1,27.

## Sáu công thức vào lệnh hay lặp nhất → không công thức nào đậu T1 hoặc T2

Kiểm máy đo trên giá xoá hướng: ≈ 0. Lệnh thuận trend, sau phí, gộp sáu công thức:

| | Số lượt | Chốt 3R | Giữ tới khi la bàn đổi | Mức giả, cũng giữ |
|---|---|---|---|---|
| BTC+ETH | 17.582 | −0,10 [−0,19; −0,00] | **+0,81 [+0,06; +1,89]** | +1,02 |
| 16 coin lớn | 89.440 | −0,08 [−0,14; −0,02] | **+0,41 [+0,02; +0,86]** | +0,27 |
| 40 coin nhỏ | 222.494 | −0,10 [−0,14; −0,06] | +0,05 [−0,17; +0,32] | +0,23 |

Hai đỉnh/hai đáy qua khám phá (p 0,0013) nhưng rớt xác nhận. Các lượt chồng lên cùng những con sóng nên số lượt lớn không có nghĩa là nhiều bằng chứng độc lập; khoảng trong ngoặc đã tính theo khối thời gian.

C7 trên BTC+ETH: 788 lệnh, thắng 27%; **51 lệnh ≥5R mang +691R, 737 lệnh còn lại −295R.** Chặn trần 3R: −167R. Tín hiệu bot FX Dream trên BTC: 127 thuận la bàn, 439 ngược, 1.024 lúc la bàn đứng ngoài.

## Vĩ mô → chưa đậu, theo dõi

- **V1 rớt.** BTC tuần kế +2,09% khi điểm ≥4, +0,17% khi ≤2, p 0,017 (cần 0,0071). Nasdaq 2003–11/2014 cùng dấu nhưng p 0,34. Từng dấu hiệu: đô la p 0,012, lợi suất 10 năm 0,047, chênh doanh nghiệp 0,116, lạm phát 0,156, thanh khoản ròng 0,407, Fed bơm 0,655.
- **V2 rớt.** C7 cùng chiều/ngược chiều vĩ mô: BTC+ETH +0,82 / +0,10R (p 0,059), 16 coin p 0,53, 40 coin p 0,087.
- **V4 rớt.** Chỉ vĩ mô trên BTC: Sharpe 0,55 (p 0,017), tương quan với C7 +0,20; trộn 1,27 → 1,39 với xác suất hơn 67% (cần 90%). **M7** không có gì.
- **Bổ sung 10, cả hai rớt.** M8 lãi suất Fed: sau khi hạ +0,23%/tuần, sau khi tăng +0,10%/tuần, p 0,51; trên Nasdaq 2003–2014 ngược dấu. M9 lợi suất 2 năm: +1,58% so với +0,73%, p 0,20; Nasdaq p 0,27.
- Mô tả, không dùng để kết luận: ETH chênh +4,75%/tuần (p < 0,001); bền với nhịp nhìn lại 4–26 tuần; bỏ lệnh C7 ngược vĩ mô thì 29,6R/năm, Sharpe 1,43, sụt 16R, nhưng năm 2026 còn 5,8R thay vì 30,6R.
- **Trạng thái 22/12/2026: 2/6 thuận.** Thuận: bảng cân đối Fed 6,75 → 6,75 nghìn tỷ (nhích lên), thanh khoản ròng 5,87 → 5,90. Nghịch: lợi suất 10 năm 4,96 → 5,02, chênh Baa 1,42 → 1,56, CPI 3,40 → 3,68, đô la 118,9 → 125,6. Ngoài sáu dấu hiệu: lãi suất Fed 3,88 → 4,14 và lợi suất 2 năm 4,76 → 4,86, cũng nghịch.

## Sai lệch và chỗ cần nhớ

- Bổ sung 9 ghi "ít nhất 18 buổi" nói lời thật đến từ kèo dài/vĩ mô. Đếm kỹ lại là **15 video**.
- MATIC (04–11/09/2024) và 9 trong 40 coin mới có giá đứng im sau huỷ niêm yết; đã cắt ở mọi phép. Không cắt thì tạo ra lệnh giả tới −11.316R.
- Giá "xoá hướng" phải lật dấu theo phần trăm, không theo log; lật log tạo ra đà tăng giả (+0,12R khi giữ lâu).
- Vòng này thử hơn 60 phép. Các p chưa qua cửa đã ghi trước thì coi là chưa chứng minh, kể cả khi nhỏ hơn 0,05.
