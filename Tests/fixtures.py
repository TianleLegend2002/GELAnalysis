"""Small OOXML and compression edge cases for the I/O regression suite."""
import gzip,sys,zipfile,pathlib
dest=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(dest/'test.xlsx','w',zipfile.ZIP_DEFLATED) as z:
    z.writestr('xl/sharedStrings.xml','''<?xml version="1.0" encoding="UTF-8"?>
    <sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
     <si><t>sample</t></si><si><t>count</t></si><si><t>category</t></si>
     <si><t>A &amp; B</t></si><si><t>First</t></si></sst>''')
    z.writestr('xl/worksheets/sheet1.xml','''<?xml version="1.0" encoding="UTF-8"?>
    <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>
    <row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2"><v>32</v></c><c r="C2" t="s"><v>4</v></c></row>
    <row r="3"><c r="A3" t="s"><v>3</v></c><c r="B3"><v>10</v></c><c r="C3" t="inlineStr"><is><t>Second</t></is></c></row>
    </sheetData></worksheet>''')
with zipfile.ZipFile(dest/'meta.xlsx','w',zipfile.ZIP_STORED) as z:
    z.writestr('xl/worksheets/sheet1.xml','''<worksheet><sheetData>
    <row><c r="A1" t="inlineStr"><is><t>sample</t></is></c><c r="D1" t="inlineStr"><is><t>tech</t></is></c></row>
    <row><c r="A2" t="inlineStr"><is><t>case</t></is></c><c r="D2" t="inlineStr"><is><t>Test display</t></is></c></row>
    </sheetData></worksheet>''')
records=gzip.compress(b"@t\nacgt\n+\n!+IH\n"*100)
(dest/'truncated.fq.gz').write_bytes(records[:-4])
(dest/'multi.fq.gz').write_bytes(records+records)
with gzip.open(dest/'large.fastq.gz','wb',compresslevel=1) as f:
    record=b'@test\n'+b'ACGT'*32+b'\n+\n'+b'I'*128+b'\n'
    for i in range(128): f.write(record*8192)
