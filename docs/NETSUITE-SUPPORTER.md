# NetSuite Supporter

Công cụ hỗ trợ lập trình và vận hành NetSuite, phát triển từ extension "NetSuite Dev Helper" 1.3.0. Chỉ đọc NetSuite: không
`setValue`, không `save`; nút duy nhất tool tự bấm là nút chuyển trang của danh sách.

## Bật lần đầu (quản trị viên)

1. Chạy các migration mới (`…_netsuite_supporter`, `…_netsuite_history`, `…_netsuite_projects`, `…_netsuite_script_actions`) bằng Supabase CLI (đăng nhập, link và trường hợp đã từng dùng SQL Editor: xem [SUPABASE.md](SUPABASE.md)):

   ```bash
   npx supabase@3 db push --remote
   ```

2. Đặt mình làm quản trị viên, chạy một lần (thay email):

   ```bash
   npx supabase@3 db query --remote "insert into identity.user_roles (user_id, role_key) select id, 'admin' from auth.users where email = 'EMAIL_CUA_BAN' on conflict do nothing returning role_key"
   ```

3. Deploy app. Nếu địa chỉ app không phải `https://bjt-flashcard.vercel.app`, đặt biến `NS_APP_ORIGIN` trên Vercel trước khi build.
4. Vào **Công cụ → NetSuite Supporter → Gửi yêu cầu** (quản trị viên được duyệt ngay) rồi làm theo các bước cài đặt trên trang.

Quản lý người dùng (duyệt, thu hồi, giới hạn thiết bị) và xem lịch sử thao tác của mọi người: **Công cụ → NetSuite Supporter →
Quản lý người dùng** (`/cong-cu/quan-ly`).
Mặc định 2 thiết bị mỗi người; để trống ô số thiết bị là không giới hạn.

## Code nằm ở đâu

| Phần | Thư mục | Ai xem được khi chạy |
|---|---|---|
| Vỏ: công tắc, khung hiển thị, thao tác thô với tab | `netsuite-supporter/extension/` | Người có file cài |
| Giao diện, đọc trang NetSuite, chuyển trang | `netsuite-supporter/client/` | Người đã được duyệt (bản đã nén, đổi tên biến) |
| Từ điển, gợi ý, sinh / phân tích code, tính bước nghiệp vụ, soát code và hướng dẫn của dự án | `src/lib/ns/` | Không ai, chỉ thấy kết quả |
| Mẫu dự án, bộ mô phỏng NetSuite | `netsuite-supporter/templates/`, `netsuite-supporter/client/sim.js` | Người đã được duyệt |
| Khung trang Dự án (editor, nút bấm) và kiểu SuiteScript (`public/ns/types.json`, giấy phép MIT) | `src/components/tools/dev/` | Mọi người, nhưng không có quyền thì không tải được mẫu hay chạy thử |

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

- Tên khách, số đơn (trừ khi người dùng bật lưu số đơn), tên/mã hàng, ngày của đơn được thay bằng ký hiệu trước khi gửi lên máy chủ và ghép lại trong trình duyệt.
- Máy chủ nhận để xử lý: field ID, nhãn, loại record, ID nội bộ, số lượng, trạng thái chứng từ, code dán vào ô phân tích.
- Database lưu: trạng thái duyệt, lời nhắn, thiết bị (tên trình duyệt, lần dùng cuối), lịch sử thao tác và code người dùng bấm lưu.
- Lịch sử (`tools.ns_history`): tên thao tác, thời gian, loại record / script, field ID, nút, số dòng. Database tự bỏ mọi khóa khác
  (`tools.clean_detail`). Số đơn chỉ lưu khi người dùng tự bật. Tự xóa sau 180 ngày.
- Dự án (`tools.ns_projects`): yêu cầu, code, các bước đã làm. Chỉ chủ dự án đọc được qua app; tối đa 100 dự án.
- Quản trị viên xem được lịch sử của mọi người, không xem được code đã lưu. Người dùng tắt hoặc xóa được lịch sử của mình;
  màn hình quản lý hiện ai đang tắt.

## Dự án code

**Công cụ → NetSuite Supporter → Dự án code** (`/cong-cu/netsuite-supporter/du-an`), và tab **Dự án** trong khung trên NetSuite.

1. **Yêu cầu**: dán yêu cầu, nhận gợi ý loại script (theo từ khóa), chọn mẫu. "Copy đề bài" tạo đề bài kèm quy tắc và file hiện có; dán
   câu trả lời về để thay file. App không tự gửi đi đâu.
