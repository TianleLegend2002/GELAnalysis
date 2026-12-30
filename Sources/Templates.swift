import Foundation

struct Boundary:Codable {
    var name:String,start:Int,end:Int,left:String,right:String,reverse:Bool,priority:Bool
}
struct TemplateInfo:Codable {
    let file:String, length:Int, circular:Bool, candidates:[Boundary], ignored:Int
}
private final class AnnotationReader:NSObject,XMLParserDelegate {
    var features=[(String,Int,Int,Bool)](),skip=0
    var title="",reverse=false,ranges=[(Int,Int)]()
    func parser(_ parser:XMLParser,didStartElement e:String,namespaceURI:String?,qualifiedName:String?,attributes a:[String:String]){
        if e=="Feature" {
            title=String((a["name"] ?? a["type"] ?? "Feature").prefix(100));reverse=a["directionality"]=="2";ranges=[]
        } else if e=="Segment",a["type"] != "gap",let position=a["range"] {
            let parts=position.split(separator:"-")
            if parts.count==2,let i=Int(parts[0]),let j=Int(parts[1]){ranges.append((i,j))}
        }
    }
    func parser(_ p:XMLParser,didEndElement e:String,namespaceURI:String?,qualifiedName:String?){
        if e=="Feature" {
            if ranges.count==1,let (i,j)=ranges.first {features.append((title,i,j,reverse))}
            else{skip+=1}
        }
    }
}
func loadTemplate(_ url:URL)throws ->TemplateInfo {
    guard fileSize(url)>0,fileSize(url)<=32*1024*1024 else {throw Issue("模板为空或超过 32 MiB。 / Template empty or larger than 32 MiB.")}
    let d=try Data(contentsOf:url)
    let annotations=AnnotationReader()
    var seq="",circular=false
    let bad=Issue("无法读取模板。请使用 SnapGene .dna 或单条核酸 FASTA。 / Invalid template. Use SnapGene .dna or single-record nucleotide FASTA.")
    if url.pathExtension.lowercased()=="dna" {
        var pos=0
        while pos<d.count {
            guard pos+5<=d.count else {throw bad}
            let tag=d[pos],n=d[(pos+1)..<(pos+5)].reduce(0){($0<<8)+Int($1)}
            guard pos+5+n<=d.count else {throw bad}
            let chunk=d[(pos+5)..<(pos+5+n)]
            if pos==0 {guard tag==9,n==14,chunk.starts(with:"SnapGene".utf8) else{throw bad}}
            if tag==0 {
                guard seq.isEmpty,n>1,let s=String(data:chunk.dropFirst(),encoding:.ascii)else{throw bad}
                circular=(chunk.first! & 1)==1;seq=s.uppercased()
            } else if tag==10 {
                guard let xml=String(data:chunk,encoding:.utf8),!xml.contains("<!ENTITY"),!xml.contains("<!DOCTYPE") else{throw bad}
                let p=XMLParser(data:Data(chunk));p.shouldResolveExternalEntities=false;p.delegate=annotations
                if !p.parse(){throw bad}
            }
            pos+=5+n
        }
    } else {
        guard let raw=String(data:d,encoding:.utf8)else{throw bad}
        let lines=raw.components(separatedBy:.newlines).map{$0.trim}.filter{!$0.isEmpty}
        guard lines.filter({$0.hasPrefix(">")}).count<=1 else {throw bad}
        seq=lines.filter{!$0.hasPrefix(">")}.joined().uppercased().filter{!$0.isWhitespace}
    }
    let abc=Set("ACGTRYSWKMBDHVNX".utf8),plain=Set("ACGT".utf8)
    let bytes=Array(seq.utf8),count=bytes.count
    guard count>0,bytes.allSatisfy(abc.contains)else{throw bad}
    var i=0
    while i<count {
        if plain.contains(bytes[i]) {i+=1;continue}
        let begin=i
        while i<count && !plain.contains(bytes[i]){i+=1}
        if i-begin>=3 && annotations.features.count<2000 {annotations.features.append(("IUPAC",begin+1,i,false))}
    }
    var result=[Boundary](),seen=Set<String>()
    for (label,lo,hi,rev) in annotations.features where result.count<1024 {
        guard lo>0,lo<=count,hi>0,hi<=count,lo<=hi || circular else {annotations.skip+=1;continue}
        let remaining=lo<=hi ? count-(hi-lo+1) : lo-hi-1
        let before=circular ? min(12,remaining/2):min(12,lo-1)
        let after=circular ? min(12,remaining/2):min(12,count-hi)
        var left=[UInt8](),right=[UInt8]()
        for offset in 0..<before {
            let c=bytes[(count+lo-2-offset)%count]
            if !plain.contains(c){break};left.insert(c,at:0)
        }
        for offset in 0..<after{
            let c=bytes[(hi+offset)%count];if !plain.contains(c){break};right.append(c)
        }
        guard min(left.count,right.count)>=4 else {annotations.skip+=1;continue}
        let marked=["insert","variable","random","library","peptide","nnk","nns","iupac","可变","插入","肽库","随机"].contains(where:{label.lowercased().contains($0)})
        let key="\(lo)-\(hi)"
        if seen.contains(key) {
            if marked,let n=result.firstIndex(where:{$0.start==lo && $0.end==hi}){result[n].priority=true}
            continue
        }
        seen.insert(key)
        result.append(Boundary(name:label,start:lo,end:hi,left:String(decoding:left,as:UTF8.self),right:String(decoding:right,as:UTF8.self),reverse:rev,priority:marked))
    }
    result.sort{a,b in a.priority==b.priority ? a.start<b.start : a.priority}
    return TemplateInfo(file:url.lastPathComponent,length:count,circular:circular,candidates:result,ignored:annotations.skip)
}
