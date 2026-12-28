import "server-only";
import type { Config, Files } from "./types";

/** Đề bài đầy đủ để dán vào Claude hoặc AI khác; kết quả dán ngược lại được (parseFiles ở giao diện) */
export function buildPrompt(title: string, spec: string, files: Files, c: Config) {
  const list = Object.entries(files).filter(([f]) => f !== "tests/du-lieu.json").map(([f, t]) => `=== FILE: ${f} ===\n${t.trimEnd()}\n=== END ===`).join("\n\n");
  return `Bạn là lập trình viên NetSuite nhiều kinh nghiệm. Hãy sửa hoặc viết thêm code cho dự án dưới đây để đáp ứng đúng yêu cầu.

# Dự án: ${title}

# Yêu cầu
${spec.trim() || "(chưa nhập yêu cầu)"}

# Quy tắc
- SuiteScript 2.1, define(['N/…'], (…) => { … }), mỗi file có @NApiVersion và @NScriptType.
- Script ID theo tên file: src/${c.key}_sl.js → customscript_${c.key}_sl, customdeploy_${c.key}_sl. Tham số: custscript_${c.key}_….
- Kiểm tra dữ liệu ở server, kể cả khi client đã kiểm tra. Không ghi vào field chuẩn nếu yêu cầu không nói.
- Xử lý nhiều bản ghi bằng Map/Reduce; không gọi record.load / submitFields trong vòng lặp ở Suitelet hay User Event.
- Nhãn và thông báo trên màn hình bằng tiếng Nhật, chú thích trong code bằng tiếng Việt.
- Cập nhật tests/kiem-thu.js: mỗi ý trong yêu cầu có ít nhất một test, dùng đúng các hàm t.* đang có trong file.
- Điều gì yêu cầu chưa nói rõ thì liệt kê thành câu hỏi ở cuối, đừng tự đoán.

# Cách trả lời
Trả toàn bộ nội dung từng file có thay đổi, đúng định dạng này:
=== FILE: src/ten_file.js ===
(nội dung)
=== END ===

# File hiện có
${list}
`;
}
