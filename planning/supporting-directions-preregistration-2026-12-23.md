# Hướng bổ sung, hỗ trợ cho bot, và cách đo phần "con người" — luật chấm chốt trước khi tính (23/12/2026)

Viết trước khi tính bất kỳ kết quả nào của đợt này. Mới chỉ tải dữ liệu thô, đếm số dòng và xem tên cột. Phần "Kết quả" ở cuối chỉ được thêm, không sửa phần luật.

## Câu hỏi

Người dùng hỏi: còn hướng nghiên cứu nào bổ sung, hỗ trợ được nữa không, vì bot không giả lập được cách đánh của con người (kênh FX Dream là người đánh).

Chia hai nhóm:

- **A. Phần con người:** có đo được không, có thay bằng thứ khác được không.
- **B. Phần hỗ trợ bot:** thứ gì làm Trend C7 (BTC + ETH) tốt hơn hoặc an toàn hơn mà không chỉnh lại luật vào lệnh.

Không làm lại những gì đã rớt: mẫu nến, key volume, open interest quanh key, order block, RSI, 79 luật chỉ báo, đảo chiều, mở rổ coin, vàng, cặp tiền, giờ trong ngày, đặt TP, hòa vốn, vào muộn, lọc vĩ mô, sức mạnh tương đối giữa các coin.

## Cách tính chung

Như đợt kiểm định C7: 01/10/2020 → 21/12/2026, mỗi mã nửa rủi ro, phí taker 0,05% + trượt 0,02% mỗi chiều, funding thật, lãi lỗ ghi theo ngày, đơn vị R. Bootstrap khối 28 ngày. Mốc so là C7 nguyên bản (31,5R/năm, Sharpe 1,26; giai đoạn 2012–11/2019 Sharpe 1,62). "Hơn" cần xác suất bootstrap cặp ≥ 80%.

## A. Phần con người

### A1. Người đang giỏi có giỏi tiếp không

Nếu có thì "đi theo người thật" là hướng thay cho giả lập người.

- Nguồn: hồ sơ lãi lỗ công khai của sàn Hyperliquid. Rút ngẫu nhiên 2.200 tài khoản (hạt 2026) trong 48.603 tài khoản của bảng xếp hạng, chỉ bỏ tài khoản có tổng khối lượng dưới 1 triệu đô. Bảng có cả tài khoản đã cạn tiền, nên lỗi chỉ thấy người sống sót là nhỏ.
- Hai mốc cắt: 23/06/2026 và 23/12/2025. Đủ điều kiện chỉ xét bằng thông tin trước mốc: có lịch sử perp ≥ 182 ngày, ≥ 8 điểm ghi trong 365 ngày trước mốc, giá trị tài khoản perp tại mốc ≥ 1.000 đô.
- Chỉ lấy tài khoản giống người: tổng khối lượng ÷ (giá trị tài khoản trung bình × số ngày) ≤ 10 vòng mỗi ngày. Quay nhanh hơn thế là máy tạo lập thị trường, không theo được.
- Điểm trước mốc = trung bình các bước lãi ÷ độ lệch chuẩn × căn số bước, trong 365 ngày trước mốc. Điểm sau mốc = cùng công thức trong 182 ngày sau mốc.
- **Đạt khi đủ cả ba:** tương quan hạng trước–sau (trung bình hai mốc) dương với p một phía < 5% khi xáo tài khoản; nhóm 20% điểm cao nhất có tỉ lệ lời sau mốc cao hơn phần còn lại ≥ 10 điểm % ở cả hai mốc; lợi suất giữa của nhóm đó sau mốc dương ở cả hai mốc.

### A2. Mắt xem chart đã che tên, ngày, giá có chọn được lệnh không

Đây là cách của Zarattini và Stamatoudis (2024): đưa chart ẩn danh cho người trade xem rồi so phần được chọn với phần bị bỏ. Ở đây người xem là AI, để biết AI có thay được mắt người không.

