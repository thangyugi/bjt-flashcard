import "server-only";
import type { Config, Files, Script, Step } from "./types";

const MENU = "Customization > Scripting > Scripts > New（カスタマイズ > スクリプティング > スクリプト > 新規）";
const FIELD_KINDS: Record<string, [name: string, menu: string, path?: string]> = {
  custentity: ["Entity Field", "Customization > Lists, Records, & Fields > Entity Fields > New（カスタマイズ > リスト、レコード、フィールド > エンティティ・フィールド > 新規）", "/app/common/custom/entitycustfield.nl"],
  custbody: ["Transaction Body Field", "Customization > Lists, Records, & Fields > Transaction Body Fields > New"],
  custcol: ["Transaction Line Field", "Customization > Lists, Records, & Fields > Transaction Line Fields > New"],
  custitem: ["Item Field", "Customization > Lists, Records, & Fields > Item Fields > New"],
  custrecord: ["Field của Custom Record", "Customization > Lists, Records, & Fields > Record Types, mở record rồi vào tab Fields"],
};
const APPLIES: Record<string, string> = { customer: "Customer（顧客）", vendor: "Vendor（仕入先）", employee: "Employee（従業員）" };
const TYPE_VI: Record<string, string> = { Suitelet: "Suitelet", ClientScript: "Client Script", MapReduceScript: "Map/Reduce", UserEventScript: "User Event", ScheduledScript: "Scheduled Script", Restlet: "RESTlet" };

