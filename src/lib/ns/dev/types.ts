/** Kiểu dữ liệu chung giữa máy chủ và giao diện của khu Dự án */
export type Files = Record<string, string>;

export interface Config {
  blueprint: string;
  /** Phần giữa của mọi script ID: customscript_<key>_sl */
  key: string;
  record: string;
  field: string;
  fieldLabel: string;
  value: string;
}

export interface Problem {
  file: string;
  line: number;
  level: "error" | "warning";
  text: string;
  /** Vì sao, và sửa thế nào */
  help: string;
}

export interface Step {
  id: string;
  group: string;
  title: string;
  /** Đường dẫn menu trên NetSuite */
  menu?: string;
  /** Trang mở thẳng được trên NetSuite (khung công cụ dùng) */
  path?: string;
  body: string[];
  /** Giá trị cần nhập */
  copy?: [label: string, value: string][];
  /** File cần tải lên */
  file?: string;
}

export interface Script {
  file: string;
  type: string;
  id: string;
  deploy: string;
  entries: string[];
  params: string[];
  /** Client Script được Suitelet / User Event nạp bằng clientScriptModulePath, không cần Script record */
  attached: boolean;
}

export interface Report {
  scripts: Script[];
  problems: Problem[];
  steps: Step[];
}
