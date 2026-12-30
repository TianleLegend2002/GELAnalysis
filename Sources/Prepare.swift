import Foundation

struct RoundSettings:Codable {
    var kind:String, label:String, top:Int, cluster:String, distance:Int, frame:Int, stop:String
    var qc:Bool, minMean:Int, maxLow:Int, maxN:Int, minLen:Int, maxLen:Int, maxEE:Double
    var join:String, mapping:String, recode:String
    var description:String?, preset:String?, incomplete:String?, weight:String?, kmer:Int?
    func validate() throws {
        guard ["peptide","delPeptide","small","nucleotide"].contains(kind), 1...1000000 ~= top,
              0...2 ~= frame,0...93 ~= minMean,0...100 ~= maxLow,0...16777216 ~= maxN,
              0...16777216 ~= minLen,0...16777216 ~= maxLen,maxLen==0 || minLen<=maxLen,
              maxEE>=0 && maxEE.isFinite, 0...10 ~= distance, mapping.utf8.count<=8*1024*1024
        else {throw Issue("请检查单轮分析参数。 / Invalid round settings.")}
    }
}
struct Plan:Codable {
    var analysis:RoundSettings?
    var mode="all",barcodes="",barcodePosition=1,barcodeRead=1,regionRead=1,start=1,end=1,left="",right="",source="",save=false
    var active:Bool {analysis != nil || mode != "all" || !barcodes.trim.isEmpty}
    func checked()throws ->[(String,String)]{
        try analysis?.validate()
        guard ["all","position","template","flanks"].contains(mode),[1,2].contains(barcodeRead),[1,2].contains(regionRead),1...16_777_216 ~= barcodePosition else {throw Issue("参数无效 / Invalid options")}
        if mode=="position" && !(start>=1 && start<=end && end<=16777216){throw Issue("坐标范围无效。 / Invalid inclusive coordinates.")}
        if mode=="template" || mode=="flanks"{
            for b in [left,right] where b.count < (analysis == nil ? 1:6) || b.count>500 || !b.allSatisfy({"ACGT".contains($0)}) {throw Issue("请确认两侧固定序列，仅允许 A C G T。 / Specify both flanks using A C G T.")}
        }
        var pairs=[(String,String)](),used=Set<String>(),labels=Set<String>()
        for line in barcodes.split(whereSeparator:{$0.isNewline}){
            if line.trimmingCharacters(in:.whitespaces).isEmpty{continue}
            let row=line.split(whereSeparator:{",\t，".contains($0)}).map{String($0).trim}
            if row.count==2 && ["sample","样本","样本名"].contains(row[0].key) && row[1].key=="barcode"{continue}
            guard row.count==2,!row[0].isEmpty,row[0].count<=100,!row[1].isEmpty,row[1].count<=128,row[1].uppercased().allSatisfy({"ACGT".contains($0)}) else {throw Issue("每行请填写 样本名,Barcode（仅 ACGT）。 / Use sample,barcode per line (ACGT only).")}
            let code=row[1].uppercased()
            guard labels.insert(row[0]).inserted,used.insert(code).inserted,pairs.first?.1.count ?? code.count == code.count else {throw Issue("样本和 Barcode 应各自唯一，Barcode 长度须相同。 / Use unique samples and equal-length unique barcodes.")}
            pairs.append((row[0],code))
        }
        guard pairs.count<=64,pairs.count>0 || barcodes.trim.isEmpty else {throw Issue("每次支持 1–64 个 Barcode。 / Use 1–64 barcodes.")}
        return pairs
    }
}
struct Flow:Codable {
    var file:String,records:UInt64,unknown:UInt64,missing:UInt64,ambiguous:UInt64,paired:Bool,prefix:String
    var filtered:UInt64?, inputBases:UInt64?, inputQ30:UInt64?, reasons:[UInt64]?
}
func withStrings<T>(_ values:[String],_ body:([UnsafePointer<CChar>])->T)->T {
    var strings=[UnsafePointer<CChar>]()
    func next(_ i:Int)->T {
        if i==values.count {return body(strings)}
        return values[i].withCString{strings.append($0);return next(i+1)}
    }
    return next(0)
}
extension Job {
    func prepare(_ first:URL,_ second:URL?,_ plan:Plan,_ output:URL?,_ series:Int)throws ->([Entry],Flow) {
        let codes=try plan.checked(),mates=second==nil ? 1:2
        let a=plan.analysis
        let fa=["fasta","fa","fna"].contains(splitFilename(first.lastPathComponent).ext)
        if fa && (output != nil || !codes.isEmpty) {throw Issue("FASTA 不支持 Barcode 拆分或另存 FASTQ。 / FASTA cannot be demultiplexed or written as FASTQ.")}
        let n=max(1,codes.count)
        var stats=Array(repeating:GSStats(),count:n*mates)
        defer{for i in stats.indices{gs_release(&stats[i])}}
        var flow=GSFlow(),msg=[CChar](repeating:0,count:512)
        let stem=splitFilename(first.lastPathComponent).stem
        let prefix=String(format:"F%03d",series)
        let path=output?.appendingPathComponent(prefix).path ?? ""
        let anchors=plan.mode=="flanks" || plan.mode=="template"
        let values=[codes.map{$0.1}.joined(separator:","),anchors ? plan.left:"",anchors ? plan.right:"",path]
        let ret=withStrings(values){str ->Int32 in
            let spec=GSPlan(bcMate:codes.isEmpty ? 0 : Int32(plan.barcodeRead-1),rangeMate:plan.mode=="all" && a==nil ? 0 : Int32(plan.regionRead-1),offset:Int32(plan.barcodePosition-1),start:plan.mode=="position" ? Int32(plan.start):0,end:plan.mode=="position" ? Int32(plan.end):0,limit:Int32(previewLimit),barcodes:str[0],left:str[1],right:str[2],outDir:str[3],
                capture:a == nil ? 0:1,qc:a?.qc==true ? 1:0,minMean:Int32(a?.minMean ?? 0),
                maxLow:Int32(a?.maxLow ?? 100),maxN:Int32(a?.maxN ?? 0),fasta:fa ? 1:0,
                minLen:Int32(a?.minLen ?? 0),maxLen:Int32(a?.maxLen ?? 0),maxEE:a?.maxEE ?? 0)
            return gs_prepare(first.path,second?.path ?? "",spec,&stats,Int32(n*mates),&flow,watchFile,Unmanaged.passUnretained(self).toOpaque(),&msg,512)
        }
        if ret==2 {throw CancellationError()}
        guard ret==0 else {throw Issue(String(cString:msg))}
        var entries=[Entry]()
        for i in stats.indices where stats[i].reads>0 {
            let j=i/mates,m=i%mates,file=m==0 ? first : second!
            var e=Entry(file:file.lastPathComponent,sample:codes.isEmpty ? stem.replacingOccurrences(of:#"(?i)[_.-]R1(?:[_.-].*)?$"#,with:"") : codes[j].0,kind:fa ? "FASTA":"FASTQ")
            if e.sample.isEmpty{e.sample=stem}
            e.mate=mates==1 ? "" : "R\(m+1)"
            e.pair=mates==1 ? "" : "已核对"
            e.section=plan.mode != "all" && plan.regionRead==m+1
            e.splitID="\(prefix)_S\(j+1)_R\(m+1)"
            e.barcode=codes.isEmpty ? "" : codes[j].1
            copyStats(stats[i],into:&e)
            if let text=stats[i].tally { e.tally=String(cString:text) }
            entries.append(e)
        }
        var result=Flow(file:first.lastPathComponent,records:flow.records,unknown:flow.unknown,missing:flow.missing,ambiguous:flow.ambiguous,paired:mates==2,prefix:prefix)
        if a != nil{
            result.filtered=flow.filtered;result.inputBases=flow.inputBases;result.inputQ30=flow.inputQ30
            result.reasons=[flow.byLength,flow.byAmbiguity,flow.byMean,flow.byLow,flow.byEE]
        }
        return(entries,result)
    }
}
