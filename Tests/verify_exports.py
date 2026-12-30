from csv import DictReader
from xml.etree import ElementTree as ET
import sys, pathlib,json
folder=pathlib.Path(sys.argv[1])
root=ET.parse(folder/'report.svg').getroot()
assert root.tag.endswith('svg') and len(list(root.iter()))>50
html=(folder/'report.html').read_text()
assert '24,232' in html and '.card{' in html and '<script' not in html and '<button' not in html
assert 'var(--accent)' in html and 'Lib-03' in html
for fmt,delimiter in [('csv',','),('tsv','\t')]:
 with (folder/('report.'+fmt)).open(encoding='utf-8-sig') as t:
  a=list(DictReader(t,delimiter=delimiter))
  assert len(a)==6 and sum(int(e['reads']) for e in a)==24232 and all(int(e['checked_reads'])>0 for e in a)
p=json.loads((folder/'report.json').read_text())
assert sum(e['reads'] for e in p['entries'])==24232 and 'output' not in p
print('PASS standalone HTML, SVG, CSV, TSV, JSON totals')
