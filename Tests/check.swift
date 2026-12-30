import Foundation
@main struct Checks {
 static func main()throws{
    let fm=FileManager.default,dir=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
    func tmp(_ filename:String,_ data:String)throws ->URL{
        let u=dir.appendingPathComponent(filename);try Data(data.utf8).write(to:u);return u
    }
    func expect(_ f:()throws -> Void){var ok=false;do{try f()}catch{ok=true};precondition(ok,"Expected an error")}
    let left=try tmp("case_R1.fq","@r/1\nAACCTT\n+\n!5?III\n@s/1\nCCACGT\n+\nIIIIII\n@t/1\nGGTTAG\n+\nIIIIII")
    let right=try tmp("case_R2.fq","@r/2\nTTGCAA\n+\nIIIIII\n@s/2\nTTGAAA\n+\nIIIIII\n@t/2\nTTTTAA\n+\nIIIIII\n")
    let sample=try tmp("sheet.csv","file,sample,note\r\ncase_R1.fq,test,\"A, B\"\r\ncase_R2.fq,test,\"C\"\"D\"")
    let project=try Job().analyze([left,right,sample],name:"QC")
    let l=project.entries[0]
    precondition(l.q20==17 && l.q30==16 && l.quality==650 && l.bases==18 && l.reads==3 && l.note=="A, B" && l.pair=="已核对" && project.entries[1].note=="C\"D")
    print("PASS fastq / phred / CSV / paired IDs")
    let output=dir.appendingPathComponent("out",isDirectory:true)
    try fm.createDirectory(at:output,withIntermediateDirectories:true)
    let plan=Plan(mode:"position",barcodes:"sample,barcode\nA,AA\nB,CC",regionRead:2,start:3,end:4,save:true)
    let split=try Job().analyze([right,left],name:"split",plan:plan,output:output)
    precondition(split.entries.count==4 && split.flows[0].unknown==1 && split.entries[1].bases==2 && split.entries[1].composition==[0,1,1,0,0])
    let saved=try Job().scan(output.appendingPathComponent("F001_S1_R2.fastq.gz"))
    precondition(saved.reads==1 && saved.quality==80 && saved.bases==2 && saved.composition==[0,1,1,0,0])
    let flank=try Job().analyze([left,right],name:"test",plan:Plan(mode:"flanks",regionRead:2,left:"TT",right:"AA"))
    precondition(flank.flows[0].ambiguous==2 && flank.entries[1].bases==2)
    print("PASS demultiplex / cropping / ambiguous flanks / exported gzip")
    let bad=try tmp("bad.fq","@err\nTTTT\n+\nI")
    expect{_=try Job().scan(bad)}
    expect{_=try Plan(barcodes:"a,AC\nb,AC").checked()}
    expect{_=try Plan(barcodes:"a,AC\nb,A").checked()}
    expect{_=try Job().analyze([left],name:"x",plan:Plan(mode:"position",start:90,end:100))}
    let malformed=try tmp("bad.fastq.gz","fake content");expect{_=try Job().scan(malformed)}
    let fa=try tmp("f.fa",">a\r\nATN\r\ncg\r\n>b\r\nCA\r\n")
    let f=try Job().scan(fa)
    precondition(f.reads==2 && f.composition==[2,2,1,1,1] && f.cycle.isEmpty)
    let parameters=RoundSettings(kind:"peptide",label:"R1",top:10,cluster:"hamming",distance:1,frame:0,stop:"terminal",qc:true,minMean:20,maxLow:30,maxN:0,minLen:6,maxLen:6,maxEE:0.7,join:"lookup",mapping:"",recode:"",preset:"custom",incomplete:"reject",weight:"reads",kmer:3)
    let rawQC=try tmp("reads.fq","@s1\nGCTGGT\n+\nIIIIII\n@s2\nGCTGGT\n+\nIIIIII\n@s3\nGCT\n+\n!!!\n@s4\nGCTNGT\n+\nIIIIII\n@s5\nGCTGTT\n+\n!!!!!!\n@s6\nGCTGTT\n+\n!!IIII\n@s7\nGCTGTT\n+\n!IIIII\n")
    let clean=try Job().analyze([rawQC],name:"QC filter",plan:Plan(analysis:parameters))
    let losses=clean.flows[0]
    precondition(losses.records==7 && losses.filtered==5 && losses.reasons==[1,1,1,1,1] && losses.inputBases==39 && losses.inputQ30==27)
    precondition(clean.entries[0].tally=="GCTGGT\t2\n" && clean.entries[0].bases==12)
    var disabled=parameters;disabled.qc=false
    let unfiltered=try Job().analyze([rawQC],name:"Off",plan:Plan(analysis:disabled))
    precondition(unfiltered.entries[0].reads==7 && unfiltered.flows[0].filtered==0)
    var testSet=parameters;testSet.minLen=0;testSet.maxLen=0
    let paired=try Job().analyze([left,right],name:"Paired round",plan:Plan(analysis:testSet,barcodes:"A,AA\nB,CC",regionRead:2))
    precondition(paired.flows[0].records==3 && paired.flows[0].unknown==1 && paired.flows[0].filtered==1 && paired.entries.count==2)
    precondition(paired.entries[0].tally==nil && paired.entries[1].tally=="TTGAAA\t1\n")
    let fastaResult=try Job().analyze([fa],name:"FASTA",plan:Plan(analysis:testSet))
    precondition(fastaResult.flows[0].filtered==1 && fastaResult.flows[0].inputBases==0 && fastaResult.entries[0].tally=="CA\t1\n")
    expect{_=try Job().analyze([fa],name:"FASTA split",plan:Plan(analysis:testSet,barcodes:"A,AA"))}
    expect{_=try Job().analyze([rawQC],name:"Invalid flanks",plan:Plan(analysis:testSet,mode:"flanks",left:"ACTTC",right:"AGGGGG"))}
    let tallyOut=dir.appendingPathComponent("qc-out",isDirectory:true)
    try fm.createDirectory(at:tallyOut,withIntermediateDirectories:true)
    let stored=try Job().analyze([rawQC],name:"Save",plan:Plan(analysis:parameters,save:true),output:tallyOut)
    let failed=try Job().scan(tallyOut.appendingPathComponent("F001_low_quality_R1.fastq.gz"))
    precondition(failed.reads==5 && stored.entries[0].reads==2)
    let reopened=try JSONDecoder().decode(Project.self,from:JSONEncoder().encode(stored))
    precondition(reopened.plan.analysis?.maxEE==0.7 && reopened.entries[0].tally=="GCTGGT\t2\n")
    print("PASS all five read QC filters / paired tally scope / FASTA / low-quality output / stored settings")
    let counted=try tmp("counts.tsv","id\tSample1\tSample2\nv01\t0\t2\nv02\t3\t4\n")
    let ts=try Job().table(counted).1
    precondition(ts[0].positive==1 && ts[1].reads==6)
    print("PASS invalid inputs / FASTA / count matrix")
    let t=try tmp("t.fa",">seq\nACTTTTGAGNNKNNKGATTCCGG\n")
    let template=try loadTemplate(t)
    precondition(template.candidates.count==1 && template.candidates[0].start==10 && template.candidates[0].end==15)
    if CommandLine.arguments.count>2 && !CommandLine.arguments[2].isEmpty {
        let dna=try loadTemplate(URL(fileURLWithPath:CommandLine.arguments[2]))
        print("SnapGene fixture:",dna.length,dna.circular,dna.candidates.count,dna.ignored,dna.candidates.prefix(5).map{"\($0.start)-\($0.end)"})
    }
    let demo=try Job().analyze(fm.contentsOfDirectory(at:URL(fileURLWithPath:"Examples/Demo"),includingPropertiesForKeys:nil),name:"Demo")
    precondition(demo.entries.count==6 && demo.entries.allSatisfy{$0.pair=="已核对"} && demo.entries.reduce(0){$0+$1.reads}==24232)
    print("PASS demo / template")
    let workbook=try Job().table(dir.appendingPathComponent("test.xlsx")).1
    precondition(workbook.count==1 && workbook[0].sample=="A & B" && workbook[0].reads==42 && workbook[0].labels["First"]==32 && workbook[0].labels["Second"]==10)
    let sheet=try Job().analyze([dir.appendingPathComponent("meta.xlsx"),left,right],name:"xlsx")
    precondition(sheet.entries[0].tech=="Test display" && sheet.entries[1].tech=="Test display")
    let corrupted=dir.appendingPathComponent("truncated.fq.gz")
    expect{_=try Job().scan(corrupted)}
    expect{_=try Job().analyze([corrupted],name:"truncated",plan:Plan(mode:"position",start:1,end:3))}
    let multi=try Job().scan(dir.appendingPathComponent("multi.fq.gz"))
    precondition(multi.reads==200 && multi.bases==800 && multi.uniqueCount==1 && multi.singletons==0)
    let cancel=Job();cancel.cancel()
    expect{_=try cancel.scan(left)}
    print("PASS XLSX cells and metadata / malformed and concatenated gzip / cancellation")
    let path=URL(fileURLWithPath:"Examples/Template-test")
    let info=try loadTemplate(path.appendingPathComponent("Mock-library.dna"))
    let alt=try loadTemplate(path.appendingPathComponent("Mock-library.fasta"))
    let candidate=info.candidates[0]
    precondition(candidate.priority && candidate.start==13 && candidate.end==18 && candidate.left==alt.candidates[0].left && candidate.right==alt.candidates[0].right)
    let options=Plan(mode:"template",barcodes:try String(contentsOf:path.appendingPathComponent("barcodes.csv")),left:candidate.left,right:candidate.right)
    let c=try Job().analyze([path.appendingPathComponent("Test.fastq")],name:"demo",plan:options)
    precondition(c.entries.count==2 && c.entries[0].uniqueCount==1 && c.entries[0].singletons==0 && c.entries[1].singletons==1 && c.flows[0].unknown==1 && c.flows[0].missing==1 && c.flows[0].ambiguous==1)
    let restored=try JSONDecoder().decode(Project.self,from:JSONEncoder().encode(c))
    precondition(restored.flows[0].records==6 && restored.entries[0].reads==2)
    print("PASS SnapGene end-to-end fixture / project persistence")
    let badMate=try tmp("test_R2.fq","@x/2\nCT\n+\nII\n")
    let goodMate=try tmp("test_R1.fq","@y/1\nCT\n+\nII\n")
    let mismatch=try Job().analyze([badMate,goodMate],name:"x")
    precondition(mismatch.notices.count==1)
    expect{_=try Job().analyze([badMate,goodMate],name:"x",plan:Plan(mode:"position",start:1,end:2))}
    let big=dir.appendingPathComponent("large.fastq.gz")
    let before=Date()
    let stress=try Job().scan(big)
    precondition(stress.reads==1048576 && stress.bases==134217728 && stress.q30==stress.bases && stress.uniqueSample==20000 && stress.uniqueCount==1)
    print("PASS 1,048,576 x 128 bp gzip whole-read QC in",Date().timeIntervalSince(before),"seconds")
    let pre=Job();pre.previewLimit=2000
    let sv=try pre.analyze([big],name:"large",plan:Plan(mode:"position",start:1,end:12))
    precondition(sv.flows.first?.records==2000 && sv.entries[0].bases==24000)
    let large=try Job().analyze([big],name:"large",plan:Plan(mode:"position",barcodes:"First,ACGT\nSecond,TGCA",start:5,end:24))
    precondition(large.flows[0].records==1048576 && large.entries[0].bases==20971520 && large.entries[0].q30==20971520 && large.notices.count==1)
    print("PASS preview cap / 1M barcode and range / empty group warning")
 }
}
