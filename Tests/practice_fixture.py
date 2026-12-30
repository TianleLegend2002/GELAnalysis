"""Build the miniature Excel input from the app's own small-molecule demo export."""
from io import BytesIO
import json
from pathlib import Path
import sys
import zipfile

from openpyxl import Workbook, load_workbook
from openpyxl.drawing.image import Image
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.drawing.spreadsheet_drawing import AnchorMarker, OneCellAnchor
from openpyxl.drawing.xdr import XDRPositiveSize2D
from openpyxl.utils.units import pixels_to_EMU


def create(data, target):
    source = json.loads((data/'small.json').read_text())['gelseqRound']
    ranks = {e['id']: e['rank'] for e in source['rows']}
    wb = Workbook()
    wb.properties.creator = 'GELAnalysis'
    wb.properties.title = 'Synthetic tag dictionary'
    ws = wb.active
    ws.title = 'Tag dictionary'
    ws.sheet_view.showGridLines = False
    ws.freeze_panes = 'A2'
    ws.column_dimensions['A'].width = 21
    ws.column_dimensions['B'].width = 27
    ws.column_dimensions['C'].width = 30
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.sheet_properties.tabColor = '225D83'
    ws.append(['DNA', 'SMILES', 'Structure'])
    ws.row_dimensions[1].height = 26
    for c in ws[1]:
        c.font = Font(name='Arial', size=11, bold=True, color='FFFFFF')
        c.fill = PatternFill('solid', fgColor='1C3949')
        c.alignment = Alignment(horizontal='left', indent=1, vertical='center')
    with zipfile.ZipFile(data/'small.docx') as doc:
        for i, (tag, value) in enumerate([('GCTGGT','CCO'), ('GCGGGT','CCO'),
                                          ('GTTGGT','CCCO'), ('GTTGCT','CC(C)O')], 2):
            ws.append([tag, value, ''])
            for c in ws[i]:
                c.alignment = Alignment(horizontal='left', indent=1, vertical='center')
                c.font = Font(name='Consolas', color='133548', size=11)
                c.border = Border(bottom=Side(style='thin', color='D8E3E9'))
            ws.row_dimensions[i].height = 84
            png = doc.read('word/media/molecule-'+str(ranks[value])+'.png')
            im = Image(BytesIO(png))
            im.anchor = OneCellAnchor(_from=AnchorMarker(col=2,row=i-1,
                colOff=pixels_to_EMU(16), rowOff=pixels_to_EMU(6)),
                ext=XDRPositiveSize2D(pixels_to_EMU(178),pixels_to_EMU(99)))
            ws.add_image(im)
    ws.auto_filter.ref = 'A1:C5'
    ws.print_area = 'A1:C5'
    wb.save(target)
    verify = load_workbook(target)
    assert len(verify.active._images) == 4 and verify.active['B5'].value == 'CC(C)O'
    assert [im.anchor._from.row for im in verify.active._images] == [1,2,3,4]


if __name__ == '__main__':
    create(Path(sys.argv[1]), Path(sys.argv[2]))