- **Lệnh FX Dream:** rút ngẫu nhiên 432 trong 1.032 lệnh BTC mà engine sinh ra (09/2020–12/2026). Kết quả tính bằng R trước phí.
- **Lệnh C7:** 432 lệnh BTC và ETH: lấy hết lệnh lời từ 3R trở lên, còn lại rút ngẫu nhiên. Kết quả tính bằng R sau phí, có cân lại theo xác suất rút.
- Mỗi lệnh một chart: khung ngày, H1 (với C7 là H4), M15 có volume, đường vào lệnh, SL và TP. Không ngày, không giá, không tên coin. Chỉ vẽ nến đã đóng trước lúc vào. Một nửa số chart lật ngược trên dưới (đổi luôn chiều lệnh) để không nhận ra đoạn lịch sử quen.
- Mười hai chart một tờ. Người xem xếp hạng từ đáng vào nhất tới đáng bỏ nhất. Sáu chart đầu tính là "vào". Người xem chỉ được mở đúng các tờ ảnh, không biết kết quả, không biết tỉ lệ thắng, không biết cách rút mẫu.
- **FX Dream đạt khi:** R trung bình của phần "vào" hơn phần "bỏ" ≥ 0,2R và p một phía < 5% khi xáo trong từng tờ.
- **C7 đạt khi:** lệnh lời từ 3R nằm ở phần "vào" nhiều hơn một nửa với p một phía < 5%.
- Phụ: hai chart đứng đầu mỗi tờ (khoảng 17%, bằng tỉ lệ chọn trong nghiên cứu gốc); chart lật và không lật; một người xem thứ hai đọc lại 8 tờ để biết hai lần đọc có giống nhau không.
- Biên phát hiện: khoảng 0,3R với FX Dream, khoảng 17 điểm % với lệnh lớn của C7. Nhỏ hơn thì phép này không thấy.

### A3. Cần bao nhiêu lệnh để biết một người có tài

Không phải phép thử, chỉ là phép tính từ độ dao động thật của R: muốn thấy mắt duyệt hơn 0,2 / 0,3 / 0,5R thì cần bao nhiêu lượt chọn, và mất bao lâu nếu chờ lệnh thật.

## B. Phần hỗ trợ bot

### B1. Đặt lệnh chờ trước, không khớp thì vào thị trường

- Vào lệnh: đặt LIMIT post-only ở giá đóng nến tín hiệu, chờ 15 phút trên nến 1 phút. Coi là khớp khi giá đi xuyên qua mức đó ít nhất 0,01%. Không khớp thì vào thị trường ở giá mở của phút thứ 15. Thoát do la bàn đổi chiều làm y vậy. SL vẫn là lệnh thị trường. SL giữ nguyên giá như C7.
- Phí: maker 0,02% không trượt; taker 0,05% + trượt 0,02%.
- **Đạt khi:** lợi hơn C7 ≥ 1R/năm với p bootstrap < 5%, và vẫn dương khi đòi giá xuyên 0,03% mới tính là khớp. Báo thêm chờ 5 và 30 phút, không dùng để chọn.

### B2. La bàn bỏ phiếu ba tốc độ

Đợt trước thấy tốc độ la bàn tốt nhất đảo ngược giữa hai thời kỳ. Bỏ phiếu là bảo hiểm cho việc đó.

- Ba la bàn 84/168/112, 168/336/224, 336/672/448 giờ. V1: chỉ có chiều khi ít nhất hai la bàn cùng chiều và cái thứ ba không ngược. V2: chia ba rủi ro cho ba la bàn.
- **Đạt khi:** Sharpe của thời kỳ kém hơn (2012–2019 và 2020–2026) không thấp hơn của C7, và Sharpe trung bình hai thời kỳ không thấp hơn C7 quá 0,05. Đạt cũng chỉ là "đỡ phụ thuộc may rủi", không phải "lời hơn".

### B3. Đồng hồ sức khỏe: khi nào nên giảm tiền

- H1: lãi C7 365 ngày gần nhất tính trên 16 coin lớn khác. H2: lãi C7 365 ngày gần nhất của chính BTC + ETH. Âm thì chỉ chạy nửa rủi ro cho tới khi dương lại. Tính bằng số liệu tới hết hôm trước.
- **Đạt khi:** Sharpe hơn C7 với xác suất ≥ 80% ở 2020–2026 và không kém hơn ở 2012–2019 (H1 chỉ tính được từ khi có đủ một năm của các coin đó).

### B4. Tiền nhàn rỗi và ăn funding

Chỉ là phép tính, không phải phép thử: mua giao ngay + bán perp BTC, ETH thì nhận bao nhiêu mỗi năm từ funding thật, trừ phí; so với gửi USDT lấy lãi.

### B5. Dữ liệu ngoài giá: nhóm chưa từng thử

Mười năm chart chưa có gì mới, nên thử nguồn khác. Mỗi tín hiệu một chiều ghi trước theo lời đồn phổ biến; dự báo lợi suất BTC ngày kế tiếp trở đi.

| # | Tín hiệu | Chiều theo lời đồn |
|---|---|---|
| 1 | Funding BTC, trung bình 7 ngày | cao thì giảm |
| 2 | Tỉ lệ tài khoản long/short của đám đông trên Binance, trung bình 7 ngày | cao thì giảm |
| 3 | Nhóm tài khoản lớn nghiêng long hơn đám đông, trung bình 7 ngày | cao thì tăng |
| 4 | Giá Coinbase cao hơn Binance, trung bình 7 ngày | cao thì tăng |
| 5 | Fear & Greed, trung bình 7 ngày | cao thì giảm |
| 6 | Biến động ngụ ý (DVOL) cao hơn biến động thật 30 ngày | cao thì tăng |
| 7 | Tổng stablecoin tăng trong 30 ngày | cao thì tăng |
| 8 | MVRV (giá so với giá vốn on-chain) | cao thì giảm |
| 9 | BTC nạp vào sàn trừ rút ra, 7 ngày | cao thì giảm |

