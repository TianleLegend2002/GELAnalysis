"""Create deterministic artificial data to exercise QC, unrelated to biological sequences."""
import csv,gzip,math,random,pathlib
root=pathlib.Path(__file__).resolve().parents[1]/"Examples"
demo=root/"Demo"
demo.mkdir(parents=True,exist_ok=True)
r=random.Random(4285)
with (demo/"samples.csv").open("w",encoding="utf-8-sig",newline="") as meta:
 w=csv.writer(meta)
 w.writerow(["file","sample","group","round","replicate","tech","molecule","note"])
 for i,(n,stem,group) in enumerate([(4218,"Lib-01","批次 A"),(4005,"Lib-02","批次 A"),(3893,"Lib-03","批次 B")]):
  for end in (1,2):
   f=f"{stem}_R{end}_001.fastq.gz"
   w.writerow([f,stem,group,"",i+1,"Phage Display","多肽","模拟数据，仅演示文件质检"])
   with gzip.GzipFile(str(demo/f),mode="wb",mtime=0) as out:
    for j in range(n):
     k=150-r.choices([0,1,2,5,10,15,20,25],weights=[60,10,8,6,4,4,3,5])[0]
     seq="".join(r.choices("ACGTN",weights=[24,25+i,26+i,25,.2 if i!=2 else .38],k=k))
     qual=[]
     for pos in range(k):
      x=pos/150
      q=37.5-i*.8-2.4*(end-1)-4.6*math.exp(-x*22)-x**2*(4+2*(end-1)+i)-1.1*math.sin(11*x+i+.7*end)-.45*math.sin(24*x)
      qual.append(chr(33+round(max(3,min(41,r.gauss(q,2.65))))))
     out.write(f"@synthetic{i}-{j}/{end}\n{seq}\n+\n{''.join(qual)}\n".encode("ascii"))
with (root/"Counts.csv").open("w",encoding="utf-8-sig",newline="") as t:
 w=csv.writer(t); w.writerow(["sample","count","category","tech","molecule","group"])
 for i in range(4):
  for k in range(250):
   w.writerow([f"Table-0{i+1}",int(r.expovariate(.025+i*.008)),"分组 "+chr(65+k%5),"DEL","小分子","批次 "+str(i//2+1)])
# A non-biological parser fixture: two arbitrary barcodes, artificial short words and six read records.
import struct
box=root/"Template-test"
box.mkdir(exist_ok=True)
prefix="GCTAACGTATCC"
suffix="TGACCAATGATC"
def packet(n,b):
 return struct.pack(">BI",n,len(b))+b
seq=prefix+"NNNNNN"+suffix
xml=b'<Features><Feature name="Variable region" type="misc_feature" directionality="1"><Segment range="13-18"/></Feature></Features>'
(box/"Mock-library.dna").write_bytes(packet(9,b'SnapGene'+struct.pack(">HHH",1,14,14))+packet(0,b'\x00'+seq.encode('ascii'))+packet(10,xml))
(box/"Mock-library.fasta").write_text(">Mock example\n"+seq+"\n")
(box/"barcodes.csv").write_text("sample,barcode\nTest-A,CAAT\nTest-B,TCGA\n")
with (box/"Test.fastq").open("w") as t:
 for i,(b,s) in enumerate([("CAAT",prefix+"ACGTTA"+suffix),("TCGA",prefix+"TGCCTT"+suffix),("CAAT",prefix+"ACGTTA"+suffix),("GGGA",prefix+"ATGGCA"+suffix),("TCGA",prefix+"CCATAT"),("CAAT",prefix+"CAC"+suffix+suffix)]):
  t.write(f"@test{i}\n{b+s}\n+\n{'I'*len(b+s)}\n")
