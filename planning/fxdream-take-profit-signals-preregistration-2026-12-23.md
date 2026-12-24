# Dấu hiệu quay đầu để chốt lời theo FX Dream: luật khoá trước khi tính (23/12/2026)

Câu hỏi của user: "tôi có nhớ tác giả có các video hướng dẫn chốt lời, các dấu hiệu quay đầu -> nên chốt. bạn kiểm tra xem".

## Tác giả dạy gì (đọc phụ đề 601 video, xem 21 khung hình)

Bài riêng về chốt lời: `VDK46L-6Jes` (29/03/2025, Tư Duy Chốt Lãi), `N7f04SjiQCE` (16/10/2025, Giá chạy gần đến TP thì quay đầu), `i75DF3Jg9n0` (10/08/2024, Quản lý lệnh), `RBkUWzoStvg` (11/05/2024, Quản lý lệnh), `KBOXqFtvKXs` (28/06/2025, "đến khi nào mà mình thấy được cái dấu hiệu mà đảo chiều thì mình sẽ chốt", t=257).

| Mã | Dấu hiệu | Nguồn |
|---|---|---|
| D1 | Quét đỉnh/đáy cũ rồi quay lại (trap, stop hunt) | `iJzFJYVH-YU` t=1635, `o4F4AYL3spA` t=33, `TC8Mk2RRAiw` t=3872 |
| D2 | Hai/ba đỉnh (đáy) rồi phá cấu trúc | `5AomtF9Aays` t=133, `SmE3ca1GSKc` t=2676, `i75DF3Jg9n0` t=401 |
| D3 | Nhấn chìm ngược chiều ở cuối cú chạy | `dsWHaE57PS8` t=590 |
| D4 | Cây volume rất lớn ngược chiều | `AItcPohJWn4` t=327 |
| D5 | Chuỗi nến ngược chiều | `ZnEcURXmJIg` t=266 |
| D6 | Quay xe: phá cấu trúc ngược | `KBOXqFtvKXs` t=257, `SmE3ca1GSKc` t=2690 |
| D7 | Giá nhây, không chạy tiếp | `i75DF3Jg9n0` t=367 |
| D8 | Tới cản cũ | `k89cNrKSlk0` t=709, `FjuInT62DDE` t=374, `P6CR7LiplWs` t=329 |
| CT | Cách gộp: chốt nửa ở 2R hoặc khi có dấu hiệu, kéo SL về hòa, phần còn lại ra khi phá cấu trúc | `VDK46L-6Jes` t=292, `SmE3ca1GSKc` t=2676 |

## Định nghĩa (viết cho LONG; SHORT lật ngược; M15; chỉ dùng nến đã đóng)

ATR = trung bình TR 14 nến. "24 giờ" = 96 nến M15.
- **D1**: đỉnh cũ = giá cao nhất của 96 nến trước, bỏ 3 nến gần nhất. Trong 4 nến cuối có nến vượt đỉnh cũ, nến hiện tại đóng lại dưới đỉnh cũ; nếu vượt và quay lại trong cùng một nến thì râu trên ≥ 50% cây.
- **D2**: hai đỉnh cục bộ (rộng 8 nến mỗi bên) cách nhau 6–96 nến, lệch nhau ≤ 2 ATR, là vùng cao nhất 24 giờ, sâu ≥ 2 ATR; nến đầu tiên đóng dưới đáy nằm giữa hai đỉnh.
- **D3**: nến xanh rồi nến đỏ đóng dưới giá mở nến xanh, thân xanh > 30% thân đỏ, thân đỏ ≥ 1 ATR, đỉnh 24 giờ nằm trong 4 nến cuối.
- **D4**: nến đỏ có volume ≥ 4 lần trung vị 96 nến trước.
- **D5**: từ 3 nến đỏ liên tiếp, đóng dưới đáy của nến xanh cuối cùng.
- **D6**: đóng dưới đáy cục bộ gần nhất (rộng 8 nến mỗi bên).
- **D7**: 24 nến (6 giờ) không có mức lời mới.
- **D8**: chạm đỉnh cục bộ H4 (rộng 3 nến mỗi bên) hình thành trong 60 ngày trước lúc vào, chưa bị đóng vượt, gần nhất và cách giá vào ≥ 1R.
Độ rộng 8 nến được chọn vì bắt đúng chỗ tác giả chốt trong 4 ví dụ BTC (04/2025, 06/2025, 03/2026, 05/2026), trước khi tính bất kỳ lời lỗ nào.

