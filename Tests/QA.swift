import Cocoa
import WebKit
func qaStart(_ a:App){
    // Guided launch is covered by the separate two-launch TourQA run.
    UserDefaults.standard.set(true,forKey:"GELAnalysisTourShownV1")
    a.windowState="idle"
    precondition(a.allowClose{ _ in preconditionFailure("Unexpected close prompt") })
    a.windowState="setup"
    precondition(!a.allowClose{ running in precondition(!running);return false })
    a.windowState="busy"
    precondition(a.allowClose{ running in precondition(running);return true })
    a.windowState="idle"
    a.window.setContentSize(NSSize(width:1330,height:864))
    setbuf(stdout, nil)
    let out=URL(fileURLWithPath:ProcessInfo.processInfo.environment["QA_DIR"]!)
    func script(_ s:String,_ done:@escaping ()->Void){
        if s.first=="@"{
            let js="""
            const ensure=(cond,label)=>{if(!cond)throw Error(label||'Check failed')};
            const ready=async(test)=>{for(let i=0;i<100;i++){if(test())return;await new Promise(r=>setTimeout(r,40))}throw Error('Timeout: '+document.body.innerText.slice(-280))};
            """+String(s.dropFirst())
            a.web.callAsyncJavaScript(js,arguments:[:],in:nil,in:.page){result in
                switch result{
                case .failure(let err): print("JS_ERROR",err as NSError)
                case .success(let value): print("VERIFY",value)
                }
                done()
            }
            return
        }
        a.web.evaluateJavaScript(s){res,err in
            if let err{print("JS_ERROR",err.localizedDescription,err as NSError)}
            if let res{print("DOM",res)}
            done()
        }
    }
    let scratch=out.appendingPathComponent("Profile-\(UUID().uuidString)")
    let newData=scratch.appendingPathComponent("GELAnalysis/Projects")
    let legacyData=scratch.appendingPathComponent("GELSeq/Projects")
    precondition(projectDirectory(in:scratch).path==newData.path)
    try! fm.createDirectory(at:legacyData,withIntermediateDirectories:true)
    precondition(projectDirectory(in:scratch).path==legacyData.path)
    try! fm.createDirectory(at:newData,withIntermediateDirectories:true)
    precondition(projectDirectory(in:scratch).path==newData.path)
    // Exercise recovery only inside the test profile. Never touch the user's Trash.
    do {
        let lib=ProjectLibrary(directory:scratch.appendingPathComponent("LibraryTests"))
        var one=Entry(file:"first.file",sample:"Alpha",kind:"Counts")
        one.reads=7
        var two=Entry(file:"second.file",sample:"Beta",kind:"Counts")
        two.reads=3;two.warning="example"
        var first=Project(name:"Alpha",entries:[one,two],notices:["test"])
        let second=Project(name:"Beta",entries:[two],notices:[])
        let scoped=PublicSummary(first,index:0)
        precondition(scoped?.files==1 && scoped?.tableCount==7 && scoped?.warningCount==0)
        precondition(PublicSummary(first)?.tableCount==10 && PublicSummary(first,index:2)==nil)
        let cache=lib.directory.appendingPathComponent("library.json")
        try lib.save(first);try lib.togglePin(first.id)
        first.name="Renamed";try lib.save(first)
        let original=lib.catalogue().items[0]
        precondition(original.pinned==true && original.name=="Renamed")
        try lib.save(second)
        try JSONEncoder().encode([original,original]).write(to:cache)
        precondition(lib.catalogue().items.map{$0.id} == [first.id,second.id])
        try Data("{".utf8).write(to:cache)
        precondition(lib.catalogue().items.count==2)
        try fm.removeItem(at:cache)
        let bad=try lib.url(UUID().uuidString)
        try Data("damaged".utf8).write(to:bad)
        let list=lib.catalogue()
        precondition(list.unavailable==1 && list.items.count==2)
        let source=try lib.url(first.id)
        let parked=scratch.appendingPathComponent("simulated-trash.json")
        do{try lib.trash(first.id){_ in throw Issue("Test cancellation")};preconditionFailure()}catch{}
        precondition(fm.fileExists(atPath:source.path))
        try lib.trash(first.id){try fm.moveItem(at:$0,to:parked)}
        precondition(lib.catalogue().items.count==1)
        try fm.moveItem(at:parked,to:source)
        let bytes=try Data(contentsOf:bad)
        precondition(lib.catalogue().items.count==2 && bytes==Data("damaged".utf8))
        try fm.removeItem(at:cache)
        try fm.createDirectory(at:cache,withIntermediateDirectories:false)
        first.name="Saved without an index"
        try lib.save(first)
        let recovered=try ProjectLibrary(directory:lib.directory).load(first.id)
        precondition(recovered.name==first.name && lib.catalogue().indexFailure)
        do{try lib.togglePin(first.id);preconditionFailure()}catch{}
        try fm.removeItem(at:cache)
        try lib.togglePin(first.id)
        precondition(!lib.catalogue().indexFailure)
        print("PASS committed project survives index write failure and can be pinned after repair")
        print("PASS scope totals, pinned rename, damaged and missing index, partial rows, trash failure and restore")
    }catch{fatalError("Local catalogue test failed: \\(error)")}
    let test=Data(#"{"output":[{"content":[{"type":"output_text","text":"OK"}]}]}"#.utf8)
    precondition(readResponse(test)=="OK" && readResponse(Data()).isEmpty)
    let checkOverview="const header=$('.hero'),title=$('.hero h1');ensure(header.textContent===title.textContent&&!$('.hero .badge')&&header.offsetHeight===title.offsetHeight&&!!$('.hero + .kpis'),'Overview header');ensure($$('.kpi').length===4&&$$('.kpi').every(el=>el.childElementCount===2&&el.lastElementChild.matches('.metric')),'Overview metrics');return title.textContent"
    var steps=[("overview","@"+checkOverview),("download","download('html');download('csv');download('tsv');download('json');chartSVG(document.querySelector('[data-go=svg]'));JSON.stringify([P.id,localAI])"),
    ("library","command('page','library'); 'library'"),("compare","command('page','compare');'compare'"),
    ("settings","command('settings');'settings'"),
    ("new","closeDialog();command('page','overview');command('new');command('mode','template');'new'"),("english","@closeDialog();lang='en';shell();"+checkOverview),("qc","command('page','qc');'qc'"),("report","command('page','report');respond('quality');'report'"),("manual-zh","@lang='zh';command('page','manual');await ready(()=>!!$('.guideOriginal.isReady img'));return 'Chinese manual image'"),
    ("manual","@lang='en';command('page','manual');await ready(()=>!!$('.guideOriginal.isReady img'));return 'English manual image'"),("fixture","lang='zh';shell();command('fixture');'fixture'"),("preview","JSON.stringify(runOptions());command('preview');'preview'"),("trim","console.log(previewData);command('run');'trim'"),("detail","command('detail','0');'detail'"),("html","closeDialog();JSON.stringify([P.entries.map(e=>e.bases),P.flows,reportHTML().length,toCSV(current()).length])"),("saved","command('project',P.id);'saved'"),("counts","command('project','counts');'counts'"),("countTab","command('page','library');'countTab'"),("small","lang='zh';command('project','demo');'demo'")]
    let workbook = try! Data(contentsOf: resources.appendingPathComponent("Examples/Practice/Tables/Tags-Structures.xlsx")).base64EncodedString()
    let checks=[
      ("round","@window.fallbacks=0;const source=engineFor;engineFor=(k)=>{const m=source(k);return {...m,analyze(...args){window.fallbacks++;return m.analyze(...args)}}};command('page','round');await ready(()=>!!studio.result);ensure(studio.result.rows.length===44,'Wrong molecule count');ensure(!$('.heading p')&&$$('.statsline strong').length===4&&!$('.statsline small'),'Round header or metrics');return studio.result.total"),
      ("help-round","@command('contextHelp');ensure(!!$('.helpDrawer')&&bookState.topic==='round'&&$('#root').inert);leaveOverlay();ensure(!$('#root').inert&&studio.result);return 'Help'"),
      ("figure-zoom","@await studioCommand('figExpand','',$('[data-go=figExpand]'));$('#figureZoom').value='200';scaleFigure();ensure($('.zoomFigure svg').clientWidth===1820,'Zoom');leaveOverlay();return '200%'"),
      ("cluster","@command('roundTab','clusters');ensure($$('.publication').length===2,'Cluster plots')"),
      ("member","@command('chooseCluster','C001');ensure(studio.cluster==='C001')"),
      ("positions","@command('logoGroup','C001');ensure(!!$('#logoLen'));"),
      ("format","@stylePanel();ensure(!!$('#fontName'))"),
      ("set-round","@leaveOverlay();command('roundTab','abundance');command('adjustRound');ensure(!!$('#adjustTop'))"),
      ("excel","@leaveOverlay();await resultExport('xlsx');return 'spreadsheet'"),
      ("word","@await resultExport('docx');return 'document'"),
      ("vectors","@await resultExport('zip');return 'vector archive'"),
      ("del","@command('simType');await ready(()=>studio.result?.spec.kind==='small');await ready(()=>$('.structure-img')?.naturalWidth>0);$('.scroll').scrollTop=$('.data-block').offsetTop-148;return studio.result.rows.length"),
      ("pairs","@command('roundTab','modules');command('simModules');await ready(()=>studio.result?.combinations?.length>0);ensure(selectedPairs(studio.result).matched===studio.result.total);return studio.result.total"),
      ("series","@command('page','series');await demoComparison('peptide');ensure(studio.compare?.rows.length===10);return studio.compare.totals"),
      ("metrics","@command('seriesMetric','count');ensure($('.data-block .tabnum').textContent===num(studio.compare.rows[0].points[0].count));command('seriesMetric','rank');ensure($('.data-block .tabnum').textContent===(studio.compare.rows[0].points[0].rank?'#'+studio.compare.rows[0].points[0].rank:'—'));command('seriesMetric','pct');return 'Metrics'"),
      ("sources","@command('seriesSources');ensure($$('.sourceDetails tbody tr').length===3);ensure($('.sourceDetails td.tabnum').textContent===num(studio.compare.sources[0].total));leaveOverlay();return 'Source totals'"),
      ("dark","@command('seriesChart','heat');setTheme('dark',false);shell();return document.documentElement.dataset.mode"),
      ("comparison","@setTheme('light',false);shell();command('editSeries');ensure(!!$('#trackMode'))"),
      ("guide-region","@command('page','manual');guideCommand('manualTopic','region');await ready(()=>$$('.guideContent img').every(a=>a.naturalWidth>1));return book().length"),
      ("guide-start","@guideCommand('manualTopic','start');ensure(book().length===15);await ready(()=>$$('.guideContent img').length>=3&&$$('.guideContent img').every(a=>a.naturalWidth>1));return 'Manual ready'"),
      ("pdf-button","@command('manualPDF');await ready(()=>$('#notify').innerText.includes('zh-CN.pdf'));return 'Chinese PDF'"),
      ("new-round","@command('page','overview');command('new');$('#notify').textContent='';return value('tech')"),
      ("help-form","@$('#projectName').value='Retain parameters';guideCommand('guideHelp');ensure(!!$('.helpDrawer'));return bookState.topic"),
      ("zoom","@guideCommand('manualZoom','new');ensure(!!$('.guideMagnifier'))"),
      ("map-check","@leaveOverlay();leaveOverlay();ensure(value('projectName')==='Retain parameters');$('#tech').value='DEL';updatePlatform();$('#roundKind').value='small';updateKind();$('#codeMap').value='dna,smiles\\nGCT,CC(=O)O\\nGGT,NCCO\\nACT,c1ccccc1\\nTCT,C[C@H](N)CO';verifyMap();command('jumpForm','3');return value('join')"),
      ("image-sheet","@await onAux({kind:'table',name:'Tags-Structures.xlsx',data:'\(workbook)'});await ready(()=>$$('#mapGrid .thumb').length===4&&$$('#mapGrid .thumb').every(x=>x.naturalWidth>0));ensure(review.guess.dna===0&&review.guess.value===1);return 'Embedded images'"),
      ("mapped","@await openEditor(1,true);await ready(()=>$('#chemScan img')?.naturalWidth>0);ensure(getChem().canonical(value('editSmile'))==='CCO');return 'First image'"),
      ("drawing","@leaveOverlay();leaveOverlay();await openEditor(3);await ready(()=>!!editor);ensure($('#formula').innerText.length>0,'Empty canvas');return $('#formula').innerText"),
      ("periodic","@elementGrid();ensure($$('#elementGrid button').length===118);return value('editSmile')"),
      ("cdxml","@elementGrid();const original=getChem().canonical(value('editSmile'));const txt=await convertChemical(getChem().parse(original).toMolfile(),'cdxml');await loadChemical('test.cdxml',new TextEncoder().encode(txt));ensure(original===getChem().canonical(value('editSmile')),'CDXML stereo');return 'CDXML verified'"),
      ("fresh","@leaveOverlay();command('close');if($('.confirmDiscard'))command('confirmLeave');ensure(!modal);ensure(window.fallbacks===0,'Reader should run off main thread');return 'Web workers verified'")]
    steps.insert(contentsOf:checks,at:2)
    steps.insert(contentsOf:[
      ("counts-import","@command('page','batch');ensure(!CountSpace.ready()&&!!$('#cb-files')&&!$('#scope'));return 'local'"),
      ("counts","@command('batchAction','demo');await ready(()=>!CountSpace.pending());ensure(CountSpace.ready(),$('#countSpace').innerText.slice(-350));ensure($$('#cb-group option').length===11&&$$('.cb-kpis strong')[2].textContent==='1,959,967');ensure($$('.cb-table tbody tr').length===4);return '44 samples'"),
      ("counts-night","@setTheme('dark',false);lang='en';shell();ensure(CountSpace.ready());ensure($('#cb-axis').options.length===8);return 'eight metrics'"),
      ("counts-close","@command('batchAction','clear');setTheme('light',false);lang='zh';command('page','overview');ensure(!CountSpace.ready());return 'restored'")
    ],at:1)
    let navigation=[
      ("undo","@await ready(()=>!!templateData&&pendingFiles.length===1);const before=pendingFiles[0].name;command('removeFile','0');await ready(()=>!pendingFiles.length&&!!$('[data-go=restoreFiles]'));ensure($('[data-go=run]').disabled);command('restoreFiles');await ready(()=>pendingFiles[0]?.name===before&&!canUndoFiles);return 'Undo file'"),
      ("invalid","@$('#roundTop').value='0';command('preview');ensure($('#roundTop')===document.activeElement&&!!$('#fieldProblem'),'Field feedback');$('#roundTop').value='20';$('#roundTop').dispatchEvent(new Event('input',{bubbles:true}));ensure(!$('#fieldProblem'));return 'Field recovery'"),
      ("discard","@const name=value('projectName');command('close');ensure(!!$('.confirmDiscard')&&$('#modal').inert);leaveOverlay();ensure(name===value('projectName')&&!!templateData&&pendingFiles.length===1&&$('#root').inert&&!$('#modal').inert);return 'Keep editing'")]
    steps.insert(contentsOf:navigation,at:steps.firstIndex(where:{$0.0=="preview"})!)
    steps.insert(("local-tally","@await ready(()=>!P.demo&&studio.result?.total===3&&!working);ensure(studio.result.rows.length===2&&P.flows[0].records===6);return '3 / 6 local'"),at:steps.firstIndex(where:{$0.0=="detail"})!)
    steps.insert(contentsOf:[
      ("projects","@command('history');ensure(document.activeElement===$('#projectQuery'));ensure($$('.openProject').length>0);command('pin',P.id);await ready(()=>recents.find(r=>r.id===P.id)?.pinned);return 'Project pin'"),
      ("rename","@window.savedResult=studio.result;command('rename',P.id);ensure(document.activeElement===$('#rename'));$('#rename').value='    ';saveName();ensure(!!$('#fieldProblem'));$('#rename').value='文库 A01';saveName();await ready(()=>P.name==='文库 A01'&&!$('#overlay').firstElementChild&&recents.some(r=>r.id===P.id&&r.name===P.name&&r.pinned));ensure(studio.result===window.savedResult&&studio.result.name===P.name);ensure($('.breadcrumb strong').textContent===P.name);return P.name"),
      ("project-search","@$('#projectQuery').value='Ａ０１';$('#projectQuery').dispatchEvent(new Event('input',{bubbles:true}));ensure($$('.openProject').length===1);$('.openProject').click();ensure(!modal&&window.savedResult===studio.result);return 'Search and active project state'")
    ],at:steps.firstIndex(where:{$0.0=="detail"})!)
    steps.append(contentsOf:[
      ("small-manual","@command('page','manual');command('manualTopic','cluster');$('#guideSearch').value='Hamming';$('#guideSearch').dispatchEvent(new Event('input',{bubbles:true}));ensure($$('.guideMatch').length>0);return 'Manual search'"),
      ("small-dark","@guideCommand('guideClear');setTheme('dark',false);shell();command('page','qc');ensure(document.documentElement.dataset.mode==='dark');const line=$('.chartsvg path[stroke-width=\\\"2.2\\\"]');return getComputedStyle(line).stroke"),
      ("small-form","@command('new');ensure(!!$('#projectName'));return 'Dark form'"),
      ("small-en","@closeDialog();lang='en';shell();command('new');ensure(!!$('#projectName'));return 'Compact English'")])
    func take(){
        if steps.isEmpty{print("DONE all UI steps");NSApp.terminate(nil);return}
        let (name,s)=steps.removeFirst()
        if name=="preview"{
            precondition(a.windowState=="setup" && a.web.acceptsDrop)
        }
        if name=="projects"{
            precondition(a.windowState=="idle")
        }
        if name=="rename"{
            precondition(!a.web.acceptsDrop)
        }
        print("STEP",name)
        if name=="small"{a.window.setContentSize(NSSize(width:960,height:635))}
        script(s){
            DispatchQueue.main.asyncAfter(deadline:.now()+0.38){
                script("Array.from(document.querySelectorAll('.main,.card,.dialog,.side,h1,h2')).filter(e=>e.scrollWidth-e.clientWidth>3).map(e=>e.className).join('|')"){
                    a.web.takeSnapshot(with:nil){image,err in
                        if let img=image,let cg=img.cgImage(forProposedRect:nil,context:nil,hints:nil),let d=NSBitmapImageRep(cgImage:cg).representation(using:.png,properties:[:]){
                            try? d.write(to:out.appendingPathComponent(name+".png"))
                        }
                        take()
                    }
                }
            }
        }
    }
    DispatchQueue.main.asyncAfter(deadline:.now()+2){take()}
    DispatchQueue.main.asyncAfter(deadline:.now()+75){NSApp.terminate(nil)}
}
