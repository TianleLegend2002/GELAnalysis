import Foundation

struct Recent:Codable {
    var id:String,name:String,date:Double,count:Int
    var kind:String?,round:String?,weight:String?
    var pinned:Bool?
    var bytes:Int?,modified:Double?
}

struct RenameRequest:Decodable { let id:String,name:String }

// Each project file is authoritative. library.json is an atomic, rebuildable cache.
// Reading a damaged index or a partial file must never modify or delete originals.
final class ProjectLibrary {
    let directory:URL
    init(directory:URL){self.directory=directory}
    // Keep only lightweight summaries in memory. Legacy and restored projects
    // lack a cached modification time and should only be decoded once per run.
    private let lock=NSRecursiveLock()
    private var observed=[String:Recent]()
    private var indexFailure=false
    private var index:URL {directory.appendingPathComponent("library.json")}
    private var manager:FileManager {FileManager.default}
    private let keys:Set<URLResourceKey>=[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey,.contentModificationDateKey]

    func ensureDirectory() throws {
        try manager.createDirectory(at:directory,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
    }
    func url(_ id:String)throws->URL {
        guard UUID(uuidString:id) != nil else{throw Issue(tr("项目编号无效。","Invalid project ID."))}
        return directory.appendingPathComponent(id+".json")
    }
    private func info(_ url:URL)throws->URLResourceValues {
        let v=try url.resourceValues(forKeys:keys)
        guard v.isRegularFile==true,v.isSymbolicLink != true else{
            throw Issue(tr("项目文件不可用。","Project file unavailable."))
        }
        return v
    }
    func data(_ id:String)throws->Data {
        let file=try url(id)
        _=try info(file)
        return try Data(contentsOf:file,options:.mappedIfSafe)
    }
    func load(_ id:String)throws->Project {
        let p=try JSONDecoder().decode(Project.self,from:data(id))
        guard p.id==id,!p.demo,!p.entries.isEmpty,p.created.isFinite,
              p.entries.allSatisfy({["FASTQ","FASTA","Counts"].contains($0.kind)}) else{
            throw Issue(tr("项目内容与存档不符。","The project does not match the saved record."))
        }
        return p
    }
    private func summary(_ p:Project,_ values:URLResourceValues,_ pinned:Bool=false)->Recent {
        let settings=p.plan.analysis
        return Recent(id:p.id,name:p.name,date:p.created,count:p.entries.count,
                      kind:settings?.kind,round:settings?.label,weight:settings?.weight,
                      pinned:pinned,bytes:values.fileSize,modified:values.contentModificationDate?.timeIntervalSince1970)
    }
    func catalogue()->(items:[Recent],unavailable:Int,indexFailure:Bool) {
        lock.lock();defer{lock.unlock()}
        let raw=(try? info(index)) == nil ? Data() : ((try? Data(contentsOf:index)) ?? Data())
        let cached=(try? JSONDecoder().decode([Recent].self,from:raw)) ?? []
        let files:[URL]
        do{files=try manager.contentsOfDirectory(at:directory,includingPropertiesForKeys:Array(keys),options:.skipsHiddenFiles)}
        catch{return ([],manager.fileExists(atPath:directory.path) ? 1:0,indexFailure)}
        var known=[String:Recent](),order=[String:Int]()
        for (i,item) in cached.enumerated() where order[item.id]==nil && UUID(uuidString:item.id) != nil{
            known[item.id]=item;order[item.id]=i
        }
        var items=[Recent](),unavailable=0
        for file in files where file.pathExtension=="json" {
            let id=file.deletingPathExtension().lastPathComponent
            guard UUID(uuidString:id) != nil else{continue}
            do {
                let values=try info(file)
                let old=known[id]
                let pinned=old?.pinned ?? false
                let date=values.contentModificationDate?.timeIntervalSince1970
                if var item=[observed[id],old].compactMap({$0}).first(where:{
                    $0.count>0 && $0.bytes != nil && $0.modified != nil && $0.bytes==values.fileSize && $0.modified==date
                }){
                    item.pinned=pinned
                    items.append(item)
                }else{
                    items.append(summary(try load(id),values,pinned))
                }
            }catch{unavailable+=1}
        }
        items.sort{
            let a=order[$0.id] ?? Int.max,b=order[$1.id] ?? Int.max
            return a==b ? ($0.date == $1.date ? $0.id<$1.id : $0.date>$1.date) : a<b
        }
        observed=Dictionary(uniqueKeysWithValues:items.map{($0.id,$0)})
        return (items,unavailable,indexFailure)
    }
    private func write(_ items:[Recent])throws{
        indexFailure=true
        if manager.fileExists(atPath:index.path){_=try info(index)}
        try JSONEncoder().encode(items).write(to:index,options:.atomic)
        indexFailure=false
    }
    func save(_ project:Project)throws {
        lock.lock();defer{lock.unlock()}
        guard !project.demo else{throw Issue(tr("示例项目无法覆盖。","A demo cannot be overwritten."))}
        let file=try url(project.id)
        try ensureDirectory()
        var items=catalogue().items
        let old=items.firstIndex{$0.id==project.id}
        let pinned=old.flatMap{items[$0].pinned} ?? false
        if let i=old{items.remove(at:i)}
        try JSONEncoder().encode(project).write(to:file,options:.atomic)
        // The atomic project write is the commit point. An index-only error
        // must never cause the caller to clean up completed output files.
        do {
            let entry=summary(project,try info(file),pinned)
            observed[project.id]=entry
            items.insert(entry,at:old ?? 0)
            try write(items)
        } catch {indexFailure=true}
    }
    func togglePin(_ id:String)throws {
        lock.lock();defer{lock.unlock()}
        var items=catalogue().items
        guard let i=items.firstIndex(where:{$0.id==id}) else{throw Issue(tr("找不到项目。","Project unavailable."))}
        items[i].pinned = !(items[i].pinned ?? false)
        try write(items)
    }
    func trash(_ id:String,relocate:(URL)throws->Void = { file in
        try FileManager.default.trashItem(at:file,resultingItemURL:nil)
    })throws {
        lock.lock();defer{lock.unlock()}
        let file=try url(id)
        _=try info(file)
        let items=catalogue().items
        guard items.contains(where:{$0.id==id}) else{throw Issue(tr("找不到项目。","Project unavailable."))}
        try relocate(file)
        // The original has already been moved. The directory scan also handles
        // a read-only index, and will rediscover a file put back from the Trash.
        try? write(items.filter{$0.id != id})
    }
}