- z = lệch so với trung bình 365 ngày trước, chia độ lệch chuẩn, cắt ở ±2. Vị thế = chiều × z ÷ 2 × (20%/năm ÷ biến động 30 ngày, tối đa 2). Tín hiệu 1–4 và 6 dùng số liệu tới hết ngày D và giữ trong ngày D+1. Tín hiệu 5, 7, 8, 9 lùi thêm một ngày cho độ trễ công bố.
- Từ 01/10/2018 hoặc khi đủ 180 ngày lịch sử. Phí 0,07% trên phần vị thế thay đổi; funding thật từ 10/2020.
- **Đạt khi:** p hai phía của Sharpe (bootstrap khối) < 5% sau hiệu chỉnh Holm cho 9 phép, đúng chiều ghi trước, cùng dấu ở hai nửa (trước và sau 01/07/2022), và alpha sau khi trừ BTC và C7 có t ≥ 2.
- Mô tả thêm, không dùng để kết luận: tín hiệu lúc vào lệnh có xếp được lệnh C7 không.
- Biên phát hiện: Sharpe khoảng 1,0 trở lên. Nhỏ hơn thì 8 năm dữ liệu không tách được khỏi may rủi.

### B6. Máy tắt thì mất bao nhiêu

Chỉ đo: mỗi năm một lần bot tắt 1, 3, 7 hoặc 14 ngày vào lúc ngẫu nhiên. Lúc tắt: không vào lệnh, không thoát theo la bàn, SL trên sàn vẫn sống. Báo mức mất trung bình và 5% xấu nhất.

### B7. Giữ BTC giao ngay bên cạnh C7

Chỉ đo tương quan và Sharpe khi ghép hai phần cùng biến động. Không phải lời khuyên mua.

## Đọc kết quả thế nào

Có khoảng 14 phép có thể "đạt". Nếu tất cả đều vô dụng thì trung bình vẫn có gần một phép đạt do may. Phép nào đạt cũng chỉ thành "ứng viên đáng theo dõi", muốn dùng tiền thì phải chạy giấy trước. Phép nào trượt thì ghi là đóng.

## Bổ sung 1 (viết sau khi có số B5, TRƯỚC khi tải và tính phần này)

B5 không có tín hiệu nào qua ngưỡng sau hiệu chỉnh. Ba tín hiệu đúng chiều có p thô dưới 5%: đánh ngược đám đông (2), chênh giá Coinbase (4), BTC rút khỏi sàn (9). Thử lại đúng ba ý đó trên dữ liệu không dính tới chiều của BTC, để biết là thật hay may. Không đổi công thức tín hiệu.

- **R2x, rổ coin (phép chính):** 30 coin = 18 coin lớn đã dùng ở đợt kiểm định C7 (gồm BTC, ETH, coin đã chết) + 12 coin rút ngẫu nhiên từ 40 coin nhỏ (hạt 30). Từ 01/12/2021, cứ 5 ngày cân lại một lần (để thứ trong tuần xoay vòng). Tín hiệu mỗi coin = trung bình ngày của log tỉ lệ tài khoản long/short, chuẩn hóa theo 73 lần đo gần nhất của chính nó (ít nhất 24). Long một phần ba coin có đám đông ít long nhất, short một phần ba nhiều nhất, mỗi coin chia theo nghịch đảo biến động 30 ngày, hai bên bằng tiền. Giữ 5 ngày. Phí 0,07% trên phần thay đổi, funding thật.
- **R2, R4, R9, tỉ giá ETH/BTC:** hiệu tín hiệu của ETH trừ BTC, cùng cách chuẩn hóa 365 ngày, long ETH short BTC hoặc ngược lại, giữ một ngày.
- **Đạt khi:** p một phía theo chiều đã ghi < 5% sau Holm cho 4 phép; riêng R2x cần thêm alpha sau khi trừ hai rổ động lượng 5 ngày và 20 ngày (dựng cùng cách) có t ≥ 2, vì đám đông thường mua khi giá giảm nên đánh ngược đám đông có thể chỉ là đi theo đà.

## Bổ sung 2: luật chấm mắt người, chốt trước khi có lượt bấm nào (23/12/2026, 09:52)

Trang riêng tư "Phòng tập mắt" có 308 tín hiệu FX Dream BTC cách nhau ít nhất bốn ngày, thứ tự xáo với hạt 77. Lúc viết đoạn này kho lưu của trang còn trống.

