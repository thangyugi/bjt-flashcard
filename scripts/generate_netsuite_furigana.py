"""
Sinh furigana cho toàn bộ chuỗi tiếng Nhật của trang học NetSuite
(src/data/netsuite/*.ts) và lưu vào src/data/netsuite/furigana.json:

    { "chuỗi gốc": "chuỗi có {漢字|かんじ}" }

Trang web tra chuỗi gốc trong bảng này để hiện cách đọc nhỏ phía trên kanji,
nên khi thêm tài liệu mới KHÔNG cần tự gõ furigana.

Cài đặt (nên dùng virtualenv):
    pip install fugashi unidic-lite

Chạy lại mỗi khi thêm/sửa nội dung:
    python scripts/generate_netsuite_furigana.py

Cách đọc sai của MeCab được sửa thủ công trong READING_OVERRIDES / MARKUP_FIXES.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

from fugashi import Tagger

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data" / "netsuite"
OUT_PATH = DATA_DIR / "furigana.json"

KANJI_CLASS = "㐀-䶿一-鿿豈-﫿々〆ヶ"
KANJI = rf"[{KANJI_CLASS}]"
KANJI_RE = re.compile(KANJI)
STRING_RE = re.compile(r'"((?:[^"\\\n]|\\.)*)"')

# Sửa cách đọc của MeCab: mặt chữ token -> hiragana đúng
READING_OVERRIDES: dict[str, str] = {
    "見積": "みつもり",
    "棚卸": "たなおろし",
    "仕訳": "しわけ",
    "明細": "めいさい",
    "本文": "ほんぶん",
    "伝票": "でんぴょう",
    "品目": "ひんもく",
    "引継ぎ": "ひきつぎ",
    "一連": "いちれん",
    "表記": "ひょうき",
    "初期": "しょき",
}

# Sửa theo ngữ cảnh trên kết quả đã đánh dấu: (đoạn sai, đoạn đúng)
MARKUP_FIXES: list[tuple[str, str]] = [
    ("60{分|ぶん}", "60{分|ぷん}"),  # ろっぷん
    ("-60{分|ふん}", "-60{分|ぷん}"),
    ("{何|なん}を", "{何|なに}を"),
    ("{何|なん}が", "{何|なに}が"),
    ("{各値|かくち}", "{各|かく}{値|あたい}"),
    ("{日本|にっぽん}{語|ご}", "{日本語|にほんご}"),
    ("{先|さき}{頭数|とうすう}{文字|もじ}", "{先頭|せんとう}{数|すう}{文字|もじ}"),
    ("{一|いち}{言添|いいそ}える", "{一言|ひとこと}{添|そ}える"),
    ("を{開|あ}ける", "を{開|ひら}ける"),
]

# Chuỗi đứng một mình cần cách đọc riêng (vd. nhãn "分" sau số phút)
WHOLE_FIXES: dict[str, str] = {
    "分": "{分|ふん}",
}

tagger = Tagger()


def kata_to_hira(text: str) -> str:
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)


def align(surface: str, reading: str) -> list[tuple[str, str | None]]:
    """Tách token thành các đoạn (chữ, furigana | None) để furigana chỉ nằm trên kanji."""
    parts = re.findall(rf"{KANJI}+|[^{KANJI_CLASS}]+", surface)
    pattern = "^"
    for p in parts:
        pattern += "(.+?)" if KANJI_RE.match(p) else "(" + re.escape(kata_to_hira(p)) + ")"
    pattern += "$"
    m = re.match(pattern, reading)
    if not m:
        return [(surface, reading)]
    return [(p, r) if KANJI_RE.match(p) else (p, None) for p, r in zip(parts, m.groups())]


def to_furigana(sentence: str) -> str:
    out = []
    for word in tagger(sentence):
        if word.white_space:
            out.append(word.white_space)
        surface = word.surface
        kana = getattr(word.feature, "kana", None)
        if not KANJI_RE.search(surface) or not kana or kana == "*":
            out.append(surface)
            continue
        reading = READING_OVERRIDES.get(surface) or kata_to_hira(kana)
        for text, ruby in align(surface, reading):
            out.append(f"{{{text}|{ruby}}}" if ruby else text)
    markup = "".join(out)
    for wrong, right in MARKUP_FIXES:
        markup = markup.replace(wrong, right)
    return markup


def strip(markup: str) -> str:
    return re.sub(r"\{([^|}]+)\|[^}]+\}", r"\1", markup)


def main() -> None:
    strings: set[str] = set()
    for path in sorted(DATA_DIR.glob("*.ts")):
        for m in STRING_RE.finditer(path.read_text(encoding="utf-8")):
            s = json.loads(f'"{m.group(1)}"')
            if KANJI_RE.search(s):
                strings.add(s)
    result = {}
    for s in sorted(strings):
        # Giữ xuống dòng: phân tích từng dòng
        furi = WHOLE_FIXES.get(s) or "\n".join(to_furigana(line) for line in s.split("\n"))
        assert strip(furi) == s, (s, furi)
        result[s] = furi
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{OUT_PATH.relative_to(ROOT)}: {len(result)} chuỗi")


if __name__ == "__main__":
    main()
