"""Independent checks of GELAnalysis export fixtures from Tools/ui-test.sh or Windows/tests/ui.cjs."""
from __future__ import annotations

import csv
import json
import math
import posixpath
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from io import BytesIO
from pathlib import Path

import docx
import openpyxl
from PIL import Image, ImageStat


def vector(data):
    svg = ET.fromstring(data)
    assert svg.tag.endswith('}svg')
    assert 'viewBox' in svg.attrib
    assert not re.search(rb'\b(NaN|undefined|Infinity)\b|<script\b|<foreignObject\b|\son[a-z]+\s*=', data, re.I)
    for node in svg.iter():
        for name, value in node.attrib.items():
            if name.endswith('href'):
                assert value.startswith('#'), value[:50]


def validate_container(path):
    with zipfile.ZipFile(path) as pack:
        assert pack.testzip() is None
        names = set(pack.namelist())
        assert len(names) == len(pack.namelist())
        assert all(not name.startswith('/') and '..' not in name.split('/') for name in names)
        png, svg = set(), set()
        for name in names:
            if name.endswith('.rels'):
                base = posixpath.dirname(posixpath.dirname(name))
                rels = list(ET.fromstring(pack.read(name)))
                assert len(rels) == len({item.attrib['Id'] for item in rels})
                for item in rels:
                    assert item.get('TargetMode') != 'External'
                    target = posixpath.normpath(posixpath.join(base, item.attrib['Target'])).lstrip('/')
                    assert target in names, (path.name, name, target)
            elif name.endswith('.xml'):
                doc = ET.fromstring(pack.read(name))
                if name == '[Content_Types].xml':
                    for node in doc:
                        if node.get('PartName'):
                            assert node.get('PartName').lstrip('/') in names
            elif name.endswith('.svg'):
                vector(pack.read(name))
                svg.add(name[:-4])
            elif name.endswith('.png'):
                with Image.open(BytesIO(pack.read(name))) as im:
                    assert im.width > 50 and im.height > 40
                    assert max(ImageStat.Stat(im.convert('RGB')).stddev) > 3
                png.add(name[:-4])
        if path.suffix == '.zip':
            entries = json.loads(pack.read('figures.json'))['figures']
            assert len(svg) == sum(e['rendered'] for e in entries)
        else:
            assert png == svg and len(png) > 0
        return len(svg)


def numbers_match(x, y):
    assert math.isclose(x, y, rel_tol=1e-10, abs_tol=1e-11), (x, y)


def check_book(path):
    ns = validate_container(path)
    wb = openpyxl.load_workbook(path)
    assert sum(len(s._images) for s in wb) == ns
    assert 'Beta 1.0' in wb.worksheets[0]['B1'].value
    for sheet in wb.worksheets[1:-1]:
        assert sheet.freeze_panes == 'A2' and sheet.auto_filter.ref == sheet.dimensions
        assert not any(cell.data_type == 'f' for row in sheet for cell in row)
    data = [list(s.values)[1:] for s in wb.worksheets[1:-1]]
    rows = data[0]
    if path.stem.startswith('series'):
        assert [x[3] for x in data[1]] == [4264, 6191, 7565]
        assert len(rows) == 10 and len(data[2]) == 30
        for row in rows:
            for j, src in enumerate(data[1]):
                numbers_match(row[2 + j*3], row[3 + j*3] / src[3])
            numbers_match(row[-3], 100 * (row[8] - row[2]))
            if row[2] > 0:
                numbers_match(row[-2], row[8] / row[2])
            if row[2] > 0 and row[8] > 0:
                numbers_match(row[-1], math.log2(row[-2]))
    elif path.stem in {'report', 'peptide', 'small', 'pairs'}:
        total = sum(r[2] for r in rows)
        assert rows[:10] == data[1]
        assert '%' in wb.worksheets[1]['D2'].number_format
        for idx, row in enumerate(rows, 1):
            assert row[0] == idx
            numbers_match(row[3], row[2] / total)
        if path.stem in {'report', 'peptide'}:
            assert (total, len(rows), len(data[2]), len(data[3])) == (7565, 44, 12, 44)
            assert rows[0][:3] == (1, 'GVTPSL', 626)
            groups = defaultdict(list)
            for row in data[3]:
                groups[row[0]].append(row)
                assert rows[row[5] - 1][1:3] == row[2:4]
                numbers_match(row[6], row[3] / total)
            for _, key, rep, size, n, pct in data[2]:
                g = groups[key]
                assert (g[0][2], len(g), sum(r[3] for r in g)) == (rep, size, n)
                numbers_match(pct, n / total)
                for j, r in enumerate(g, 1):
                    assert r[1] == j
                    numbers_match(r[4], r[3] / n)
        if path.stem == 'small':
            assert len(rows) == 11 and len(data[2]) == 11 and len(data[3]) == 11
        if path.stem == 'pairs':
            assert len(rows) == 67 and total == 1987
            assert sum(row[3] for row in data[3]) == sum(row[2] for row in data[4]) == total
    print('PASS', path.name, len(wb.worksheets), 'sheets,', ns, 'SVG+PNG images')


