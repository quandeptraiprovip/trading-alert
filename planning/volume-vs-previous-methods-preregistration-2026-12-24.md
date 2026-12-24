# Cách trade theo volume so với các cách trước (chốt TRƯỚC khi tính, 24/12/2026)
User: "So sánh với các phương pháp trước thử xem, có cải thiện gì không".
**Cách volume (một luật, không quét):** H1 có rv ≥ 2,5 và thân ≥ 1 ATR → vào giá mở nến kế theo hướng nến, SL 2×ATR_H1 (như C7), không TP, thoát sau 24 nến H1; đang có lệnh thì bỏ tín hiệu mới. BTC+ETH mỗi mã nửa rủi ro (như C7), và vàng (Dukascopy, rv quy thứ hạng). SL khớp giá mở nếu nhảy qua. Phí 0,14% khứ hồi; vàng tính thêm 0,03%. Chưa trừ funding (nói rõ).
**So:** C7 BTC+ETH đang có (chuỗi ngày đã lưu), FX Dream BTC (−24R/năm sau phí, đã đo), giữ SPY/QQQ (đã đo). Cùng đoạn: 10/2020 tới hết chuỗi C7 (8/2026); vàng tới 7/2026.
**Thước:** R/năm, Sharpe ngày, lùi sâu nhất, tháng dương, tương quan với C7, phần lời còn lại khi bỏ 5% lệnh tốt nhất.
**Cải thiện C7 khi:** ghép vào C7 (dao động phần mới = 0,25 và 0,5 dao động C7, rồi co về bằng C7) có Sharpe cao hơn C7 với xác suất bốc khối 28 ngày ≥ 90% ở cỡ 0,5 và dương ở cả hai nửa. Phép chính: volume BTC+ETH; volume vàng phí 0,14%. Vàng phí 0,03% chỉ tham khảo.

## Kết quả (SHA-256 lúc khoá: 293b92b1f05ab08c436be727c862b269372b541237559e9accfeae1464fb66ef)
10/2020–8/2026, tổng rủi ro 1R mỗi lần (BTC+ETH mỗi mã nửa R). Chuỗi C7 lưu ở cỡ 1R mỗi mã nên số R của C7 đã chia đôi. Volume chưa trừ funding.
| Cách | R/năm | Sharpe | Lùi sâu nhất | Tháng dương |
|---|---|---|---|---|
| C7 BTC+ETH | +34 | 1,33 | 23R | 54% |
| Volume BTC+ETH | +11 | 0,57 | 36R | 58% |
| Volume vàng, phí 0,14% | −6 | −0,36 | 77R | 44% |
| Volume vàng, phí 0,03% (tham khảo) | +11 | 0,64 | 21R | 54% |
Volume BTC+ETH bỏ 5% lệnh tốt nhất: −34R/năm; tương quan C7 +0,43. Vàng 2006–2026: phí 0,14% −6,7R/năm lùi 183R; phí 0,03% +9,9R/năm.
Ghép vào C7 (cùng dao động): BTC+ETH cỡ 0,25/0,5 Sharpe 1,33 → 1,30/1,25 (P hơn 0,30/0,22) RỚT; vàng 0,14% 1,23 → 1,12/0,96 (P 0,11/0,05) RỚT; vàng 0,03% 1,23 → 1,36/1,41 (P 0,93/0,87) tham khảo, dưới mức 0,90 ở cỡ chính, chưa tính phí qua đêm.
Kết luận: không cải thiện C7. Hơn FX Dream (BTC −24R/năm) vì lệnh theo volume đi CÙNG hướng nến.
