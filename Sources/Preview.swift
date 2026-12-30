import Foundation
struct Preview:Codable {
    let flow:Flow, groups:[String:UInt64]
}
extension App {
    func preview(_ options:AnalysisOptions) {
        guard job==nil else{return}
        let fast=pending.filter{(options.plan.analysis != nil ? seqTypes:["fastq","fq"]).contains(splitFilename($0.lastPathComponent).ext)}
        guard let first=fast.first else {send("error",tr("请先选择读段文件。","Choose a read file first."));return}
        let n=first.lastPathComponent
        var urls=[first]
        if let r=n.range(of:#"(?i)([._-])R[12](?=$|[._-])"#,options:.regularExpression) {
            let other=n.replacingCharacters(in:r,with:String(n[r].dropLast())+(n[r].last=="1" ? "2":"1"))
            if let mate=fast.first(where:{$0.lastPathComponent.lowercased()==other.lowercased()}){urls.append(mate)}
        }
        let j=Job();job=j;j.previewLimit=2000;send("busy",true)
        let inputs=urls
        DispatchQueue.global(qos:.userInitiated).async{
            do{
                let p=try j.analyze(inputs,name:"Preview",plan:options.plan)
                guard let flow=p.flows.first else{throw Issue("No reads")}
                var groups=[String:UInt64]()
                for e in p.entries where e.mate != "R2"{groups[e.sample]=e.reads}
                let payload=try json(Preview(flow:flow,groups:groups))
                DispatchQueue.main.async{self.job=nil;self.send("busy",false);self.send("preview",payload)}
            } catch {
                DispatchQueue.main.async{self.job=nil;self.send("busy",false);if !(error is CancellationError){self.fail(error)}}
            }
        }
    }
}