def check_scope(root):
    from pypdf import PdfReader
    red_flag = "OutsideSelection"
    control = json.loads((root / "whole.json").read_text())
    assert len(control["entries"]) == 2
    assert control["entries"][0]["sample"] == red_flag
    for section in ("round", "qc"):
        for kind in ("json", "html", "csv", "xlsx", "docx", "pdf"):
            file = root / f"{section}.{kind}"
            if kind == "pdf":
                value = "".join(page.extract_text() for page in PdfReader(file).pages)
            elif kind in ("xlsx", "docx"):
                with zipfile.ZipFile(file) as package:
                    assert package.testzip() is None
                    value = "".join(package.read(f).decode("utf-8") for f in package.namelist() if f.endswith(".xml"))
            else:
                value = file.read_text(encoding="utf-8-sig")
            assert red_flag not in re.sub(r"\s", "", value), file
            if kind != "csv" or section == "qc":
                assert "CurrentSample" in re.sub(r"\s", "", value), file
        payload = json.loads((root / f"{section}.json").read_text())
        assert payload["flows"] == [] and not payload["plan"]["barcodes"]
        if section == "round":
            assert payload["gelseqRound"]["tech"] == "TestPlatform"
        else:
            assert payload["metadata"] == [] and len(payload["entries"]) == 1
    print("PASS scoped JSON, HTML, CSV, XLSX, DOCX and PDF with a whole-project control")


def check_folder(root):
    if (root / "scope").is_dir():
        check_scope(root / "scope")
    books = sorted(root.glob('*.xlsx'))
    assert books
    for f in books:
        check_book(f)
    for f in sorted(root.glob('*.docx')):
        ns = validate_container(f)
        document = docx.Document(f)
        assert 'GELAnalysis' in document.paragraphs[0].text
        assert len(document.inline_shapes) == ns and len(document.tables) >= 2
        assert all(len(t.rows) > 1 for t in document.tables)
        print('PASS', f.name, len(document.tables), 'tables,', ns, 'SVG+PNG images')
    for f in sorted(root.glob('*.zip')):
        print('PASS', f.name, validate_container(f), 'vector files')
    if (root/'peptide.json').is_file():
        data = json.loads((root/'peptide.json').read_text())['gelseqRound']
        assert sum(row['count'] for row in data['rows']) == data['total'] == 7565
        for ext, delimiter in [('csv', ','), ('tsv', '\t')]:
            with (root/('peptide.'+ext)).open(encoding='utf-8-sig') as fh:
                rows = list(csv.reader(fh, delimiter=delimiter))
                assert len(rows) == 45 and sum(int(r[2]) for r in rows[1:]) == 7565
        print('PASS JSON, CSV and TSV totals')
    for f in sorted(root.glob('*.pdf')):
        from pypdf import PdfReader
        pdf = PdfReader(f)
        pages = [p.extract_text() for p in pdf.pages]
        if f.stem in ('batch-zh', 'batch-en'):
            assert len(pages) == 1 and len(pages[0]) > 210
            assert all(token in pages[0] for token in ['GELAnalysis','4096','M01','M02','M03','M04','44','10.1002/pro.70174'])
            assert 'M05' not in pages[0]
        else:
            assert len(pages) >= 2 and min(map(len, pages)) > 30 and 'GELAnalysis' in pages[0]
        assert not any('undefined' in p or 'NaN' in p for p in pages)
        print('PASS', f.name, len(pages), 'readable pages')


if __name__ == '__main__':
    for folder in sys.argv[1:]:
        check_folder(Path(folder))