- Mỗi chart bấm Vào hoặc Bỏ một lần, tính lần bấm đầu tiên. Chấm bằng R trước phí.
- R tính theo đúng luật thoát của engine: chạm +2R chốt nửa và dời SL về giá vào, nửa còn lại bám theo swing M15 tới TP. Đã kiểm cả 308 lệnh: 192 lệnh thua đúng 1R, 57 lệnh tới TP, 59 lệnh chốt nửa rồi thoát sớm, không lệnh nào ngoài ba loại này.
- Lệnh chờ được vẽ tới ngay trước nến khớp. Ngoài đời bot hỏi sớm hơn, nên trang này cho người xem nhiều thông tin hơn lúc duyệt thật một chút.
- Chỉ kết luận ở chart 200 và 308. Mắt "hơn máy" khi phần vào hơn phần bỏ ≥ 0,2R **và** ≥ 1,9 lần sai số.
- Thử bấm ngẫu nhiên 20.000 lần trên đúng 308 chart này: báo nhầm 4–5%. Mắt hơn thật 0,3 / 0,4 / 0,5R thì bắt được 53% / 75% / 91%.
- Nên kén. Cùng một mức tinh mắt, vào 1 trong 5 chart thì phần vào còn dương nhẹ sau phí (+0,05R), vào một nửa thì âm (−0,08R).
- Dùng tiền thật cho FX Dream chỉ khi mắt "hơn máy" và phần vào còn dương sau phí. Nếu không thì giữ `/bias all off`.

## Bổ sung 3: thử lại "đánh ngược đám đông" trên coin khác (viết sau khi có số Bổ sung 1, TRƯỚC khi tải dữ liệu đám đông của các coin này)

Đã thấy trước khi viết: R2x trượt sát nút. p một phía 0,032, sau Holm 0,13, alpha ngoài đà t = 1,9, Sharpe +0,92 sau phí, năm 2025 lỗ 14%. Trên ETH/BTC cùng ý đó không rõ (p 0,23). Thử lại **một lần duy nhất**, trên coin khác và ngày khác, không đổi công thức.

- **R3x:** 70 coin rút ngẫu nhiên (hạt 31) trong các hợp đồng perp USDT của Binance có giá trước 01/01/2025, bỏ 30 coin của R2x, bỏ chỉ số, vàng, cổ phiếu, stablecoin. Gồm cả coin đã chết. Danh sách ghi ở cuối đoạn này.
- Cân lại 5 ngày một lần từ 03/12/2021, lệch pha 2 ngày so với R2x. Giá là nến ngày Binance, funding thật theo ngày.
- Tín hiệu, cách chuẩn hóa, cách chia tiền, phí: y như R2x (73 lần đo gần nhất, ít nhất 24; long một phần ba ít người long nhất, short một phần ba nhiều nhất; nghịch đảo biến động 30 ngày; 0,07% trên phần thay đổi). Bỏ coin nếu giá đứng yên từ ba ngày liền (hợp đồng đã ngừng).
- **Đạt khi đủ cả ba:** p một phía < 5%; alpha sau khi trừ hai rổ đà 5 và 20 ngày (dựng cùng cách, cùng coin) có t ≥ 2; lãi dương ở cả hai nửa, trước và sau 01/08/2024.
- Đạt thì thành ứng viên chạy giấy, chưa dùng tiền. Trượt thì đóng ý này.
- Mô tả thêm, không dùng để kết luận: tương quan với C7, phí gấp đôi, vào trễ một ngày, bỏ 5 ngày lãi nhất, chỉ coin thanh khoản cao, gộp cả hai rổ, có đặt nổi lệnh ở vốn $500 không.
- 70 coin: 1000LUNC PHA BEAMX ME BZRX ZEC AGIX BTT SAND ENJ CATI ACH W AMB BSW ONG RPL MYRO DF SXP AVA BIGTIME 1000WHY MOODENG KLAY DEGO DGB KAS METIS LOOM SYS FLOW DODO DRIFT NEIROETH SUN SFP ALT AKRO CRV LINA BSV MAGIC ACE ATOM RVN OMG VOXEL DIA NULS LQTY DASH VANRY DUSK PONKE AEVO GHST KEEP HNT KDA STMX MEW VIDT IOTA DOGS AXL ID COTI SPELL T 

## Bổ sung 4: hai rổ trung hòa khác, dữ liệu đã có sẵn (viết trước khi tính, 23/12/2026)

Lý do: rổ long một nửa short một nửa là loại duy nhất không chạy cùng pha BTC, và ở vốn $500 vẫn đặt nổi khoảng 92% giá trị rổ. Hai ý sau chưa từng thử trong dự án này.

