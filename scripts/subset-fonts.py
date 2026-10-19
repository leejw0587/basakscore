#!/usr/bin/env python3
"""
COPY 기준 폰트 서브셋 (ARCHITECTURE.md §8, DESIGN.md §3.2).

앱이 화면·영수증에 그리는 모든 글자(문자열 리터럴·JSX 글자)를 모아 ASCII와 함께 남기고
docs/design/fonts/ 원본에서 woff2 서브셋을 만든다. 파일 이름에 내용 해시를 넣는다
(/fonts/*는 immutable 캐시라 같은 이름으로 내용을 바꾸면 재방문자에게 안 바뀐다).

  pnpm fonts           서브셋 생성 → apps/web/public/fonts/, apps/web/src/styles/fonts.css
  ... --check          (prebuild) 글자 집합이 커밋된 서브셋과 같은지만 확인. fonttools 불필요

처음이면: python3 -m venv .venv && .venv/bin/pip install fonttools brotli
"""
import hashlib
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_FONTS = ROOT / "docs/design/fonts"
OUT_FONTS = ROOT / "apps/web/public/fonts"
OUT_CSS = ROOT / "apps/web/src/styles/fonts.css"
MANIFEST = OUT_FONTS / "manifest.json"

# 글자를 모으는 소스. 개발 전용 화면·테스트는 뺀다
SCAN = [
    *sorted((ROOT / "apps/web/src").rglob("*.ts")),
    *sorted((ROOT / "apps/web/src").rglob("*.tsx")),
    *sorted((ROOT / "packages/receipt/src").glob("*.ts")),
]
SKIP = ("DevReceipts.tsx", ".test.ts", "vite-env.d.ts")
EXTRA = "·→…×—–“”‘’"  # 코드에 직접 안 보여도 쓰는 기호

# (출력 이름, 원본 파일, family, weight, 서브셋 여부)
FONTS = [
    ("Galmuri11", "Galmuri11.woff2", "Galmuri11", 400, True),
    ("Galmuri11-Bold", "Galmuri11-Bold.woff2", "Galmuri11", 700, True),
    ("Galmuri9", "Galmuri9.woff2", "Galmuri9", 400, True),
    ("IBMPlexMono-SemiBold", "ibm-plex-mono-latin-600-normal.woff2", "IBM Plex Mono", 600, False),  # 라틴 전용이라 이미 작다
    ("Pretendard-Regular", "Pretendard-Regular.woff2", "Pretendard", 400, True),
    ("Pretendard-Bold", "Pretendard-Bold.woff2", "Pretendard", 700, True),
]


def strip_comments(code: str) -> str:
    code = re.sub(r"/\*.*?\*/", "", code, flags=re.S)
    return re.sub(r"(^|\s)//.*$", r"\1", code, flags=re.M)


def collect_chars() -> str:
    chars = {chr(c) for c in range(0x20, 0x7F)} | set(EXTRA)
    literal = re.compile(r"""(['"`])((?:\\.|(?!\1).)*)\1""", re.S)
    jsx_text = re.compile(r">([^<>{}]*)<")
    for path in SCAN:
        if path.name.endswith(SKIP):
            continue
        code = strip_comments(path.read_text(encoding="utf-8"))
        for m in literal.finditer(code):
            chars |= set(m.group(2))
        if path.suffix == ".tsx":
            for m in jsx_text.finditer(code):
                chars |= set(m.group(1))
    chars -= {"\n", "\r", "\t", "\\"}
    return "".join(sorted(chars))


def chars_hash(chars: str) -> str:
    return hashlib.sha1(chars.encode("utf-8")).hexdigest()[:12]


def check(chars: str) -> int:
    if not MANIFEST.exists() or json.loads(MANIFEST.read_text())["charsHash"] != chars_hash(chars):
        print("폰트 서브셋이 문구와 맞지 않습니다. `pnpm fonts`를 실행하고 결과를 커밋하세요.", file=sys.stderr)
        return 1
    print(f"fonts: 서브셋 최신 ({len(chars)}자)")
    return 0


def build(chars: str) -> int:
    try:
        from fontTools import subset
        from fontTools.ttLib import TTFont
    except ImportError:
        venv = ROOT / ".venv/bin/python"
        if venv.exists() and Path(sys.prefix).resolve() != (ROOT / ".venv").resolve():
            os.execv(str(venv), [str(venv), *sys.argv])  # 저장소의 .venv로 다시 실행
        print("fonttools가 없습니다: python3 -m venv .venv && .venv/bin/pip install fonttools brotli", file=sys.stderr)
        return 1
    OUT_FONTS.mkdir(parents=True, exist_ok=True)
    css, files, total = [], [], 0
    for name, src, family, weight, do_subset in FONTS:
        data_path = SRC_FONTS / src
        if do_subset:
            font = TTFont(data_path)
            opts = subset.Options()
            opts.flavor = "woff2"
            opts.layout_features = ["*"]
            opts.notdef_outline = True
            opts.name_IDs = [1, 2, 3, 4, 6]
            sub = subset.Subsetter(opts)
            sub.populate(text=chars)
            sub.subset(font)
            tmp = OUT_FONTS / f"{name}.tmp.woff2"
            subset.save_font(font, tmp, opts)
            data = tmp.read_bytes()
            tmp.unlink()
        else:
            data = data_path.read_bytes()
        # 파일 이름의 해시는 (원본 + 글자 집합)에서 만든다. 서브셋 결과 바이트는 실행마다 조금 달라질 수 있어서다
        out = f"{name}.{hashlib.sha1(data_path.read_bytes() + (chars if do_subset else '').encode()).hexdigest()[:8]}.woff2"
        if not (OUT_FONTS / out).exists():
            (OUT_FONTS / out).write_bytes(data)
        files.append(out)
        total += (OUT_FONTS / out).stat().st_size
        print(f"{out:44s} {(OUT_FONTS / out).stat().st_size:>8,} B")
        css.append(
            f"@font-face {{\n  font-family: '{family}';\n  font-weight: {weight};\n  font-display: swap;\n  src: url('/fonts/{out}') format('woff2');\n}}\n"
        )
    for old in OUT_FONTS.glob("*.woff2"):
        if old.name not in files:
            old.unlink()
    OUT_CSS.write_text("/* scripts/subset-fonts.py가 만든다. 직접 고치지 않는다. */\n" + "\n".join(css), encoding="utf-8")
    MANIFEST.write_text(json.dumps({"charsHash": chars_hash(chars), "chars": len(chars), "files": files, "totalBytes": total}, indent=2) + "\n")
    print(f"합계 {total:,} B ({total / 1024:.0f} KB), {len(chars)}자")
    return 0


if __name__ == "__main__":
    c = collect_chars()
    sys.exit(check(c) if "--check" in sys.argv else build(c))
