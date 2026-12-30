# Yagami Franchise Investment Deck

Ứng dụng web nội bộ (Next.js App Router + TypeScript strict + Tailwind CSS + Recharts) phục vụ **kêu gọi vốn đầu tư mở chi nhánh Yagami & Chiba**, đối chiếu trực tiếp dữ liệu nhập hàng thực tế từ **KiotViet API** (`tongkhoyagami`, gồm cả `Tổng kho YAGAMI` và `KHO YAGAMI BÌNH DƯƠNG`) với dữ liệu doanh thu bán lẻ 6 tháng (`T6/2026` – `T11/2026`).

## Tính năng chính

1. **Tổng quan & Bằng chứng thực tế (Executive Pitch):**
   - Đối chiếu Doanh thu bán lẻ CSV với Tiền nhập hàng ròng KiotViet (đã loại bỏ hóa đơn đã hủy `status = 2` và khấu trừ phiếu trả hàng `returns`).
   - Phân tách cơ cấu 11 nhóm hàng nhập kho (tách riêng nhóm `VẬT DỤNG` khỏi nguyên vật liệu F&B) và tỷ trọng 2 kho phân phối.
   - Bảng 5 thang phân vị hiệu suất thực tế (`P25`, `Trung vị P50`, `Trung bình`, `P75`, `P90`).

2. **Dự toán Đầu tư & Mô phỏng Sinh lời 1 Chi nhánh Mới (Interactive P&L & Cashflow):**
   - Hỗ trợ nạp nhanh kịch bản chuẩn chuỗi hoặc **mô phỏng trực tiếp theo bất kỳ chi nhánh thật nào đang hoạt động**.
   - Tùy chỉnh chi tiết Vốn đầu tư ban đầu (CAPEX — tách bạch tài sản khấu hao với tiền cọc & vốn lưu động), Giá vốn KiotViet, Hàng tươi sống mua ngoài, Phí quản lý thương hiệu (`1%`–`2%`) và Chi phí vận hành (OPEX).
   - Biểu đồ dòng tiền tích lũy 24 tháng (có tính giai đoạn chạy đà ban đầu) chỉ rõ mốc hoàn vốn (Payback Period), báo cáo P&L tháng/năm và ma trận phân tích độ nhạy rủi ro (Stress Test 5×3).

3. **Bảng đối chiếu từng chi nhánh & Soi hóa đơn gốc KiotViet:**
   - Biểu đồ phân tán tương quan Doanh thu vs Tiền nhập hàng toàn mạng.
   - Lọc theo Kho, Thương hiệu (`Yagami` / `Chiba`), Tier (`S`, `A`, `B`, `C`), tìm kiếm và mở Drawer xem danh sách hóa đơn xuất hàng KiotViet thực tế từng chi nhánh.

4. **Minh bạch & Kiểm toán dữ liệu:**
   - Tự động cảnh báo các bản ghi bất thường (doanh số trùng lặp T10–T11, chi nhánh khai trương nhập tồn kho đợt đầu).
   - Tách rõ khách hàng KiotViet ngoài bảng CSV (kho trung chuyển, thương hiệu khác) để không làm sai lệch tỷ lệ COGS.

## Cài đặt & Chạy trên Local

```bash
# 1. Cài đặt gói phụ thuộc
npm install

# 2. Kiểm tra file .env.local đã có cấu hình KiotViet API
# (Tham khảo .env.example)

# 3. Chạy ứng dụng ở chế độ local dev
npm run dev
```

Mở trình duyệt tại: `http://localhost:3000`

## Kiểm thử

```bash
# Chạy Jest unit tests
npm test

# Kiểm tra TypeScript strict
npx tsc --noEmit

# Build production
npm run build
```

## API Endpoints

- `GET /api/analytics?warehouse=all|385885|421136&brand=all|Yagami|Chiba`  
  Trả về toàn bộ số liệu đối chiếu, phân vị benchmark, cơ cấu nhóm hàng và danh sách chi nhánh.
- `GET /api/branches/[code]?warehouse=all|385885|421136`  
  Trả về thông tin đối chiếu 6 tháng và danh sách hóa đơn / phiếu trả hàng KiotViet của 1 chi nhánh (ví dụ `/api/branches/YGM-200`).
- `POST /api/kiotviet/sync`  
  Đồng bộ mới nhất dữ liệu khách hàng, hóa đơn và phiếu trả hàng từ KiotViet API (server-side, không lộ secret ra trình duyệt) và cập nhật `data/kiotviet-cache.json`.
