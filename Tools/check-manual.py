"""Verify offline manuals and preserve searchable Chinese text in Chromium PDFs."""
import io
from pathlib import Path
import re
import sys
import unicodedata
from pypdf import PdfReader, PdfWriter


def repair_text(reader):
    # Some system fonts share a glyph between a Han character and its Kangxi
    # radical. Only adjust the extraction map. Never touch page drawing data.
    writer = PdfWriter(clone_from=reader)
    seen = set()
    changes = 0

    def restore(match):
        code = int(match[2], 16)
        if not 0x2F00 <= code <= 0x2FD5:
            return match[0]
        glyph = unicodedata.normalize("NFKC", chr(code))
        assert len(glyph) == 1
        return match[1] + f"{ord(glyph):04X}".encode() + match[3]

    pattern = rb"(?mi)^([ \t]*<[0-9a-f]+>[ \t]+<)(2f[0-9a-f]{2})(>[ \t]*\r?)$"
    for page in writer.pages:
        for ref in page["/Resources"]["/Font"].values():
            font = ref.get_object()
            if "/ToUnicode" not in font or font["/Subtype"] != "/Type3":
                continue
            cmap = font["/ToUnicode"]
            if id(cmap) in seen:
                continue
            seen.add(id(cmap))
            data = cmap.get_data()
            revised = re.sub(pattern, restore, data)
            if data != revised:
                cmap.set_data(revised)
                changes += 1
    if not changes:
        return None
    buf = io.BytesIO()
    writer.write(buf)
    return buf.getvalue()


def validate(path, language, repair=False):
    original = PdfReader(path)
    # The English guide also shows the actual Chinese switch label.
    data = repair_text(original) if repair else None
    doc = PdfReader(io.BytesIO(data)) if data else original
    assert len(doc.pages) == len(original.pages)
    destinations = doc.named_destinations
    assert len(destinations) == 15
    toc = doc.pages[0]["/Annots"]
    assert len(toc) == len(destinations)
    for link in toc:
        dest = destinations[link.get_object()["/Dest"]]
        assert 1 <= doc.get_destination_page_number(dest) < len(doc.pages)
    assert "©2026GELAnalysis" in re.sub(r"\s", "", doc.pages[0].extract_text()), "Missing cover copyright"
    articles = set()
    pages = []
    for idx, page in enumerate(doc.pages):
        if data:
            assert original.pages[idx].get_contents().get_data() == page.get_contents().get_data()
        text = page.extract_text()
        assert len(text) > 100 and "GELAnalysis" in text and "GELSeq" not in text
        assert not re.search(r"[\u2f00-\u2fd5]", text), "Regenerate with --repair to normalize the PDF text map"
        pages.append(text)
        for link in page.get("/Annots", []):
            dest = link.get_object().get("/A", {}).get("/URI", "")
            if dest:
                assert dest.startswith("https://doi.org/")
                articles.add(dest)
    assert len(articles) == 23
    terms = (["首次打开默认使用英文", "切换语言", "切换到深色", "操作手册", "新手引导", "67.99%", "撤销移除", "轮次来源", "继续编辑", "选择文件夹", "排查问题", "返回我的比较", "取消解读", "项目文件夹", "取消置顶", "回收站", "多样本分析", "统一深度", "1,959,967"]
             if language == "zh-CN" else
             ["The app starts in English", "Click 中文 or EN", "dark mode", "User manual", "Guided tour", "67.99%", "Undo removal", "Sources", "Keep editing", "Choose folder", "Troubleshooting", "Back to my setup", "Cancel summary", "Projects folder", "unpin", "Recycle Bin", "Count matrices", "Shared depth", "1,959,967"])
    compact = re.sub(r"\s", "", "".join(pages))
    for term in terms + ["F1", "Ctrl+1", "Ctrl+L", "Beta 1.0"]:
        assert term.replace(" ", "") in compact, term
    if data:
        staged = path.with_suffix(".tmp.pdf")
        staged.write_bytes(data)
        staged.replace(path)
    print("PASS", path.name, len(pages), "pages,", len(destinations), "chapters,", len(articles), "reference links")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    for key in ["zh-CN", "en"]:
        validate(folder / f"GELAnalysis-Manual-{key}.pdf", key, "--repair" in sys.argv[2:])
