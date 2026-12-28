# NetSuite Supporter

Công cụ hỗ trợ lập trình và vận hành NetSuite, phát triển từ extension "NetSuite Dev Helper" 1.3.0. Chỉ đọc NetSuite: không
`setValue`, không `save`; nút duy nhất tool tự bấm là nút chuyển trang của danh sách.

## Bật lần đầu (quản trị viên)

1. Chạy migration mới bằng Supabase CLI (đăng nhập, link và trường hợp đã từng dùng SQL Editor: xem [SUPABASE.md](SUPABASE.md)):

   ```bash
   npx supabase@3 db push --remote
   ```

2. Đặt mình làm quản trị viên, chạy một lần (thay email):

   ```bash
   npx supabase@3 db query --remote "insert into identity.user_roles (user_id, role_key) select id, 'admin' from auth.users where email = 'EMAIL_CUA_BAN' on conflict do nothing returning role_key"
   ```

3. Deploy app. Nếu địa chỉ app không phải `https://bjt-flashcard.vercel.app`, đặt biến `NS_APP_ORIGIN` trên Vercel trước khi build.
4. Vào **Công cụ → NetSuite Supporter → Gửi yêu cầu** (quản trị viên được duyệt ngay) rồi làm theo các bước cài đặt trên trang.

Duyệt, thu hồi và đổi giới hạn thiết bị của người khác: **Công cụ → NetSuite Supporter → Duyệt tài khoản** (`/cong-cu/quan-ly`).
Mặc định 2 thiết bị mỗi người; để trống ô số thiết bị là không giới hạn.

## Code nằm ở đâu

| Phần | Thư mục | Ai xem được khi chạy |
|---|---|---|
| Vỏ: công tắc, khung hiển thị, thao tác thô với tab | `netsuite-supporter/extension/` | Người có file cài |
| Giao diện, đọc trang NetSuite, chuyển trang | `netsuite-supporter/client/` | Người đã được duyệt (bản đã nén, đổi tên biến) |
| Từ điển, gợi ý, sinh / phân tích code, tính bước nghiệp vụ | `src/lib/ns/` | Không ai, chỉ thấy kết quả |

`npm run ns:build` đóng gói vào `netsuite-supporter/dist/` (không commit); `npm run dev` và `npm run build` tự chạy lệnh này.
Sửa `client/` hoặc `src/lib/ns/` rồi deploy là mọi người có bản mới. Chỉ khi sửa `extension/` mới phải phát lại file cài
(nhớ tăng `version` trong `manifest.json`).

## Luồng quyền

1. Bật công tắc → `ns_pair_device` kiểm tra tài khoản đã duyệt và còn chỗ thiết bị → trả mã thiết bị (hạn 30 ngày, database chỉ lưu bản băm).
2. Extension giữ mã, nhúng `/ns-panel` (trang trống). Trang này gửi mã lên `/api/ns/app` để lấy giao diện.
3. Mọi API `/api/ns/*` gọi `ns_check_token` ở từng lần. Phần đọc trang NetSuite hỏi lại máy chủ nếu lần xác nhận gần nhất đã quá 1 phút.
4. Thu hồi, gỡ thiết bị, tắt công tắc hoặc đăng xuất LeoEdu: mã hết hiệu lực.

Code tải từ máy chủ chạy bằng `chrome.userScripts`, nên cần "Allow User Scripts" và không phù hợp để đưa lên Chrome Web Store.

## Dữ liệu

- Tên khách, số đơn, tên/mã hàng, ngày của đơn được thay bằng ký hiệu trước khi gửi lên máy chủ và ghép lại trong trình duyệt.
- Máy chủ nhận để xử lý, không lưu: field ID, nhãn, loại record, ID nội bộ, số lượng, trạng thái chứng từ, code dán vào ô phân tích.
- Database lưu: trạng thái duyệt, lời nhắn, thiết bị (tên trình duyệt, lần dùng cuối).

## Chưa kiểm thử

Mới thử trên trang NetSuite giả lập với Chrome. Chưa thử trên NetSuite thật, Edge, chế độ Popup và tab F12.
