import "server-only";

/** File cấu hình đặt cạnh code khi mở bằng VS Code: gợi ý SuiteScript, định dạng khi lưu */
export function scaffold(prefs: { tab: number; single: boolean; semi: boolean; width: number }): Record<string, string> {
  const j = (v: unknown) => JSON.stringify(v, null, 2) + "\n";
  return {
    "package.json": j({ name: "netsuite-project", private: true, devDependencies: { "@hitc/netsuite-types": "2026.2.11", eslint: "^9", prettier: "^3" } }),
    "jsconfig.json": j({ compilerOptions: { checkJs: true, strict: false, noImplicitAny: false, target: "es2023", module: "amd", moduleResolution: "node", lib: ["es2023", "dom"], paths: { "N/*": ["./node_modules/@hitc/netsuite-types/N/*"] } }, include: ["src", "types"] }),
    ".prettierrc.json": j({ tabWidth: prefs.tab, singleQuote: prefs.single, semi: prefs.semi, printWidth: prefs.width }),
    "eslint.config.mjs": `// npx eslint src
export default [
  {
    files: ["src/**/*.js"],
    languageOptions: { ecmaVersion: 2023, sourceType: "script", globals: { define: "readonly", require: "readonly", log: "readonly", util: "readonly", window: "readonly", document: "readonly", console: "readonly" } },
    rules: { "no-undef": "error", "no-unused-vars": ["warn", { args: "none" }], "no-const-assign": "error", "no-dupe-keys": "error", eqeqeq: "warn" },
  },
];
`,
    ".vscode/settings.json": j({ "editor.formatOnSave": true, "editor.defaultFormatter": "esbenp.prettier-vscode", "files.eol": "\n" }),
    ".vscode/extensions.json": j({ recommendations: ["esbenp.prettier-vscode", "dbaeumer.vscode-eslint", "oracle.suitecloud-vscode-extension"] }),
    "types/define.d.ts": DEFINE_DTS,
  };
}

const MODULES = ["action", "auth", "cache", "certificateControl", "compress", "config", "crypto", "currency", "currentRecord", "email", "encode", "error", "file", "format", "http", "https", "log", "llm", "plugin", "portlet", "query", "record", "recordContext", "redirect", "render", "runtime", "search", "sftp", "sso", "task", "transaction", "translation", "ui/dialog", "ui/message", "ui/serverWidget", "url", "util", "workbook", "workflow", "xml"];
/** Nhờ khai báo này, tham số của define(['N/record'], (record) => …) có đúng kiểu mà không cần viết gì thêm */
export const DEFINE_DTS = `interface NetSuiteModules {
${MODULES.map((m) => `  'N/${m}': typeof import('N/${m}');`).join("\n")}
}
declare function define<const D extends readonly (keyof NetSuiteModules | (string & {}))[]>(
  deps: D,
  factory: (...modules: { -readonly [I in keyof D]: D[I] extends keyof NetSuiteModules ? NetSuiteModules[D[I]] : any }) => any
): void;
declare function define(factory: () => any): void;
declare const log: typeof import('N/log');
declare const util: typeof import('N/util');
`;