Chỉ xét khi lệnh đang lời ≥ 1R tính theo giá đóng. Có dấu hiệu thì ra ở giá mở nến kế tiếp.

## Phép thử

**E1. Dấu hiệu có thật sự báo quay đầu không?** Lệnh C7 của BTC+ETH 2014–08/2026 theo cách thoát hiện tại. Ở lần đầu mỗi dấu hiệu xuất hiện trong mỗi lệnh: từ giá mở nến kế, giá đi ngược 1R trước hay đi tiếp 1R trước (tối đa 30 ngày). So với 2.000 lượt bốc ngẫu nhiên: cùng mức lời (1–2, 2–4, 4–8, trên 8R), chọn đều theo lệnh rồi chọn đều một nến trong lệnh. Làm cho M15 và H1 (cùng số nến), 8 dấu hiệu × 2 khung, Holm. Xác nhận trên 56 coin khác.

**E2. Chốt theo dấu hiệu thì bot lời hay lỗ?** Chạy lại cả bot (kể cả vào lại sau khi chốt), sau phí và funding: chốt hết, chốt nửa, và CT. So với hiện tại: R mỗi năm, Sharpe, tháng dương, chuỗi thua, đợt sụt, cả hai nửa thời gian (trước và sau 10/2020). Kiểm bằng bốc lại khối 28 ngày trên chênh lệch Sharpe, Holm.

**E3. Bot FX Dream.** 1.000 tín hiệu BTC (10/2020–12/2026), nền là cách bot đang giữ lệnh: chốt nửa ở 2R, SL về giá vào, TP của bot. Thêm: gặp dấu hiệu khi lời ≥ 1R thì chốt hết phần còn lại. Trước và sau phí.

**E4. Lệnh của chính kênh.** 145 lệnh kênh đăng, tính từ lúc đăng: giữ tới SL/TP trên ảnh so với chốt hết khi gặp dấu hiệu đầu tiên. Mô tả.

## Cách kết luận

- Một dấu hiệu "đúng là báo quay đầu" khi tỉ lệ đi ngược trước cao hơn nhóm ngẫu nhiên với p sau Holm < 0,05 và cùng chiều trên 56 coin.
- Một cách chốt "đáng cài cho C7" khi Sharpe cao hơn ở cả hai nửa, p sau Holm < 0,05, và R mỗi năm chia cho đợt sụt không thấp hơn hiện tại.
- Với FX Dream: đáng cài khi R mỗi lệnh sau phí tăng với p sau Holm < 0,05 và tăng ở cả hai nửa. Chỉ nói "cứu được bot" nếu sau phí thành dương.
- Không đạt thì ghi là không đạt, kể cả khi vài ví dụ trông rất đẹp. Không tự sửa bot.

---

# KẾT QUẢ (chạy sau khi khoá phần trên, SHA-256 `22f9ff26…5f0cb2`)

**Kết luận: KHÔNG ĐẠT ở cả bốn phép.** Dấu hiệu có thật trong video, nhưng gặp dấu hiệu thì giá quay đầu không nhiều hơn khi bốc đại một nến. Không có gì đáng cài cho C7 hay FX Dream.

## Sai lệch so với bản khoá (phải đọc)

Nhóm so sánh của E1 ghi trong bản khoá ("chọn đều theo lệnh rồi chọn đều một nến trong lệnh") **bị sai**: nó cho các lệnh chết sớm quá nhiều trọng lượng, tức là nhìn trước tương lai. Tôi phát hiện sau khi thấy cả 8 dấu hiệu cùng ra p = 1,0. Kiểm trên giá ngẫu nhiên (đảo dấu từng nến BTC/ETH, 48 bộ), nơi đáp án phải là 50%: chọn đều theo lệnh rồi đều theo nến ra 71,7% (chưa ghép theo mức lời). Đã thay bằng nhóm không nhìn trước: ở mỗi nến đủ điều kiện, dấu hiệu giả nổ với xác suất cố định theo mức lời, khớp tần suất dấu hiệu thật, lấy lần nổ đầu. Nhóm mới ra 49,3–50,0% trên giá ngẫu nhiên. Cả nhóm cũ lẫn nhóm mới đều cho cùng kết luận: không dấu hiệu nào đạt.

## E1. Tỉ lệ quay đầu 1R trước khi đi tiếp 1R (nhóm so sánh mới)