2. **Code**: editor Monaco (editor của VS Code), kiểu SuiteScript 2.1, soát lỗi SuiteScript và lệch tên giữa các file, tự định dạng khi lưu.
3. **Chạy thử và debug**: chạy script trên NetSuite mô phỏng với `tests/du-lieu.json`, chạy `tests/kiem-thu.js`. Cờ debug (bấm lề trái hoặc F9) ghi lại
   biến; khi F12 đang mở thì dừng tại đó.
4. **Đưa lên NetSuite**: các bước rút ra từ code (field, file, Script, tham số, Deployment, thử, bàn giao).

Bộ mô phỏng không phải NetSuite: chỉ có những module và hàm trong `sim.js` (gọi thứ khác thì báo `SIM_NOT_SUPPORTED`), không có quyền theo role,
workflow, script khác của công ty, hay kiểu field thật. Code chạy trong iframe sandbox không có mạng. Kết quả cuối cùng phải thử trên Sandbox.

**VS Code**: mở mục VS Code trong tab Code, chọn thư mục (Chrome / Edge). Đồng bộ hai chiều mỗi 2 giây khi trang đang mở; hai bên cùng sửa thì hỏi;
không bao giờ xóa file trên máy. Cờ debug không đồng bộ sang breakpoint của VS Code.

Thêm mẫu: tạo thư mục trong `netsuite-supporter/templates/` và khai báo trong `src/lib/ns/dev/blueprints.ts`. Thêm quy tắc soát: `scan.ts`. Thêm bước: `guide.ts`.

## Script hiện có và chuyển sang 2.1

Tab **Script** của khung công cụ, trên một trang NetSuite bất kỳ. Chỉ đọc NetSuite, không ghi gì.

- **Tất cả script**: đọc bảng `script`, `scriptdeployment`, `file` bằng SuiteQL; nhóm theo loại, lọc theo phiên bản. Role thiếu quyền thì báo rõ; vẫn dán code vào ô bên dưới được.
- **Xem code**: tải file từ File Cabinet bằng phiên đăng nhập của người dùng. Script trong bundle bị ẩn code thì không xem được.
- **Phiên bản**: nhận từ nội dung code (`nlapi…`, `define`, `@NApiVersion`), không chỉ từ cột API Version.
- **Chuyển sang 2.1** (`src/lib/ns/convert.ts`): theo quy tắc cố định. Hàm cũ giữ nguyên, entry point 2.1 gọi lại hàm cũ. Lời gọi chưa có quy tắc thì để nguyên kèm `TODO`
  và liệt kê ở "Phải sửa tay". 1.0 không ghi tên hàm chạy trong file nên công cụ đoán theo tên, người dùng đối chiếu và chọn lại được. Bản mới chưa chạy thử trên NetSuite: phải thử trên Sandbox.
- **Chú thích** sinh từ tên API và entry point, nên giải thích code làm gì, không biết lý do nghiệp vụ.
- **Tính năng nâng cao**: soạn yêu cầu kèm code để người dùng tự dán sang trang hỗ trợ của họ và dán câu trả lời về. Công cụ không gửi và không điều khiển trang đó. Chuỗi giống mật khẩu, khóa API
  được che khi copy; thông tin khách hàng trong code thì không, phải tự bỏ.

Code được gửi lên máy chủ LeoEdu để xử lý và không được lưu, trừ khi bấm "Lưu vào LeoEdu". Lịch sử chỉ ghi loại script và script ID.

## Cài đặt

Màu code, cỡ chữ và cách định dạng lưu trong `tools.ns_access.prefs` theo tài khoản: còn nguyên khi app cập nhật, đóng mở lại, cài lại hay đổi máy.

## Màu code

Thêm hoặc sửa theme trong `src/lib/ns/code-theme.js` (dùng chung cho khung công cụ và trang Lịch sử).

## Chưa kiểm thử

Mới thử trên trang NetSuite giả lập với Chrome. Chưa thử trên NetSuite thật, Edge, chế độ Popup và tab F12.
Đường dẫn menu và nút "Mở trang này" trong các bước triển khai chưa đối chiếu với tài khoản NetSuite thật. Nối thư mục VS Code mới thử bằng thư mục giả
trong trình duyệt, chưa thử với VS Code thật.
