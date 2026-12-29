import { supabase } from "@/lib/supabase/client";

export const CONFLICT = "Dự án vừa được lưu ở tab hoặc máy khác.";

export async function nsRpc<T>(fn: string, args?: object): Promise<T> {
  const sb = supabase();
  if (!sb) throw new Error("Chưa cấu hình tài khoản trên máy chủ.");
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(errorVi(error.message));
  return data as T;
}

function errorVi(m: string) {
  if (m.includes("ns_device_limit")) return "Tài khoản đã dùng hết số thiết bị. Hãy gỡ một thiết bị bên dưới rồi bật lại.";
  if (m.includes("ns_not_approved")) return "Tài khoản này chưa được duyệt, hoặc quyền đã bị thu hồi.";
  if (m.includes("ns_project_conflict")) return CONFLICT;
  if (m.includes("ns_project_limit")) return "Đã đủ 100 dự án. Hãy xóa bớt dự án cũ.";
  if (m.includes("forbidden")) return "Chỉ quản trị viên xem được trang này.";
  if (/could not find the function|schema cache/i.test(m)) return "Máy chủ chưa cài phần dữ liệu cho công cụ này (chạy migration mới nhất).";
  if (/fetch|network/i.test(m)) return "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
  return m;
}

export const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

/** Nút màu nhấn NetSuite, cùng dáng với nút chính của app */
export const nsBtn =
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-[10px] bg-[#36677d] px-[18px] text-[14.5px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#2a5265] disabled:opacity-60";