| Dấu hiệu, M15 | Số lần | BTC+ETH | Bốc đại | p | 56 coin | Bốc đại |
|---|---|---|---|---|---|---|
| D1 quét đỉnh cũ | 468 | 42,2% | 44,6% | 0,91 | 49,8% | 48,9% |
| D2 hai đỉnh | 287 | 46,7% | 47,2% | 0,58 | 50,1% | 50,1% |
| D3 nhấn chìm | 241 | 49,8% | 47,4% | 0,20 | 49,9% | 50,5% |
| D4 volume ngược | 474 | 43,7% | 45,0% | 0,77 | 47,7% | 49,3% |
| D5 chuỗi nến | 477 | 43,4% | 44,5% | 0,75 | 48,1% | 49,0% |
| D6 phá cấu trúc | 364 | 47,0% | 46,6% | 0,44 | 49,4% | 49,9% |
| D7 nhây | 483 | 47,5% | 44,7% | 0,07 | 49,6% | 49,1% |
| D8 cản cũ | 359 | 41,7% | 46,6% | 0,98 | 49,4% | 49,4% |

H1: cả 8 cũng không đạt (p nhỏ nhất 0,20). Holm = 1,00 cho mọi dòng. Sau dấu hiệu, để bot giữ tiếp thì trung bình còn thêm khoảng 2R mỗi lệnh. Thử cú quay đầu 0,5R và 2R: vẫn không đạt. Trên 56 coin, D1 nhích hơn bốc đại 1–2 điểm phần trăm, nhưng ở BTC/ETH thì ngược lại.

## E2. Chạy lại cả bot C7, BTC+ETH 2014–08/2026, sau phí và funding

| Cách chốt | R/năm | Sharpe | Tháng dương | Thua liền dài nhất | Đợt sụt |
|---|---|---|---|---|---|
| Hiện tại | +77,9 | 1,20 | 55% | 25 | 37R |
| Chốt nửa khi có dấu hiệu (8 kiểu, M15) | +45…+60 | 1,30–1,47 | 59–62% | 15–21 | 21–38R |
| Chốt nửa ở nến bốc đại cùng tần suất | +46…+58 | 1,35–1,43 | 59–60% | 15–22 | 26–32R |
| Chốt hết khi có dấu hiệu (8 kiểu, M15) | +25…+69 | 0,85–1,48 | 51–60% | 17–25 | 32–59R |
| CT, công thức gộp của tác giả, M15 / H1 | +20 / +34 | 0,83 / 1,14 | 51 / 55% | 17 / 15 | 47 / 31R |

32 cách thử, p sau Holm nhỏ nhất 0,28. Không cách nào đạt. Đối chứng thêm sau khi khoá: 30 cách (nửa/hết, M15/H1) so với chốt ở nến bốc đại cùng tần suất, 240 lượt mỗi cách; chỉ 1/30 có p < 0,05 (đúng mức may rủi). Nghĩa là phần êm hơn đến từ việc chốt nửa, không đến từ dấu hiệu.

## E3. Bot FX Dream, 1.000 tín hiệu BTC

Dựng lại cách giữ lệnh khớp bản gốc 1.000/1.000. Hiện tại: −0,035R/lệnh trước phí, −0,298R sau phí. Thêm luật chốt theo từng dấu hiệu: −0,284 tới −0,311R sau phí. Gộp mọi dấu hiệu: −0,290R. p sau Holm nhỏ nhất 0,95. Không cứu được bot.

## E4. 145 lệnh kênh đăng, tính từ lúc đăng (mô tả)

| | Lệnh thắng | Tổng |
|---|---|---|
| Giữ tới SL/TP trên ảnh | 32% | +429R |
| Chốt hết ở dấu hiệu đầu tiên | 76% | +446R |

Chênh +0,12R/lệnh, khoảng 90% từ −0,92 tới +1,11: không phân biệt được với 0. Lúc đăng các lệnh này đã lời sẵn trung bình khoảng 3R; tính từ lúc đăng thì +0,03R/lệnh. Vậy dấu hiệu làm số lệnh thắng tăng hẳn mà tiền không đổi.

## Kiểm tra

- Máy tính (C) khớp bản viết lại độc lập bằng Python 18/18 cấu hình × đồng, so từng lệnh; tắt dấu hiệu thì khớp máy cũ 1.261/1.261 lệnh.
- Luật nhận dấu hiệu nổ quanh chỗ tác giả chốt trong 4 ví dụ BTC. Đó là ví dụ tác giả chọn sau khi biết kết quả.
- Giới hạn: đây là luật viết từ lời tác giả, chưa phải con mắt tác giả. E3 không tính việc chốt sớm thì có chỗ nhận lệnh khác.