- **F1, ăn chênh funding giữa các coin:** long một phần ba coin có funding trung bình 7 ngày thấp nhất, short một phần ba cao nhất.
- **F2, tránh coin đang ồn:** ồn = volume trung bình 5 ngày chia volume trung bình 90 ngày trước đó. Long một phần ba yên nhất, short một phần ba ồn nhất.
- Rổ chọn tại từng thời điểm: 50 coin có volume đô la trung bình 30 ngày cao nhất lúc đó, đã có giá ít nhất 100 ngày, gồm coin về sau đã chết; bỏ chỉ số, vàng, cổ phiếu, stablecoin.
- Chia tiền, phí, funding thật: y như R2x. Cân lại 5 ngày một lần. Vì đà coin theo tuần từng chỉ đẹp khi cân lại đúng thứ Hai, kết quả chính là **trung bình cả 5 cách lệch pha**.
- 01/10/2020 → 30/11/2026 (funding của nhiều coin chỉ có tới đó).
- **Đạt khi đủ cả bốn:** p một phía < 5% sau Holm cho 2 phép; alpha sau khi trừ hai rổ đà 5 và 20 ngày có t ≥ 2; dương ở cả hai nửa (trước và sau 01/11/2023); vẫn dương khi phí gấp đôi.
- Đạt thì thành ứng viên chạy giấy. Trượt thì đóng.

## Bổ sung 5: cố đánh đổ F1 (viết sau khi F1 đạt, TRƯỚC khi tính các phép dưới đây)

Đã thấy trước khi viết: F1 p 0,007, Holm 0,014, alpha ngoài đà t 2,75, Sharpe +1,20 và +19,5%/năm sau phí, từng năm từ 2020: +9,6, +60,6, −1,1, +9,2, +22,9, +9,9, +8,7. Năm pha đều dương. F2 trượt, đóng luôn. Hôm nay đã thử hơn 20 phép nên một p 0,007 chưa đủ để tin.

- **K1. Tính tiền cho đúng.** Giữ nguyên số coin trong 5 ngày thay vì coi như cân lại mỗi ngày, và không bỏ các ngày giá nhảy hơn 300% trừ khi là lỗi dữ liệu (soi từng ngày). Đạt: p < 5%. Các phép sau dùng cách tính này.
- **K2. Coin chưa dùng.** Hạng volume 51–100 tại từng thời điểm, cùng công thức. Đạt: p một phía < 5%.
- **K3. Lưới tham số.** Nhìn lại 3/7/14/30 ngày × giữ 1/3/5/10/20 ngày × 30/50/100 coin × chia 3 hoặc 5 phần × trọng số đều hoặc nghịch biến động, tất cả sau phí. Đạt: ≥ 80% số ô dương và Sharpe ở giữa lưới ≥ một nửa của F1.
- **K4. Không nhờ năm 2021.** Từ 01/01/2022: p < 10%; 730 ngày cuối dương.
- **K5. Trượt giá xấu hơn.** Taker 0,05% cộng trượt 0,02% cho hạng 1–10, 0,05% cho 11–30, 0,10% cho 31–50, mỗi chiều. Đạt: p < 5%.
- **K6. Vào trễ một ngày.** Đạt: vẫn dương.
- **K7. Có giúp C7 không.** Ghép F1 với C7 cùng mức dao động, so với C7 một mình. Đạt: Sharpe ghép cao hơn với xác suất ≥ 80%, và nửa sau (từ 01/11/2023) cũng cao hơn.
- **K8. Mô tả:** ngày lỗ nặng nhất, sụt sâu nhất, lãi có dồn vào vài ngày hay vài coin không, vốn $500 đặt được bao nhiêu phần.

Đạt K1, K2, K5, K7 cùng K3, K4 thì gọi là "ứng viên mạnh, đáng viết bản chạy giấy". Trượt K2 hoặc K4 thì chỉ là "đáng theo dõi".


---

# Kết quả (chỉ thêm, phần luật ở trên giữ nguyên)

Mã kiểm của phần luật: bản đầu `26a3ad1fed99…` (09:19 23/12), bản có Bổ sung 1 `b8e1e9ee3c11…` (09:25 23/12), bản có Bổ sung 2 và 3 `560664bf38ab…` (09:53), có Bổ sung 4 `f03f266abff1…` (09:57), có Bổ sung 5 `54f58146f5ce…` (09:58).

## Bảng tổng

