// Màu cho các ô code. Dùng chung cho khung công cụ (scripts/build-ns.ts gộp vào panel) và trang Lịch sử.
// Tô bằng CSS Custom Highlight API: không chèn thẻ vào nội dung, nên copy và tìm kiếm trong công cụ không đổi.

/** [tên, nền, viền, chữ, chú thích, chuỗi, từ khóa, số / hằng, hàm, thuộc tính] */
export const CODE_THEMES = {
  leoedu: ["LeoEdu (sáng)", "#ffffff", "#d6cec4", "#1c1917", "#736b64", "#2f7d5b", "#b8202f", "#8a5600", "#2a5265", "#36677d"],
  dracula: ["Dracula", "#282a36", "#44475a", "#f8f8f2", "#6272a4", "#f1fa8c", "#ff79c6", "#bd93f9", "#50fa7b", "#8be9fd"],
  onedark: ["One Dark Pro", "#282c34", "#3e4451", "#abb2bf", "#7f848e", "#98c379", "#c678dd", "#d19a66", "#61afef", "#e06c75"],
  vscode: ["VS Code Dark+", "#1e1e1e", "#3c3c3c", "#d4d4d4", "#6a9955", "#ce9178", "#569cd6", "#b5cea8", "#dcdcaa", "#9cdcfe"],
  monokai: ["Monokai", "#272822", "#49483e", "#f8f8f2", "#88846f", "#e6db74", "#f92672", "#ae81ff", "#a6e22e", "#66d9ef"],
  tokyo: ["Tokyo Night", "#1a1b26", "#3b4261", "#c0caf5", "#565f89", "#9ece6a", "#bb9af7", "#ff9e64", "#7aa2f7", "#73daca"],
  nord: ["Nord", "#2e3440", "#4c566a", "#d8dee9", "#616e88", "#a3be8c", "#81a1c1", "#b48ead", "#88c0d0", "#8fbcbb"],
  githubdark: ["GitHub Dark", "#0d1117", "#30363d", "#e6edf3", "#8b949e", "#a5d6ff", "#ff7b72", "#79c0ff", "#d2a8ff", "#7ee787"],
  githublight: ["GitHub Light", "#ffffff", "#d0d7de", "#1f2328", "#59636e", "#0a3069", "#cf222e", "#0550ae", "#8250df", "#116329"],
  solarized: ["Solarized Light", "#fdf6e3", "#d9d2bd", "#586e75", "#93a1a1", "#2aa198", "#859900", "#d33682", "#268bd2", "#b58900"],
};
const PARTS = ["comment", "string", "keyword", "number", "call", "prop"];

export const codeThemeCss = (id) => {
  const [, bg, line, ink, ...colors] = CODE_THEMES[id] || CODE_THEMES.leoedu;
  return `:root{--code-bg:${bg};--code-line:${line};--code-ink:${ink}}` + PARTS.map((p, i) => `::highlight(code-${p}){color:${colors[i]}}`).join("");
};

const TOKEN =
  /(\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?)|(?<![.\w$])(async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|from|function|if|import|in|instanceof|let|new|of|return|static|super|switch|this|throw|try|typeof|var|void|while|yield)(?![\w$])|(?<![.\w$])(true|false|null|undefined|NaN|Infinity|0x[\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)(?![\w$])|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)(?=\s*:)/g;
const MAX = 100000; // phần sau ký tự này để nguyên một màu

/** [loại, đầu, cuối] của từng đoạn cần tô */
export function codeTokens(text) {
  const out = [];
  for (const m of text.slice(0, MAX).matchAll(TOKEN)) {
    let part = PARTS[m.slice(1).findIndex((g) => g !== undefined)];
    // Khóa trong JSON: "ten": …
    if (part === "string" && m[0][0] === '"' && /^\s*:/.test(text.slice(m.index + m[0].length, m.index + m[0].length + 9))) part = "prop";
    out.push([part, m.index, m.index + m[0].length]);
  }
  return out;
}

/** Tô lại mọi ô code đang có (mỗi ô chỉ chứa một đoạn text). Trình duyệt chưa hỗ trợ thì chữ giữ một màu. */
export function paintCode(nodes) {
  if (!globalThis.CSS?.highlights) return;
  const ranges = Object.fromEntries(PARTS.map((p) => [p, []]));
  for (const n of nodes) {
    const t = n.firstChild;
    if (t?.nodeType !== 3) continue;
    for (const [part, startOffset, endOffset] of codeTokens(t.data)) ranges[part].push(new StaticRange({ startContainer: t, startOffset, endContainer: t, endOffset }));
  }
  for (const p of PARTS) {
    const h = new Highlight();
    for (const r of ranges[p]) h.add(r);
    h.priority = -1; // dưới màu của kết quả tìm kiếm
    CSS.highlights.set(`code-${p}`, h);
  }
}