/** Rút các bước làm trên NetSuite từ chính code của dự án: đổi code thì các bước đổi theo */
export function guide(files: Files, scripts: Script[], config: Config): Step[] {
  const steps: Step[] = [];
  const src = scripts.map((s) => files[s.file]).join("\n");
  const folder = `SuiteScripts/${config.key}`;

  const fields = [...new Set([...src.matchAll(/\bcust(?:entity|body|col|item|record)_\w+/g)].map((m) => m[0]))];
  for (const f of fields) {
    const [kind, menu, path] = FIELD_KINDS[f.split("_")[0]];
    const own = f === config.field;
    steps.push({
      id: `field:${f}`, group: "Chuẩn bị field", title: `Tạo field ${own ? config.fieldLabel : f}`, menu, path,
      body: [
        `Loại: ${kind}. Type: Free-Form Text, nếu code ghi chữ vào field này.`,
        ...(kind === "Entity Field" ? [`Tab Applies To: tick ${APPLIES[config.record] ?? "loại record cần dùng"}. Quên bước này thì field không xuất hiện trên form.`] : []),
        "Bật Store Value. Đã có field rồi thì chỉ cần kiểm tra ID có đúng không.",
      ],
      // NetSuite tự thêm phần "custentity" ở đầu khi nhập ID
      copy: [...(own ? [["Label", config.fieldLabel] as [string, string]] : []), ["ID (NetSuite tự thêm phần đầu)", f.replace(/^cust[a-z]+/, "")], ["ID đầy đủ", f]],
    });
  }

  steps.push({
    id: "folder", group: "Tải code lên", title: `Tạo thư mục ${config.key}`, menu: "Documents > Files > SuiteScripts（ドキュメント > ファイル > SuiteScripts）", path: "/app/common/media/mediaitemfolders.nl",
    body: ["Bấm vào SuiteScripts, chọn New Folder. Để mọi file của dự án cùng một thư mục, vì chúng gọi nhau bằng đường dẫn ./"], copy: [["Tên thư mục", config.key]],
  });
  // File thư viện dùng chung và Client Script phải có trên NetSuite trước script gọi chúng
  const uploads = Object.keys(files).filter((f) => f.startsWith("src/") && f.endsWith(".js"));
  const rank = (f: string) => { const s = scripts.find((x) => x.file === f); return !s ? 0 : s.attached ? 1 : s.type === "MapReduceScript" ? 2 : 3; };
  for (const f of uploads.sort((a, b) => rank(a) - rank(b)))
    steps.push({ id: `file:${f}`, group: "Tải code lên", title: `Tải lên ${f.split("/").pop()}`, menu: folder, body: [`Bấm Add File trong thư mục ${folder}. Sửa code thì tải lên lại và chọn ghi đè.`], file: f });

  const deployable = scripts.filter((s) => !s.attached).sort((a, b) => rank(a.file) - rank(b.file));
  for (const s of deployable) {
    const name = `${TYPE_VI[s.type] ?? s.type} – ${s.file.split("/").pop()}`;
    steps.push({
      id: `script:${s.id}`, group: "Tạo Script và Deployment", title: `Tạo Script record: ${name}`, menu: MENU, path: "/app/common/scripting/uploadScriptFile.nl",
      body: [
        `Chọn file ${folder}/${s.file.split("/").pop()}, bấm Create Script Record.`,
        "Nhập Name và ID như dưới đây, rồi bấm Save (chưa cần Deploy).",
        ...(s.params.length ? ["Làm tiếp bước tham số ngay sau đây trước khi deploy."] : []),
      ],
      copy: [["Name", `${config.key} ${TYPE_VI[s.type] ?? s.type}`], ["ID", s.id.replace(/^customscript/, "")], ["ID đầy đủ", s.id]],
    });
    for (const p of s.params)
      steps.push({
        id: `param:${p}`, group: "Tạo Script và Deployment", title: `Thêm tham số ${p}`, menu: "Mở Script record > tab Parameters > New Parameter",
        body: [
          /ids|json|list|data/.test(p) ? "Type: Long Text. Không chọn Free-Form Text vì chỉ chứa được 300 ký tự, nhiều ID sẽ bị lỗi." : "Type: Free-Form Text.",
          "Preference để trống.",
        ],
        copy: [["Label", p.replace(/^custscript_/, "")], ["ID", p.replace(/^custscript/, "")], ["ID đầy đủ", p]],
      });
    const note: Record<string, string[]> = {
      Suitelet: ["Status: Testing khi đang thử (chỉ mình bạn chạy được), Released khi giao cho người khác.", "Audience: chọn đúng Role được dùng màn hình. Đừng tick All Roles nếu yêu cầu không ghi.", "Lưu xong, bấm link URL ở Deployment để mở màn hình."],
      MapReduceScript: ["Status phải là Not Scheduled nếu Suitelet gọi, hoặc Scheduled nếu chạy theo lịch. Để Testing thì task.submit không chạy được.", "Concurrency Limit: 1 khi mới bắt đầu, dễ đọc log."],
      ScheduledScript: ["Status: Scheduled và đặt lịch ở tab Schedule, hoặc Not Scheduled nếu chỉ chạy tay."],
      UserEventScript: [`Applies To: ${APPLIES[config.record] ?? config.record}.`, "Status: Testing khi đang thử. Released là ảnh hưởng tới mọi người đang lưu record này."],
      ClientScript: [`Applies To: ${APPLIES[config.record] ?? config.record}.`, "Status: Testing khi đang thử."],
      Restlet: ["Status: Released, và chọn Role dùng cho kết nối.", "External URL ở Deployment là địa chỉ để hệ thống khác gọi."],
    };
    steps.push({
      id: `deploy:${s.deploy}`, group: "Tạo Script và Deployment", title: `Deploy ${name}`, menu: "Mở Script record > Deploy Script", path: "/app/common/scripting/scriptlist.nl",
      body: [...(note[s.type] ?? []), "Log Level: Debug khi đang làm, Error hoặc Audit khi chạy thật."], copy: [["ID", s.deploy.replace(/^customdeploy/, "")], ["ID đầy đủ", s.deploy]],
    });
  }

  steps.push({ id: "test", group: "Thử trên Sandbox", title: "Chạy lại các ca kiểm thử trên NetSuite", body: ["Dùng 1–2 bản ghi thử, không dùng dữ liệu thật của khách.", "Đi hết từng ca trong tests/kiem-thu.js: phần chạy thử của LeoEdu chỉ mô phỏng, NetSuite thật mới là kết quả cuối cùng.", "Chụp màn hình từng ca để làm bằng chứng."] });
  if (scripts.some((s) => s.type === "MapReduceScript"))
    steps.push({ id: "mrstatus", group: "Thử trên Sandbox", title: "Xem trạng thái Map/Reduce", menu: "Customization > Scripting > Map/Reduce Script Status（Map/Reduceスクリプトのステータス）", path: "/app/common/scripting/mapreducescriptstatus.nl", body: ["Pending hoặc Processing là chưa xong. Complete vẫn có thể có bản ghi lỗi: phải xem thêm log của summarize."] });
  steps.push({ id: "log", group: "Thử trên Sandbox", title: "Đọc Execution Log", menu: "Mở Script record > tab Execution Log（実行ログ）", path: "/app/common/scripting/scriptlist.nl", body: ["Không thấy log: kiểm tra Log Level của Deployment, và Deployment có đang bật không.", "Lỗi có tên file và số dòng: mở đúng dòng đó trong tab Code."] });
  steps.push({ id: "review", group: "Bàn giao", title: "Kiểm tra lần cuối", body: ["Tab Code không còn lỗi đỏ, mọi kiểm thử đều đạt.", "Đổi Log Level, đổi Status, thu hẹp Audience đúng yêu cầu.", "Ghi lại: danh sách file, Script ID, field đã tạo, cách khôi phục nếu có sự cố."] });
  return steps;
}
