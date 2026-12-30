import Foundation

struct Entry:Codable {
    var file:String
    var tally:String?
    var sample:String
    var kind:String
    var group="",tech="",molecule="",round="",replicate="",note="",mate="",pair="",pairKey="",idCheck=""
    var reads:UInt64=0,bases:UInt64=0,q20:UInt64=0,q30:UInt64=0,quality:UInt64=0,shortest:UInt64=0,longest:UInt64=0
    var composition=[UInt64](),cycle=[UInt64](),depth=[UInt64](),phred=[UInt64](),lengths=[[UInt64]]()
    var rows:UInt64=0,positive:UInt64=0,buckets=[UInt64](repeating:0,count:7)
    var labels=[String:UInt64]()
    var uniqueSample:UInt64=0,uniqueCount:UInt64=0,singletons:UInt64=0
    var warning="", barcode="", splitID="",section=false
}
struct Project:Codable {
    var id:String=UUID().uuidString, name:String, created:Double=Date().timeIntervalSince1970
    var entries:[Entry], notices:[String], demo:Bool=false
    var version="1.0 beta", metadata=[String]()
    var flows=[Flow](), plan=Plan(), output=""
}
struct SampleInfo {
    var file="",sample="",group="",tech="",molecule="",round="",replicate="",note=""
}
let seqTypes=["fastq","fq","fna","fa","fasta"]
let sheets=["csv","tsv","xlsx"]
func splitFilename(_ name:String) ->(stem:String,ext:String) {
    let a=name.lowercased().hasSuffix(".gz") ? String(name.dropLast(3)):name
    let ns=a as NSString
    return(ns.deletingPathExtension,ns.pathExtension.lowercased())
}
func isSupported(_ url:URL)->Bool {
    seqTypes.contains(splitFilename(url.lastPathComponent).ext) || sheets.contains(url.pathExtension.lowercased())
}
func fileSize(_ url:URL)->Int { (try? url.resourceValues(forKeys:[.fileSizeKey]).fileSize) ?? 0 }
func watchFile(_ pointer:UnsafeMutableRawPointer?,_ bytes:Int64,_ reads:UInt64) -> Int32 {
    guard let pointer else {return 0}
    let job=Unmanaged<Job>.fromOpaque(pointer).takeUnretainedValue()
    job.report(Double(bytes)/job.fileBytes,reads:reads)
    return job.cancelled ? 1 : 0
}
final class Job:@unchecked Sendable {
    var progress:((String,Double,UInt64)->Void)?
    private let lock=NSLock()
    private var stopped=false
    var cancelled:Bool {lock.lock();defer{lock.unlock()};return stopped}
    func cancel(){lock.lock();stopped=true;lock.unlock()}
    var previewLimit=0; var current="",index=0,total=1,fileBytes=1.0,lastUpdate=0.0
    func report(_ fraction:Double,reads:UInt64=0,force:Bool=false){
        let now=ProcessInfo.processInfo.systemUptime
        if force || now-lastUpdate>0.15 {
            lastUpdate=now; progress?(current,(Double(index)+min(1,max(0,fraction)))/Double(total),reads)
        }
    }
    func check()throws {if cancelled {throw CancellationError()}}
    func scan(_ url:URL)throws ->Entry{
        let filename=url.lastPathComponent
        let (stem,ext)=splitFilename(filename)
        let fasta = !["fastq","fq"].contains(ext)
        var e=Entry(file:filename,sample:stem,kind:fasta ? "FASTA":"FASTQ")
        var s=GSStats(),msg=[CChar](repeating:0,count:512)
        defer {gs_release(&s)}
        let ret=gs_scan(url.path,fasta ? 1 : 0,&s,watchFile,Unmanaged.passUnretained(self).toOpaque(),&msg,512)
        if ret==2 {throw CancellationError()}
        if ret != 0 {throw Issue(String(cString:msg))}
        copyStats(s,into:&e)
        if !fasta {
            e.idCheck=String(s.names)
            if let range=stem.range(of:#"(?i)([._-])R[12](?=$|[._-])"#,options:.regularExpression) {
                e.mate=String(stem[range].suffix(2)).uppercased()
                e.pairKey=stem.replacingCharacters(in:range,with:"_R?").lowercased()
                e.sample=String(stem[..<range.lowerBound]).replacingOccurrences(of:#"(?i)(_S\d+)?_L\d{3}$"#,with:"",options:.regularExpression)
                if e.sample.isEmpty{e.sample=stem}
            }
        }
        return e
    }
    func copyStats(_ s:GSStats,into e:inout Entry) {
        e.uniqueSample=s.uniqueSample;e.uniqueCount=s.uniqueCount;e.singletons=s.singletons
        e.reads=s.reads; e.bases=s.bases; e.quality=s.quality;e.q20=s.q20;e.q30=s.q30;e.shortest=s.first;e.longest=s.last
        e.composition=Array(UnsafeBufferPointer(start:s.composition,count:5))
        if e.kind=="FASTQ" {
            let n=Int(min(s.last,UInt64(GS_LIMIT)))
            e.phred=Array(UnsafeBufferPointer(start:s.phred,count:94))
            e.cycle=Array(UnsafeBufferPointer(start:s.cycleQuality,count:n))
            e.depth=Array(UnsafeBufferPointer(start:s.cycleBases,count:n))
        }
        for i in 1...Int(GS_LIMIT)+1 where s.lengths[i]>0 { e.lengths.append([UInt64(i),s.lengths[i]]) }

    }

    // A count row is an observation, not necessarily a distinct molecule.
    func table(_ url:URL) throws ->([SampleInfo],[Entry],[String]){
        let filename=url.lastPathComponent
        var keys=[String:Int](),header=[String](),infos=[SampleInfo](),counts=[String:Entry](),order=[String]()
        var notices=[String](),wide=[Int](),line=0
        let aliases=[
            "file":["filename","文件","文件名","文件名称","fastq"],
            "sample":["sampleid","samplename","样本","样本名","样本名称","样本编号"],
            "group":["condition","分组","组别","实验组"],"round":["轮次","轮数"],
            "tech":["library","technology","platform","文库","技术","文库类型","展示技术"],
            "molecule":["分子","分子类型","活性分子"],"note":["notes","备注","说明"],
            "replicate":["rep","重复","重复编号"],"count":["counts","reads","数量","计数","读段数"],
            "category":["family","类别","分类","家族"],"id":["variant","sequence","barcode","序列","条码","编号","feature","featureid"]
        ]
        func canonical(_ key:String)->String {
            for (name,options) in aliases where options.contains(key.key) {return name}
            return key.key
        }
        func accept(_ sample:String,_ value:String,_ meta:SampleInfo,_ label:String)throws {
            guard !sample.isEmpty,sample.count<=200 else {throw Issue("第 \(line) 行缺少样本名或名称过长。")}
            guard let amount=UInt64(value),amount<=9_007_199_254_740_991 else {throw Issue("第 \(line) 行的计数应为非负整数。")}
            if counts[sample]==nil {
                guard order.count<512 else {throw Issue("单表最多支持 512 个样本。")}
                order.append(sample)
                counts[sample]=Entry(file:filename,sample:sample,kind:"Counts",group:meta.group,tech:meta.tech,molecule:meta.molecule,round:meta.round,replicate:meta.replicate,note:meta.note)
            }
            guard var e=counts[sample],e.reads<=9_007_199_254_740_991-amount else {throw Issue("计数总和超出安全范围。")}
            guard e.group==meta.group,e.round==meta.round,e.tech==meta.tech,e.molecule==meta.molecule,e.replicate==meta.replicate else {throw Issue("样本 \(sample) 的分组、文库或轮次不一致，请为不同条件设置独立样本名。")}
            e.reads+=amount; e.rows+=1
            if amount>0{e.positive+=1}
            let bin=amount==0 ? 0 : amount==1 ? 1 : amount<10 ? 2 : amount<100 ? 3 : amount<1000 ? 4 : amount<10000 ? 5 : 6
            e.buckets[bin]+=1
            if !label.isEmpty{
                guard label.count<=100,e.labels[label] != nil || e.labels.count<64 else {throw Issue("category 仅用于汇总分类（最多 64 类、每类 100 字）。请勿使用序列作为类别。")}
                e.labels[label,default:0]+=amount
            }
            counts[sample]=e
        }
        try TableReader.rows(url) {row in
            line+=1
            if line%256==1 { try self.check(); self.report(0,reads:UInt64(line-1)) }
            if line==1 {
                header=row
                for (i,h) in row.enumerated() where !h.isEmpty {
                    let key=canonical(h)
                    if keys[key] != nil {throw Issue("重复的列名 \(h)。")}
                    keys[key]=i
                }
                if keys["count"]==nil && keys["file"]==nil && keys["sample"]==nil {
                    guard keys["id"]==0 && row.count>=2 else {throw Issue("请使用 file / sample 样本表、含 count 列的计数表，或以 id 为首列的计数矩阵。")}
                    wide=Array(1..<row.count)
                }
                if wide.isEmpty {
                    let unknown = row.filter{!$0.isEmpty && aliases[canonical($0)]==nil}
                    if !unknown.isEmpty {notices.append("\(filename) 未使用的列：\(unknown.prefix(8).joined(separator:"、"))。")}
                }
                return
            }
            if row.count>header.count && row.dropFirst(header.count).contains(where:{!$0.isEmpty}) {throw Issue("第 \(line) 行列数超过表头。")}
            func get(_ key:String)->String {if let i=keys[key],i<row.count{return row[i]};return ""}
            let m=SampleInfo(file:get("file"),sample:get("sample"),group:get("group"),tech:get("tech"),molecule:get("molecule"),round:get("round"),replicate:get("replicate"),note:get("note"))
            guard [m.file,m.sample,m.group,m.tech,m.molecule,m.round,m.replicate,m.note].allSatisfy({$0.count<=500}) else {throw Issue("第 \(line) 行的样本信息过长（上限 500 字）。")}
            if !wide.isEmpty {
                for i in wide {try accept(header[i],i<row.count ? row[i] : "",m,"")}
            } else if keys["count"] != nil {
                try accept(keys["sample"]==nil ? url.deletingPathExtension().lastPathComponent:m.sample,get("count"),m,get("category"))
            } else {
                if m.file.isEmpty && m.sample.isEmpty {throw Issue("第 \(line) 行缺少文件名或样本名。")}
                guard infos.count<3000 else {throw Issue("样本表超过 3,000 行。")}
                infos.append(m)
            }
        }
        if line<2 {throw Issue("表格里没有数据行。")}
        return(infos,order.compactMap{counts[$0]},notices)
    }
    func analyze(_ urls:[URL],name:String,tech:String="",molecule:String="",note:String="",demo:Bool=false,plan:Plan=Plan(),output:URL?=nil)throws ->Project {
        var entries=[Entry](),notices=[String](),meta=[SampleInfo](),sheetsUsed=[String]()
        let files=urls.filter(isSupported).sorted{ a,b in
            let x=sheets.contains(a.pathExtension.lowercased()),y=sheets.contains(b.pathExtension.lowercased())
            return x != y ? x : a.lastPathComponent.localizedStandardCompare(b.lastPathComponent) == .orderedAscending
        }
        guard !files.isEmpty else {throw Issue("没有可读取的文件。支持 FASTQ、FASTA、CSV、TSV 与 XLSX。")}
        guard files.count<=512 else {throw Issue("每个项目最多 512 个文件，请分批导入。")}
        guard Set(files.map{$0.lastPathComponent.lowercased()}).count==files.count else {throw Issue("不同文件夹内有同名文件，请先改名，避免样本混淆。")}
        let ignored=urls.count-files.count
        if ignored>0 {notices.append("已跳过 \(ignored) 个不支持的文件。")}
        total=files.count
        var flows=[Flow](),done=Set<URL>(),bytesOfTallies=0
        if plan.active {_=try plan.checked()}
        for (n,url) in files.enumerated() {
            if done.contains(url){ continue }
            try check();index=n;current=url.lastPathComponent;fileBytes=max(1,Double(fileSize(url)));report(0,force:true)
            do{
                if sheets.contains(url.pathExtension.lowercased()) {
                    let (info,items,warnings)=try table(url)
                    if !info.isEmpty {sheetsUsed.append(current)}
                    meta+=info;entries+=items;notices+=warnings
                    if entries.count>512 || meta.count>3000 {throw Issue("最多 512 个数据系列与 3000 条样本信息。 / Limit 512 series and 3000 metadata rows.")}
                } else if plan.active {
                    guard plan.analysis != nil || ["fq","fastq"].contains(splitFilename(current).ext) else {throw Issue("拆分和截取仅支持 FASTQ。 / Preprocessing requires FASTQ.")}
                    var a=url,b:URL?
                    if ["fq","fastq"].contains(splitFilename(current).ext),let r=current.range(of:#"(?i)([._-])R[12](?=$|[._-])"#,options:.regularExpression) {
                        let one=current[r].last=="1"
                        let target=current.replacingCharacters(in:r,with:String(current[r].dropLast())+(one ? "2":"1")).lowercased()
                        if let other=files.first(where:{$0.lastPathComponent.lowercased()==target}) {
                            if one {b=other}else{a=other;b=url}
                            done.insert(other);fileBytes+=Double(fileSize(other))
                        }
                    }
                    let (items,flow)=try prepare(a,b,plan,output,flows.count+1)
                    bytesOfTallies+=items.reduce(0){$0+($1.tally?.utf8.count ?? 0)}
                    if bytesOfTallies>128*1024*1024 {throw Issue("区间计数超过 128 MiB，请分批导入。 / Tallies exceed 128 MiB. Split inputs.")}
                    entries+=items;flows.append(flow)
                    if entries.count>512 {throw Issue("每个项目最多 512 个数据系列。 / Maximum 512 series per project.")}
                } else {entries.append(try scan(url))}
            } catch is CancellationError {throw CancellationError()}
            catch {throw Issue("\(current) · \(error.localizedDescription)")}
        }
        try check()
        if plan.active && flows.isEmpty {throw Issue("请先选择 FASTQ 读段。 / Select FASTQ reads for preprocessing.")}
        if previewLimit==0 && !flows.isEmpty && (entries.isEmpty || (plan.analysis != nil && !entries.contains(where:{$0.tally != nil}))) {throw Issue("没有保留读段。请预览并核对质控、条码和区间。 / No retained reads. Check QC, barcodes and region. " + flows.map{"\($0.file) · total \($0.records), filtered \($0.filtered ?? 0), unmatched \($0.unknown), missing \($0.missing), ambiguous \($0.ambiguous)"}.joined(separator:" | "))}
        guard previewLimit>0 || !entries.isEmpty else {throw Issue("已找到样本表，请一起选择对应的测序文件或计数表。")}
        guard entries.count<=512 else {throw Issue("每个项目最多 512 个数据系列，请分批导入。")}
        var used=Set<Int>()
        for i in entries.indices {
            var e=entries[i]
            let byFile=meta.indices.filter{!meta[$0].file.isEmpty && meta[$0].file.lowercased()==e.file.lowercased() && ((e.kind != "Counts" && e.barcode.isEmpty) || meta[$0].sample.isEmpty || meta[$0].sample==e.sample)}
            let matches=byFile.isEmpty ? meta.indices.filter{ meta[$0].file.isEmpty && meta[$0].sample==e.sample } : byFile
            guard matches.count<=1 else {throw Issue("\(e.file) 匹配到多行样本信息，请检查重复文件名或样本名。")}
            if let j=matches.first {
                used.insert(j)
                let m=meta[j]
                if !m.sample.isEmpty {e.sample=m.sample}
                if !m.group.isEmpty {e.group=m.group}
                if !m.tech.isEmpty {e.tech=m.tech}
                if !m.molecule.isEmpty {e.molecule=m.molecule}
                if !m.round.isEmpty {e.round=m.round}
                if !m.replicate.isEmpty {e.replicate=m.replicate}
                if !m.note.isEmpty {e.note=m.note}
            }else if !meta.isEmpty {notices.append("\(e.file)（\(e.sample)）未匹配样本表。")}
            if e.tech.isEmpty{e.tech=tech}
            if e.molecule.isEmpty{e.molecule=molecule}
            if e.note.isEmpty{e.note=note}
            entries[i]=e
        }
        if plan.active && !plan.barcodes.isEmpty {
            let provided=try plan.checked()
            let missing=provided.filter { sample in !entries.contains(where:{$0.barcode==sample.1}) }
            if !missing.isEmpty {notices.append("未保留读段的条码组 / Empty barcode groups: "+missing.map{$0.0}.joined(separator:", "))}
        }
        let precision=entries.reduce(0.0){$0+Double($1.reads)}
        guard precision<=9007199254740991 else {throw Issue("计数总和超出安全范围。 / Combined counts exceed numeric precision.")}
        if used.count<meta.count {notices.append("样本表有 \(meta.count-used.count) 行未对应到导入数据。")}
        var processed=Set<String>()
        for i in entries.indices where !entries[i].pairKey.isEmpty {
            let key=entries[i].pairKey
            if !processed.insert(key).inserted {continue}
            let found=entries.indices.filter{entries[$0].pairKey==key}
            let pair:String
            if found.count==2 && entries[found[0]].mate != entries[found[1]].mate {
                let a=entries[found[0]],b=entries[found[1]]
                if a.reads != b.reads || a.idCheck != b.idCheck {pair="标识或顺序不符"}
                else if a.sample != b.sample || a.group != b.group || a.round != b.round || a.replicate != b.replicate || a.tech != b.tech || a.molecule != b.molecule {pair="样本信息不符"}
                else {pair="已核对"}
            } else {pair=found.count==1 ? "单端导入" : "配对不明确"}
            for j in found {entries[j].pair=pair;if !["已核对","单端导入"].contains(pair) {entries[j].warning=pair}}
            if !["已核对","单端导入"].contains(pair){ notices.append("\(entries[i].sample) 的双端文件\(pair)，仍按独立读段统计。") }
        }
        for i in entries.indices {entries[i].idCheck="";entries[i].pairKey=""}
        let title=name.trim.isEmpty ? (entries.first?.sample ?? "新项目"):name.trim
        var project=Project(name:String(title.prefix(120)),entries:entries,notices:notices,demo:demo,metadata:sheetsUsed)
        project.flows=flows;project.plan=plan;project.output=output?.path ?? ""
        if demo { project.id="demo" }
        return project
    }
}