| Phép | Kết quả | Đạt? |
|---|---|---|
| A1 người giỏi có giỏi tiếp | tương quan hạng +0,14, p 0,001; nhóm 20% giỏi nhất có lời 44–45% số người, phần còn lại 27–34%; nhưng lợi suất giữa của nhóm giỏi là 0% | Trượt (thiếu điều kiện 3) |
| A2 mắt AI, lệnh FX Dream | phần chọn hơn phần bỏ +0,05R (sai số 0,13), p 0,36 | Trượt |
| A2 mắt AI, lệnh C7 | 56% trong 77 lệnh lớn nằm ở phần chọn, p 0,16; R sau phí phần chọn +0,52, phần bỏ +0,58 | Trượt |
| A3 cần bao nhiêu lượt chọn | hơn 0,5R: 178 lượt; 0,3R: 493; 0,2R: 1.109 | Phép tính |
| B1 lệnh chờ trước | +0,8R/năm, p 0,051; đòi giá xuyên 0,03% thì −0,2R/năm | Trượt |
| B2 la bàn bỏ phiếu | Sharpe 1,71 và 1,32 so với C7 1,62 và 1,26 | Đạt (ngưỡng dễ) |
| B3 giảm tiền sau thời gian thua | kém hơn; lúc "đáng lẽ giảm tiền" lại là lúc lãi nhiều nhất | Trượt, ngược chiều |
| B4 ăn funding, gửi USDT | mỗi thứ khoảng $10–14/năm ở vốn $500 | Phép tính |
| B5 chín nguồn ngoài giá | không tín hiệu nào qua Holm (thấp nhất 0,14) | Trượt cả chín |
| R2, R4, R9 trên ETH/BTC | p 0,23 / 0,89 / 0,81 | Trượt |
| R2x ngược đám đông, rổ 30 coin | Sharpe +0,92, +14%/năm sau phí, p 0,032, Holm 0,13, alpha ngoài đà t 1,9 | Trượt sát nút |
| R3x ngược đám đông, 70 coin khác | Sharpe +0,18, +3%/năm sau phí, p 0,375, alpha ngoài đà t 0,9; nửa sau −3,4%/năm | Trượt, đóng |
| F1 rổ ăn chênh funding giữa các coin | +19,5%/năm sau phí, Sharpe +1,20, Holm 0,014, alpha ngoài đà t 2,75 | Đạt |
| F2 rổ tránh coin đang ồn volume | −11%/năm | Trượt |
| K1–K7 cố đánh đổ F1 | sáu phép qua, **K4 trượt**: từ 2022 còn +9,6%/năm, p 0,155 | Đáng theo dõi |
| B6 máy tắt | 7 ngày mỗi năm mất trung bình 0,1R, xấu 5% mất 3,4R | Mô tả |
| B7 giữ BTC cạnh C7 | tương quan 0,34; Sharpe ghép 1,19–1,29 so với 1,26 | Không thêm gì |

Tổng cộng khoảng 25 phép có thể "đạt". Chỉ hai phép đạt: B2 (ngưỡng dễ, và không hơn trên coin khác) và F1 (trượt khi bỏ năm 2021).

## A. Phần con người

**A2, FX Dream.** 432 chart, 36 tờ, bốn người đọc là AI, không ai biết kết quả. Vào hết: −0,015R mỗi lệnh trước phí. Chọn +0,01R, bỏ −0,04R. Theo hạng 1–3 / 4–6 / 7–9 / 10–12: +0,16 / −0,15 / −0,10 / +0,02, tức không có bậc thang. Từng người đọc: −0,16, +0,11, +0,07, +0,16. Hai chart đứng đầu mỗi tờ: 0,00R. Sau phí hai phần đều khoảng −0,28R. Chart không lật +0,13 (p 0,27), chart lật −0,05.

**A2, C7.** 432 trong 788 lệnh, gồm đủ 77 lệnh lời từ 3R. Bốn người đọc chọn trúng 57%, 59%, 56%, 52% số lệnh lớn. Sức của phép: nếu mắt chọn trúng 65% thì bắt được 80% số lần, 60% thì chỉ 47%. Vậy loại được "mắt AI giỏi", chưa loại được "mắt AI hơn chút ít". Bỏ chart c7_21 số 1 (người đọc nói thoáng thấy quen): vẫn 56%, p 0,17.

**Hai người đọc giống nhau.** Đọc lại 8 tờ: cùng chọn 83% (FX) và 88% (C7), tương quan hạng +0,90 và +0,86. AI đọc chart rất nhất quán. Nhất quán không có nghĩa là đúng.

**Hạn chế phát hiện lúc chạy.** Nhiều chart cùng giai đoạn nên chart sau có thể lộ đoạn sau của chart trước. Chấm lại sau khi bỏ các chart đó: FX còn 347 chart, lệch +0,02R (p 0,43); C7 còn 206 chart, 47% (p 0,61). Kết luận không đổi. Mục lục ghi chú của dự án cũng tự nạp vào phiên của người đọc; nó chỉ có nhận định chung, không có gì nhận ra được chart.

**A3.** Tín hiệu FX Dream trên BTC: 165 mỗi năm, 70% rơi vào 6–24 giờ Việt Nam. Độ dao động 1,34R mỗi lệnh.

