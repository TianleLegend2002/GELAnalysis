import Cocoa
import WebKit
import UniformTypeIdentifiers

let fm=FileManager.default
let resources=Bundle.main.resourceURL!
// Absent or invalid preferences start in English on every system locale.
func wantsChinese() -> Bool { UserDefaults.standard.string(forKey:"GELSeqLanguage") == "zh" }
var zh=wantsChinese()
func tr(_ a:String,_ b:String)->String{zh ? a:b}
func json<T:Encodable>(_ value:T)throws ->String { String(decoding:try JSONEncoder().encode(value),as:UTF8.self) }
struct AnalysisOptions:Codable{
    let name:String,tech:String,molecule:String,note:String,plan:Plan
}
let standard=AnalysisOptions(name:"",tech:"",molecule:"",note:"",plan:Plan())
func projectDirectory(in support:URL)->URL {
    let current=support.appendingPathComponent("GELAnalysis/Projects",isDirectory:true)
    let previous=support.appendingPathComponent("GELSeq/Projects",isDirectory:true)
    return !fm.fileExists(atPath:current.path) && fm.fileExists(atPath:previous.path) ? previous : current
}
#if QA
let home=URL(fileURLWithPath:ProcessInfo.processInfo.environment["QA_DIR"]!).appendingPathComponent("ExampleProjects",isDirectory:true)
#else
// Retain the original library on upgrades, without moving a live project.
let home=projectDirectory(in:fm.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0])
#endif
let projectLibrary=ProjectLibrary(directory:home)
func allRecent()->[Recent] {projectLibrary.catalogue().items}
func saveProject(_ p:Project)throws{try projectLibrary.save(p)}
func expand(_ urls:[URL])->[URL] {
    var result=[URL]()
    for u in urls {
        if u.hasDirectoryPath {
            let children=(try? fm.contentsOfDirectory(at:u,includingPropertiesForKeys:nil,options:.skipsHiddenFiles)) ?? []
            result+=children.filter{!$0.hasDirectoryPath && isSupported($0)}
        }else{result.append(u)}
    }
    return result
}
class Draggable:NSView{
    override func mouseDown(with event:NSEvent){if event.clickCount==2{window?.zoom(nil)}else{window?.performDrag(with:event)}}
}
class DropWeb:WKWebView {
    var acceptsDrop=true
    var send:((String,Any)->Void)?
    var dropped:(([URL])->Void)?
    func files(_ info:NSDraggingInfo)->[URL] {
        info.draggingPasteboard.readObjects(forClasses:[NSURL.self],options:[.urlReadingFileURLsOnly:true]) as? [URL] ?? []
    }
    override func draggingEntered(_ sender:NSDraggingInfo)->NSDragOperation {
        if !acceptsDrop || files(sender).isEmpty{return []}
        send?("drag",true);return .copy
    }
    override func draggingUpdated(_ sender:NSDraggingInfo)->NSDragOperation {!acceptsDrop || files(sender).isEmpty ? []:.copy}
    override func draggingExited(_ sender:NSDraggingInfo?){send?("drag",false)}
    override func prepareForDragOperation(_ sender:NSDraggingInfo)->Bool { acceptsDrop && !files(sender).isEmpty }
    override func performDragOperation(_ sender:NSDraggingInfo)->Bool {
        send?("drag",false);let urls=files(sender)
        if acceptsDrop && !urls.isEmpty{dropped?(urls);return true};return false
    }
}
final class App:NSObject,NSApplicationDelegate,NSWindowDelegate,WKScriptMessageHandler,WKNavigationDelegate,WKUIDelegate {
    var windowState="idle",closeApproved=false
    var window:NSWindow!,web:DropWeb!
    var job:Job?,active:Project?,demoCache:Project?,pending=[URL]()
    var fileHistory=[[URL]]()
    var sampledColor:NSColorSampler?
    var summaryActive=false
    var apiKey="",model="gpt-5-mini",apiTask:URLSessionDataTask?
    
