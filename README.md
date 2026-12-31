# VietProcure — Hệ thống Quản trị Thu mua B2B

## 1. Cách chạy nhanh trong VS Code (dành cho máy mới tải về)

**Yêu cầu duy nhất:** Máy có cài **Python 3.9+** (không cần cài Node.js nếu chỉ chạy sử dụng).

1. Mở thư mục dự án bằng **VS Code**.
2. Mở Terminal trong VS Code (**`Ctrl + ~`**) và nhập đúng **1 lệnh**:
   ```bash
   python start.py
   ```
   *(Hoặc nhấn phím tắt **`Ctrl + Shift + B`** trong VS Code).*

Lệnh `python start.py` sẽ tự động:
- Tạo môi trường ảo `backend/.venv` (nếu máy mới chưa có) và cài thư viện cần thiết ở lần chạy đầu tiên.
- Khởi động hệ thống (Backend API + Giao diện Web trên 1 cổng duy nhất `http://127.0.0.1:8000`) và tự mở trình duyệt.

*(Trên macOS/Linux nếu máy dùng lệnh `python3`, chạy `python3 start.py`.)*

---

## 2. Tài khoản Quản trị mặc định

Hệ thống khởi tạo sạch (không có dữ liệu mẫu), chỉ có sẵn tài khoản **Admin**:

| Vai trò | Email | Mật khẩu |
|---|---|---|
| **Admin** | `admin@eprocure.vn` | `Admin@123` |

- Doanh nghiệp **Buyer** và **Supplier** tự đăng ký tài khoản tại trang chủ (`/register/buyer`, `/register/supplier`).
- Đăng nhập **Admin** để duyệt xác minh tài khoản doanh nghiệp trước khi sử dụng chức năng chính.

---

## 3. Chỉnh sửa giao diện Frontend (tùy chọn — cần Node.js 18+)

Chỉ cần khi bạn muốn sửa code React và xem hot-reload:
```bash
cd frontend
npm install
npm run dev
```
Sau khi sửa xong, chạy `npm run build` trong thư mục `frontend/` để cập nhật bản build tĩnh cho `python start.py`.