| Mắt hơn thật | Lượt chọn cần | Chờ lệnh thật | Ngồi xem chart cũ (15 giây/chart) |
|---|---|---|---|
| 0,5R | 178 | 1,5 năm | 0,7 giờ |
| 0,3R | 493 | 4,3 năm | 2,1 giờ |
| 0,2R | 1.109 | 9,6 năm | 4,6 giờ |

Phí trung bình của lệnh FX Dream là 0,27R (SL giữa 0,62% giá, phí và trượt 0,14% mỗi vòng). SL dưới 0,3% thì phí tới 0,58R, SL trên 1% còn 0,11R; nhóm nào cũng âm sau phí. Nếu chọn một nửa số lệnh thì phần chọn phải hơn phần bỏ khoảng 0,6R mới hòa. Hơn may rủi thôi chưa đủ, phải kén.

**A1.** 2.200 hồ sơ Hyperliquid; tài khoản giống người đủ điều kiện: 213 (mốc 06/2026) và 252 (mốc 12/2025).

- Người giỏi có giữ phong độ một phần: tương quan hạng +0,10 và +0,18. Nhưng chủ yếu là người dở tiếp tục dở.
- Nhóm 20% giỏi nhất: nửa năm sau 44% và 45% số người có lời, lợi suất giữa 0% ở cả hai mốc. Trung bình dương (+31%, +112%) là nhờ vài người thắng rất lớn.
- Cả tập: 36% và 31% có lời, lợi suất giữa −5,5% và −10,6%.
- Đổi ngưỡng lọc máy (3, 10, không lọc): nhóm 20% đầu vẫn chỉ 40–51% có lời, lợi suất giữa từ −2,9% tới 0%. Nhóm 10% đầu khá hơn ở mốc 12/2025 (60% có lời, giữa +4,8%) nhưng không lặp lại ở mốc 06/2026 (48%, 0%).
- Phép này tự kiểm bằng tài khoản giả: không ai có tài thì tương quan +0,01, có tài vừa phải thì +0,16, tài rõ thì +0,40.

Đi theo người giỏi chưa phải lối thay cho mắt mình.

## B. Phần hỗ trợ bot

**B1.** Khớp 96% lệnh vào và 90% lệnh ra trong 15 phút. Mô tả: chờ 5 phút +0,74R/năm, 30 phút +1,10R/năm. Toàn bộ phí và trượt của C7 là 5,4R/năm nên trần lợi ích vốn đã nhỏ.

**B2.** V1 (bỏ phiếu): 805 lệnh, 34,8R/năm, sụt 23,7R; xác suất hơn C7 95% (2012–2019) và 83% (2020–2026); 730 ngày cuối 24,5 so với 23,2R/năm. V2 (chia ba): Sharpe 1,81 / 1,33 nhưng 730 ngày cuối chỉ 17,4. Thử ép: lệch pha nến 15/30/45 phút được 1,11/1,23/1,39 so với C7 1,12/1,29/1,34; đổi bộ tốc độ khác trung bình +0,01 đến +0,11, một bộ −0,07; năm tốc độ +0,14; phí gấp đôi 1,60/1,11 so với 1,50/1,04. Đúng là bảo hiểm, không phải máy in thêm tiền. Làm thêm sau khi thấy B2 đạt, trên coin không dính BTC và ETH: 16 coin lớn Sharpe 0,96 so với C7 0,98 (xác suất hơn 29%); 40 coin nhỏ chia hai nửa 0,44 so với 0,44 và 0,41 so với 0,36 (41% và 91%). Vậy bỏ phiếu không hại nhưng cũng không chắc có lợi. Muốn dùng phải sửa bot và nạp khoảng 1.500 nến H1, nên **chưa đáng làm**.

**B3.** H1 (16 coin lớn): lúc "bật" 22,8R/năm, lúc "tắt" (349 ngày) 55,4R/năm. H2 (của chính nó): 26,7 và 83,7 (68 ngày). Tương quan hạng với 90 ngày kế tiếp −0,07 và −0,31. Vậy mốc "lùi 34R" chỉ là lúc xem lại máy móc có hỏng không, không phải lúc giảm tiền.

**B4.** Funding 365 ngày gần nhất: BTC 3,5%, ETH 2,4% mỗi năm. Binance Simple Earn linh hoạt cho USDT: 4,6% trên 200 đô đầu, 1,6% phần còn lại.

**B5.** Sharpe, p thô, Holm: funding +0,35 / 0,39 / 0,79; ngược đám đông +1,13 / 0,016 / 0,14; tài khoản lớn trừ đám đông +0,90 / 0,056 / 0,27; chênh Coinbase +0,95 / 0,032 / 0,26; Fear & Greed −0,80 (sai chiều) / 0,037 / 0,26; DVOL +0,30 / 0,49 / 0,79; stablecoin +0,69 / 0,090 / 0,27; MVRV −0,80 (sai chiều) / 0,054 / 0,27; rút khỏi sàn +0,78 / 0,039 / 0,26. Hai tín hiệu "mua khi sợ hãi", "mua khi rẻ on-chain" đi ngược lời đồn.