    func applicationDidFinishLaunching(_ notification:Notification){
        #if QA
        NSApp.setActivationPolicy(.accessory)
        if let phase=ProcessInfo.processInfo.environment["TOUR_PHASE"] {
            precondition(Bundle.main.bundleIdentifier?.hasPrefix("app.gelseq.testing.tour.") == true)
            if phase=="fresh" || phase=="skip" {
                UserDefaults.standard.removeObject(forKey:"GELSeqLanguage")
                UserDefaults.standard.removeObject(forKey:"theme")
            }
        } else {
            UserDefaults.standard.set("zh",forKey:"GELSeqLanguage")
            UserDefaults.standard.set("light",forKey:"theme")
        }
        UserDefaults.standard.removeObject(forKey:"plotStyle")
        zh=wantsChinese()
        #else
        NSApp.setActivationPolicy(.regular)
        #endif
        UserDefaults.standard.register(defaults:["directDrop":true])
        menu()
        let rect=NSScreen.main?.visibleFrame ?? NSRect(x:0,y:0,width:1440,height:900)
        let sz=NSSize(width:min(1330,rect.width-40),height:min(870,rect.height-42))
        window=NSWindow(contentRect:NSRect(origin:.zero,size:sz),styleMask:[.titled,.closable,.miniaturizable,.resizable,.fullSizeContentView],backing:.buffered,defer:false)
        window.delegate=self;window.title="GELAnalysis · Beta 1.0";window.titleVisibility = .hidden;window.titlebarAppearsTransparent=true
        window.titlebarSeparatorStyle = .none;window.isReleasedWhenClosed=false;window.minSize=NSSize(width:950,height:620)
        window.center();window.setFrameAutosaveName("GELSeqMain");setTheme(UserDefaults.standard.string(forKey:"theme") ?? "light")
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self,name:"desktop")
        let container=NSView(frame:NSRect(origin:.zero,size:window.frame.size));window.contentView=container
        web=DropWeb(frame:container.bounds,configuration:config)
        web.autoresizingMask=[.width,.height];web.navigationDelegate=self;web.uiDelegate=self
        web.registerForDraggedTypes([.fileURL]);web.send={[weak self] t,v in self?.send(t,v)}
        web.dropped={[weak self] urls in self?.add(urls)}
        container.addSubview(web)
        let bar=Draggable(frame:NSRect(x:0,y:container.bounds.height-36,width:container.bounds.width-350,height:36))
        bar.autoresizingMask=[.width,.minYMargin];container.addSubview(bar)
        let root=resources.appendingPathComponent("Web")
        web.loadFileURL(root.appendingPathComponent("index.html"),allowingReadAccessTo:root)
        #if QA
        window.setFrameOrigin(NSPoint(x:rect.maxX+40,y:rect.minY))
        window.orderBack(nil)
        qaStart(self)
        #else
        window.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
        #endif
    }
    func allowClose(_ decide:(Bool)->Bool)->Bool {
        if closeApproved || (windowState=="idle" && job==nil){return true}
        return decide(job != nil || windowState=="busy")
    }
    func confirmClose()->Bool {
        #if QA
        return true
        #else
        return allowClose { running in
            let alert=NSAlert()
            alert.messageText=running ? tr("停止当前任务并退出？","Stop the current task and quit?"):tr("放弃本次设置并退出？","Discard this setup and quit?")
            alert.addButton(withTitle:running ? tr("继续运行","Keep running"):tr("继续编辑","Keep editing"))
            alert.addButton(withTitle:tr("退出","Quit")).hasDestructiveAction=true
            return alert.runModal() == .alertSecondButtonReturn
        }
        #endif
    }
    func windowShouldClose(_ sender:NSWindow)->Bool {
        guard confirmClose() else{return false}
        closeApproved=true
        return true
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool{true}
    func applicationShouldTerminate(_ sender:NSApplication) -> NSApplication.TerminateReply {
        guard confirmClose() else{return .terminateCancel}
        guard let job else{return .terminateNow}
        closeApproved=true
        job.cancel()
        func waitForCleanup(){
            if self.job == nil{sender.reply(toApplicationShouldTerminate:true)}
            else { DispatchQueue.main.asyncAfter(deadline:.now()+0.1){waitForCleanup()} }
        }
        DispatchQueue.main.async{waitForCleanup()}
        return .terminateLater
    }
    func applicationWillTerminate(_ notification:Notification){job?.cancel();apiTask?.cancel()}
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void) {
        let local=resources.appendingPathComponent("Web/index.html").standardizedFileURL.path
        decisionHandler(action.request.url?.standardizedFileURL.path==local && action.request.url?.isFileURL==true ? .allow:.cancel)
    }
    // File inputs are restricted to the local top-level page. The renderer
    // receives only user-chosen files and performs its own schema checks.
    func webView(_ webView:WKWebView, runOpenPanelWith parameters:WKOpenPanelParameters,
                 initiatedByFrame frame:WKFrameInfo, completionHandler:@escaping ([URL]?) -> Void) {
        let page=resources.appendingPathComponent("Web/index.html").standardizedFileURL
        guard webView === web, frame.isMainFrame, webView.url?.standardizedFileURL == page else {
            completionHandler(nil);return
        }
        let panel=NSOpenPanel()
        panel.canChooseFiles=true;panel.canChooseDirectories=false
        panel.allowsMultipleSelection=parameters.allowsMultipleSelection
        panel.title=parameters.allowsMultipleSelection ? tr("选择计数表","Select count tables") : tr("选择样本登记表","Select a sample ledger")
        panel.allowedContentTypes=["csv","tsv"].compactMap{UTType(filenameExtension:$0)}
        panel.beginSheetModal(for:window){r in completionHandler(r == .OK ? panel.urls : nil)}
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){webView.reload()}
    func setTheme(_ name:String){
        window.appearance=name=="system" ? nil:NSAppearance(named:name=="dark" ? .darkAqua:.aqua)
    }
    func roundSource(_ id:String,token:String){
        guard UUID(uuidString:id) != nil,allRecent().contains(where:{$0.id==id}) else{send("roundSource",["token":token,"raw":""]);return}
        DispatchQueue.global(qos:.userInitiated).async{
            let text=(try? String(decoding:projectLibrary.data(id),as:UTF8.self)) ?? ""
            DispatchQueue.main.async{self.send("roundSource",["token":token,"raw":text])}
        }
    }
    func auxiliary(_ kind:String){
        let types=["table":["csv","tsv","xlsx","txt"],"chemical":["cdx","cdxml","mol","sdf","smi","txt","png","jpg","jpeg","webp"],"project":["json"],"selection":["csv","tsv","txt","xlsx"]]
        guard let extensions=types[kind] else{return}
        let panel=NSOpenPanel()
        panel.canChooseDirectories=false;panel.allowsMultipleSelection=false
        panel.allowedContentTypes=extensions.compactMap{UTType(filenameExtension:$0)}
        panel.beginSheetModal(for:window){result in
            guard result == .OK,let u=panel.url else{return}
            let cap=kind=="project" ? 128 : 24
            guard fileSize(u)>0,fileSize(u)<=cap*1024*1024 else{self.send("error",tr("文件为空或超过 \(cap) MiB。","File empty or over \(cap) MiB."));return}
            do{self.send("aux",["kind":kind,"name":u.lastPathComponent,"data":try Data(contentsOf:u).base64EncodedString()])}
            catch{self.fail(error)}
        }
    }
    func menu(){
        let main=NSMenu()
        func submenu(_ name:String)->NSMenu {let item=main.addItem(withTitle:name,action:nil,keyEquivalent:"");let sub=NSMenu(title:name);item.submenu=sub;return sub}
        func add(_ m:NSMenu,_ title:String,_ key:String,_ cmd:String){
            let item=m.addItem(withTitle:title,action:#selector(act(_:)),keyEquivalent:key);item.target=self;item.representedObject=cmd
        }
        let app=submenu("GELAnalysis")
        app.addItem(withTitle:tr("关于 GELAnalysis","About GELAnalysis"),action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        add(app,tr("设置…","Settings…"),",","settings");app.addItem(.separator())
        app.addItem(withTitle:tr("隐藏 GELAnalysis","Hide GELAnalysis"),action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        app.addItem(withTitle:tr("退出 GELAnalysis","Quit GELAnalysis"),action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let file=submenu(tr("文件","File"));add(file,tr("新建分析…","New analysis…"),"n","new");add(file,tr("导入文件…","Import files…"),"o","open")
        add(file,tr("本地项目…","Local projects…"),"l","history")
        add(file,tr("导出…","Export…"),"e","export");add(file,tr("打印报告…","Print report…"),"p","print")
        file.addItem(.separator());file.addItem(withTitle:tr("关闭窗口","Close window"),action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit=submenu(tr("编辑","Edit"))
        for (title,key,action) in [(tr("撤销","Undo"),"z","undo:"),(tr("重做","Redo"),"Z","redo:"),(tr("剪切","Cut"),"x","cut:"),(tr("复制","Copy"),"c","copy:"),(tr("粘贴","Paste"),"v","paste:"),(tr("全选","Select All"),"a","selectAll:")]{
            edit.addItem(withTitle:title,action:Selector(action),keyEquivalent:key)
        }
        let win=submenu(tr("窗口","Window"))
        win.addItem(withTitle:tr("最小化","Minimize"),action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        win.addItem(withTitle:tr("缩放","Zoom"),action:#selector(NSWindow.performZoom(_:)),keyEquivalent:"")
        NSApp.windowsMenu=win
        let help=submenu(tr("帮助","Help"));add(help,tr("新手引导","Guided tour"),"","onboarding");add(help,tr("操作手册","Manual"),"?","manual");add(help,tr("载入示例","Open demo"),"","demo")
        NSApp.mainMenu=main
    }
    @objc func act(_ sender:NSMenuItem){send("command",sender.representedObject as? String ?? "")}
    func send(_ type:String,_ data:Any=""){
        web.callAsyncJavaScript("window.receive(type, payload)",arguments:["type":type,"payload":data],in:nil,in:.page){r in
            if case .failure(let error)=r {
               #if QA
               NSLog("GELAnalysis view %@: %@",type,error as NSError)
               #else
               NSLog("GELAnalysis view: %@",error.localizedDescription)
               #endif
           }
        }
    }
    func fail(_ error:Error){send("error",error.localizedDescription)}
    func recent(){
        let state=projectLibrary.catalogue()
        send("libraryIssues",["unavailable":state.unavailable,"indexFailure":state.indexFailure] as [String:Any])
        if let r=try? json(state.items){send("recent",r)}
    }
    func show(_ project:Project){
        if summaryActive{apiTask?.cancel()}
        fileHistory.removeAll();pending=[]
        active=project;recent()
        do{send("project",try json(project))}catch{fail(error)}
    }
    func open(_ id:String){
        guard job==nil else{return}
        if id=="demo" {
            if let demoCache{show(demoCache);return}
            run(expand([resources.appendingPathComponent("Examples/Demo",isDirectory:true)]),standard,demo:true)
        }else if id=="counts" {
            run([resources.appendingPathComponent("Examples/Counts.csv")],standard,demo:true)
        }else if UUID(uuidString:id) != nil {
            do{show(try projectLibrary.load(id))}
            catch{fail(error);if active==nil{open("demo")}}
        }
    }
    func remove(_ id:String){
        guard UUID(uuidString:id) != nil,job==nil,let p=allRecent().first(where:{$0.id==id}) else{return}
        let alert=NSAlert()
        alert.messageText=tr("将「\(p.name)」移到废纸篓？","Move “\(p.name)” to the Trash?")
        alert.informativeText=tr("原始文件和导出副本会保留。可在废纸篓中还原项目。","Source files and exports will stay in place. You can put the project back from the Trash.")
        alert.addButton(withTitle:tr("取消","Cancel"))
        alert.addButton(withTitle:tr("移到废纸篓","Move to Trash")).hasDestructiveAction=true
        alert.beginSheetModal(for:window){result in
            if result == .alertSecondButtonReturn {
                do {
                    try projectLibrary.trash(id)
                    self.recent();if self.active?.id==id{self.open("demo")}
                }catch{self.fail(error)}
            }
        }
    }
    func rememberFiles(){
        guard !pending.isEmpty else{return}
        if fileHistory.count >= 12 { fileHistory.removeFirst() }
        fileHistory.append(pending)
    }
    func updatePending(){
        send("fileUndo",!fileHistory.isEmpty)
        send("files",pending.map{["name":$0.lastPathComponent,"size":fileSize($0)] as [String:Any]})
    }
    func add(_ urls:[URL]){
        guard job==nil else{return}
        let new=expand(urls)
        if new.filter({$0.pathExtension.lowercased()=="dna"}).count>1{
            send("error",tr("请一次选择一个 SnapGene 模板。","Choose one SnapGene template at a time."));return
        }
        if let u=new.first(where:{$0.pathExtension.lowercased()=="dna"}) {template(u)}
        let input=new.filter{isSupported($0)}
        guard !input.isEmpty else{if !new.contains(where:{$0.pathExtension.lowercased()=="dna"}){send("error",tr("没有支持的文件。","No supported files found."))};return}
        fileHistory.removeAll()
        for u in input where !pending.contains(u) {pending.append(u)}
        updatePending()
        let skip=new.filter{!isSupported($0) && $0.pathExtension.lowercased() != "dna"}
        if !skip.isEmpty{send("toast",tr("已忽略 \(skip.count) 个不支持的文件","Skipped \(skip.count) unsupported files"))}
    }
    func template(_ url:URL){
        do{send("template",try json(loadTemplate(url)))}catch{fail(error)}
    }
    func pick(_ kind:String) {
        guard job==nil else{return}
        let panel=NSOpenPanel();panel.canChooseDirectories=kind=="data";panel.allowsMultipleSelection=kind=="data"
        panel.title=kind=="template" ? tr("选择建库模板","Choose a library template") : kind=="barcodes" ? tr("选择样本与 Barcode 表","Choose a barcode list"):tr("选择测序文件、计数表和样本表","Select read files, counts and sample sheets")
        let ext=kind=="template" ? ["dna","fna","fasta","fa","txt"] : kind=="barcodes" ? sheets:seqTypes+sheets+["gz","dna"]
        panel.allowedContentTypes=ext.compactMap{UTType(filenameExtension:$0)}
        panel.beginSheetModal(for:window){[weak self] r in
            guard r == .OK,let self,let u=panel.urls.first else{return}
            if kind=="template"{self.template(u)}
            else if kind=="barcodes"{
                do{
                    var rows=[String]()
                    try TableReader.rows(u){r in
                        guard r.count==2,rows.count<65 else{throw Issue(tr("请选择两列的样本 / Barcode 表。","Use a two-column sample / barcode sheet."))}
                        rows.append(r.joined(separator:","))
                    }
                    self.send("barcodes",rows.joined(separator:"\n"))
                }catch{self.fail(error)}
            }else{self.add(panel.urls)}
        }
    }
    func begin(_ options:AnalysisOptions){
        guard !pending.isEmpty,job==nil else{return}
        if options.plan.active && options.plan.save {
            let panel=NSOpenPanel();panel.canChooseFiles=false;panel.canChooseDirectories=true;panel.canCreateDirectories=true
            panel.prompt=tr("选择输出位置","Choose destination")
            panel.beginSheetModal(for:window){r in
                guard r == .OK,let url=panel.url else{return}
                self.run(self.pending,options,output:url.appendingPathComponent("GELAnalysis-"+UUID().uuidString.prefix(8),isDirectory:true))
            }
        }else{run(pending,options)}
    }
    func run(_ urls:[URL],_ opt:AnalysisOptions,demo:Bool=false,output:URL?=nil) {
        guard job==nil else{return}
        let j=Job();job=j;send("busy",true)
        j.progress={[weak self,weak j] name,p,n in
            DispatchQueue.main.async{ if let self,let j,j===self.job{self.send("progress",["file":name,"fraction":p,"reads":n])} }
        }
        DispatchQueue.global(qos:.userInitiated).async{
            var created=false
            do{
                if let output{try fm.createDirectory(at:output,withIntermediateDirectories:false,attributes:[.posixPermissions:0o700]);created=true}
                var p=try j.analyze(urls,name:opt.name,tech:opt.tech,molecule:opt.molecule,note:opt.note,demo:demo,plan:opt.plan,output:output)
                if demo {p.id=p.entries.first?.kind=="Counts" ? "counts" : "demo"}
                try j.check()
                if let output {try JSONEncoder().encode(p).write(to:output.appendingPathComponent("manifest.json"),options:.atomic)}
                if !demo {try saveProject(p)}
                DispatchQueue.main.async{
                    self.job=nil
                    if !demo{self.pending=[]}
                    if p.id=="demo"{self.demoCache=p}
                    self.send("busy",false);self.show(p)
                }
            }catch{
                if created,let output{try? fm.removeItem(at:output)}
                DispatchQueue.main.async{
                    self.job=nil;self.send("busy",false)
                    if !(error is CancellationError){self.fail(error)}
                }
            }
        }
    }
    func save(_ format:String,_ content:String,batch:Bool=false) {
        guard let active,["csv","html","json","svg","tsv","docx","xlsx","mol","cdxml","smi","zip"].contains(format) else{return}
        let binary=["docx","xlsx","zip"].contains(format)
        guard let bytes=binary ? Data(base64Encoded:content) : Data(content.utf8),!binary || bytes.prefix(2)==Data([80,75]) else{send("error",tr("Office 导出失败","Invalid Office export"));return}
        #if QA
        try? bytes.write(to:home.deletingLastPathComponent().appendingPathComponent("report."+format))
        #else
        let p=NSSavePanel();p.canCreateDirectories=true
        p.nameFieldStringValue=batch ? "GELAnalysis-counts."+format : String(active.name.replacingOccurrences(of:#"[/:\r\n]"#,with:"-",options:.regularExpression).prefix(72))+"-GELAnalysis."+format
        if let type=UTType(filenameExtension:format){p.allowedContentTypes=[type]}
        p.beginSheetModal(for:window){r in
            guard r == .OK,let url=p.url else{return}
            do{try bytes.write(to:url,options:.atomic);self.send("toast",tr("导出成功","Export complete"))}
            catch{self.fail(error)}
        }
        #endif
    }
    func printReport(){
        let settings=NSPrintInfo.shared.copy() as! NSPrintInfo
        settings.horizontalPagination = .fit;settings.verticalPagination = .automatic
        settings.topMargin=28;settings.bottomMargin=28;settings.leftMargin=30;settings.rightMargin=30
        web.printOperation(with:settings).runModal(for:window,delegate:nil,didRun:nil,contextInfo:nil)
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame,let obj=message.body as? [String:Any],let cmd=obj["cmd"] as? String else{return}
        let text=obj["text"] as? String ?? ""
        switch cmd {
        case "windowState":
            if ["idle","setup","busy"].contains(text){
                windowState=text
                web.acceptsDrop=obj["drop"] as? Bool == true && job==nil
            }
        case "ready":
            windowState="idle";web.acceptsDrop=true
            let styles=(try? String(contentsOf:resources.appendingPathComponent("Web/style.css"),encoding:.utf8)) ?? ""
            send("config",["showTour":!UserDefaults.standard.bool(forKey:"GELAnalysisTourShownV1"),"theme":UserDefaults.standard.string(forKey:"theme") ?? "light","plotStyle":UserDefaults.standard.string(forKey:"plotStyle") ?? "","styles":styles,"lang":zh ? "zh":"en","model":model,"hasKey":!apiKey.isEmpty,"localAI":Assistant.available,"quick":UserDefaults.standard.bool(forKey:"directDrop")] as [String:Any])
            #if QA
            open("demo")
            #else
            if let active {show(active)}else{open(allRecent().first?.id ?? "demo")}
            #endif
        case "tourShown":UserDefaults.standard.set(true,forKey:"GELAnalysisTourShownV1")
        case "theme":setTheme(text);UserDefaults.standard.set(text,forKey:"theme")
        case "plotStyle":if text.utf8.count<16384{UserDefaults.standard.set(text,forKey:"plotStyle")}
        case "eyedrop":
            sampledColor=NSColorSampler()
            sampledColor?.show{color in
                self.sampledColor=nil
                guard let c=color?.usingColorSpace(.sRGB) else{return}
                let rgb=String(format:"#%02X%02X%02X",Int(round(255*c.redComponent)),Int(round(255*c.greenComponent)),Int(round(255*c.blueComponent)))
                self.send("pickedColor",rgb)
            }
        case "aux":auxiliary(text)
        case "roundSource":roundSource(text,token:obj["token"] as? String ?? "")
        case "interpret":interpret(text)
        case "regionLocal":
            Task{let i=await Assistant.region(text);self.send("regionLocal",i)}
        case "quick":UserDefaults.standard.set(text=="true",forKey:"directDrop")
        case "lang":
            guard text=="zh" || text=="en" else {return}
            zh=text=="zh";UserDefaults.standard.set(text,forKey:"GELSeqLanguage");menu()
        case "pick":pick(text)
        case "removeFile":
            if let i=Int(text),pending.indices.contains(i){rememberFiles();pending.remove(at:i);updatePending()}
        case "clearSelection":
            rememberFiles();pending=[];updatePending()
        case "restoreFiles":
            if let files=fileHistory.last{
                guard files.allSatisfy({fm.isReadableFile(atPath:$0.path)}) else{
                    send("error",tr("原文件已移动或无法读取。","A file has moved or cannot be read."));return
                }
                fileHistory.removeLast();pending=files;updatePending()
            }
        case "fixture":
            let box=resources.appendingPathComponent("Examples/Template-test")
            fileHistory.removeAll();pending=[box.appendingPathComponent("Test.fastq")]
            send("fixture");updatePending()
            send("barcodes",(try? String(contentsOf:box.appendingPathComponent("barcodes.csv"),encoding:.utf8)) ?? "")
            template(box.appendingPathComponent("Mock-library.dna"))
        case "clear":pending=[];fileHistory.removeAll()
        case "preview": do{preview(try JSONDecoder().decode(AnalysisOptions.self,from:Data(text.utf8)))}catch{fail(error)}
        case "run":
            do{begin(try JSONDecoder().decode(AnalysisOptions.self,from:Data(text.utf8)))}catch{fail(error)}
        case "cancel":job?.cancel()
        case "refreshProjects":recent()
        case "pin":
            do{try projectLibrary.togglePin(text);recent()}catch{fail(error)}
        case "libraryFolder":
            do{try projectLibrary.ensureDirectory();NSWorkspace.shared.open(home)}catch{fail(error)}
        case "project":open(text)
        case "remove":remove(text)
        case "save":save(obj["format"] as? String ?? "",text,batch:obj["batch"] as? Bool == true)
        case "print":printReport()
        case "manualPDF":
            let file=resources.appendingPathComponent("Manual/GELAnalysis-Manual-"+(zh ? "zh-CN":"en")+".pdf")
            #if QA
            send("toast",fm.fileExists(atPath:file.path) ? file.lastPathComponent : "Missing PDF")
            #else
            if !NSWorkspace.shared.open(file){send("error",tr("无法打开 PDF 手册。","Could not open the PDF manual."))}
            #endif
        case "examples":NSWorkspace.shared.open(resources.appendingPathComponent("Examples"))
        case "output":if let active,!active.output.isEmpty {NSWorkspace.shared.open(URL(fileURLWithPath:active.output,isDirectory:true))}
        case "rename":
            do{
                let item=try JSONDecoder().decode(RenameRequest.self,from:Data(text.utf8))
                guard !item.name.trim.isEmpty else{return}
                var project=try projectLibrary.load(item.id)
                project.name=String(item.name.trim.prefix(100))
                try saveProject(project)
                if self.active?.id==item.id{self.active?.name=project.name}
                send("renamed",["id":project.id,"name":project.name])
                recent()
            }catch{fail(error)}
        case "route":
            Task {let result=await Assistant.route(text);self.send("intent",["question":text,"answer":result])}
        case "key":keyDialog()
        case "ai":askAI(text)
        case "cancelSummary":if summaryActive{apiTask?.cancel()}
        case "reference":
            if text.utf8.count<110,text.range(of:#"^10\.\d{4,9}/[0-9a-zA-Z._/-]+$"#,options:.regularExpression) != nil,
               let url=URL(string:"https://doi.org/"+text){NSWorkspace.shared.open(url)}
        case "search":
            var c=URLComponents(string:"https://pubmed.ncbi.nlm.nih.gov/")!
            c.queryItems=[URLQueryItem(name:"term",value:String(text.prefix(250)))]
            if let u=c.url{NSWorkspace.shared.open(u)}
        default:break
        }
    }
}
let application=NSApplication.shared
let delegate=App()
application.delegate=delegate
application.run()