**Bổ sung 1.** ETH/BTC: ngược đám đông Sharpe +0,32 (từ 05/2023), chênh Coinbase −0,48, rút khỏi sàn −0,30. Hai ý sau không lặp lại nên coi như may.

R2x, rổ 30 coin: từ 04/2022, mỗi lần khoảng 27 coin. Từng năm: 2022 +28%, 2023 +10%, 2024 +17%, 2025 −14%, 2026 +25%. Bảng giá M15 của coin nhỏ dừng ở 30/11/2026; dùng bảng giá ngày đủ tới 22/12 thì Sharpe +1,00, p 0,016, Holm vẫn trên 5%. Soi thêm (mô tả): phía long và phía short góp gần bằng nhau, 21 trên 30 coin có lãi, tương quan với C7 0,1 và với BTC 0,0, phí gấp đôi còn Sharpe +0,74, vào trễ một ngày +1,24. Nhưng công thức nhạy với cửa sổ chuẩn hóa: 90 ngày +0,25, 185 ngày +0,34, 365 ngày (bản đã chốt) +1,00, 730 ngày +0,54. Tức là con số đẹp có phần do may.

R3x, 70 coin khác, lệch pha 2 ngày: từ 03/2022, mỗi lần khoảng 39 coin. Từng năm: 2022 +18%, 2023 +2%, 2024 0%, 2025 −15%, 2026 +10%. 37 trên 67 coin có lãi. Phí gấp đôi thì về âm, vào trễ một ngày thì −6%/năm. Kết quả đẹp của rổ đầu không lặp lại, nên coi là may. Đóng ý đánh ngược đám đông.

**B6.** Tắt 1/3/7/14 ngày mỗi năm: mất trung bình 0,0/0,1/0,1/0,5R; xấu 5%: 0,5/1,1/3,4/4,8R. Một lần tắt 7 ngày: 11% khả năng mất hơn 3R, xấu nhất 16,7R. SL trên sàn vẫn sống, bot vào lại ở lần phá kế tiếp.

## C. Rổ trung hòa: thứ duy nhất khác pha BTC

**F1, ăn chênh funding.** Long 16–17 coin có funding thấp nhất, short 16–17 coin cao nhất trong 50 coin thanh khoản nhất lúc đó, cân lại 5 ngày một lần.

| Phép | Kết quả | Qua? |
|---|---|---|
| K1 tính đúng số coin giữ, tính cả ngày nhảy >300% | +19,7%/năm, Sharpe +1,15, p 0,009, alpha t 2,69 | Qua |
| K2 coin hạng 51–100, chưa dùng | +13,5%/năm, Sharpe +0,72, p 0,031 | Qua |
| K3 lưới 240 ô | 235 ô dương; Sharpe giữa lưới 0,72 | Qua |
| K4 từ 2022 | +9,6%/năm, Sharpe +0,61, p 0,155; 730 ngày cuối +13,4%/năm | **Trượt** |
| K5 trượt giá xấu hơn | +17,0%/năm, p 0,022 | Qua |
| K6 vào trễ một ngày | +16,6%/năm | Qua |
| K7 ghép với C7 cùng dao động | Sharpe 1,77 so với 1,26, xác suất hơn 98%; nửa sau 1,15 so với 1,10; từ 2022 là 1,34 so với 1,19 | Qua |

- Từng năm (%): 2020 +8,7 (ba tháng), 2021 +65,3, 2022 +2,3, 2023 +9,0, 2024 +21,9, 2025 +11,5, 2026 +2,8. Phần lớn sức nặng đến từ 2021.
- Từ 2022, giữa lưới 240 ô chỉ còn Sharpe 0,16, tức khoảng +4%/năm; ô F1 đứng hạng 29. Vậy kỳ vọng thật nằm đâu đó giữa +4% và +10% mỗi năm trên số tiền của rổ, tức $20–50/năm ở vốn $500.
- Nguồn lãi: funding +17,4, giá +6,6, phí −4,2 (%/năm). Tương quan với C7 −0,07.
- Xấu nhất: một ngày −4,7%, sụt −31% vốn rổ. Bỏ 10 ngày lãi nhất còn +13%/năm. 218 trên 422 coin có lãi.
- Lỗi dữ liệu đã sửa: mã LIT bị dùng lại cho coin khác ngày 23/12/2025. Các ngày nhảy lớn còn lại là thật và đã tính cả.

Kết luận theo luật đã chốt: **đáng theo dõi, chưa đáng viết bot.** Cần khoảng 34 vị thế cùng lúc. Vốn vài nghìn đô trở lên thì xem lại.
