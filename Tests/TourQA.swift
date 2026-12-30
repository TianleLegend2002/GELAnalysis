import Cocoa
import WebKit

// Offscreen, separate app identifier and project home. No access to the live
// preference key or library. Launch the same QA build more than once.
func qaStart(_ a:App) {
    setbuf(stdout,nil)
    precondition(Bundle.main.bundleIdentifier?.hasPrefix("app.gelseq.testing.tour.")==true)
    precondition((Bundle.main.object(forInfoDictionaryKey:"NSHumanReadableCopyright") as? String)=="© 2026 GELAnalysis")
    let env=ProcessInfo.processInfo.environment
    let folder=URL(fileURLWithPath:env["QA_DIR"]!,isDirectory:true)
    let phase=env["TOUR_PHASE"]!
    let defaults=UserDefaults.standard, key="GELAnalysisTourShownV1"
    if phase=="fresh" || phase=="skip" {defaults.removeObject(forKey:key)}
    let fresh=phase=="fresh" || phase=="skip"
    precondition(defaults.bool(forKey:key) != fresh)
    precondition(zh == (phase=="reopen"))
    let activeLabel=zh ? "关于 GELAnalysis" : "About GELAnalysis"
    precondition(NSApp.mainMenu?.items.first?.submenu?.items.first?.title == activeLabel)
    a.window.setContentSize(NSSize(width:phase=="reopen" ? 954:1320,height:phase=="reopen" ? 620:850))
    func stop(_ message:String){
        print("TEST_FAILED",phase,message)
        NSApp.terminate(nil)
    }
    func run(_ body:String,_ then:@escaping ()->Void){
        let prefix="""
        const ok=(v,s)=>{if(!v)throw Error(s||'assertion failed')}
        const until=async(fn)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(r=>setTimeout(r,30))}throw Error('timed out')}
        const step=i=>document.querySelector('#guidedTour[open][data-step="'+i+'"]')
        const hit=k=>{const n=document.querySelector('[data-tour="'+k+'"]'); ok(n,k); n.click()}
        const seen=()=>document.querySelectorAll('#guidedTour[open]').length===1
        await until(()=>typeof GuidedTour!=='undefined'&&!!document.querySelector('.sidefoot .app-copyright'))
        const credit=document.querySelector('.sidefoot .app-copyright')
        const bar=k=>document.querySelector('#root .topbar [data-go="'+k+'"]').click()
        const mode=()=>document.documentElement.dataset.mode
        ok(credit?.textContent==='© 2026 GELAnalysis'&&credit.getBoundingClientRect().bottom<=innerHeight+1,'copyright missing or clipped')
        """
        a.web.callAsyncJavaScript(prefix+"\n"+body,arguments:[:],in:nil,in:.page){out in
            switch out{
            case .failure(let err):stop(String(describing:err as NSError))
            case .success(_):then()
            }
        }
    }
    func shot(_ name:String,_ then:@escaping ()->Void){
        DispatchQueue.main.asyncAfter(deadline:.now()+0.16){
            a.web.takeSnapshot(with:nil){img,_ in
                guard let cg=img?.cgImage(forProposedRect:nil,context:nil,hints:nil),
                      let data=NSBitmapImageRep(cgImage:cg).representation(using:.png,properties:[:])
                  else{return stop("screenshot "+name)}
                do{try data.write(to:folder.appendingPathComponent(phase+"-"+name+".png"))}catch{return stop("snapshot file")}
                then()
            }
        }
    }
    let startup="await until(()=>typeof GuidedTour!=='undefined'&&!!P&&!working&&!!$('.workspace'));"
    var steps=[(String,String)]()
    if fresh{
        steps.append(("first",startup+"await until(()=>step(1));ok(seen());ok(!$('#guidedTour [data-go]'));ok(lang==='en'&&document.documentElement.lang==='en'&&mode()==='light'&&$('#tourTitle').innerText.includes('Count matrices'));ok($('#guidedTour [data-tour=lang]').innerText.trim()==='中文');"))
        if phase=="skip" {
            steps.append(("dismiss","hit('exit');ok(!seen());ok(!modal&&page==='overview'&&lang==='en');"))
            steps.append(("dark","bar('toggleTheme');ok(mode()==='dark');bar('lang');ok(lang==='zh');bar('lang');ok(lang==='en');"))
        }else{
            steps.append(("theme","hit('theme');ok(mode()==='dark'&&step(1));"))
            steps.append(("chinese","hit('theme');hit('introLang');ok(mode()==='light'&&lang==='zh'&&step(1));"))
            steps.append(("language","hit('lang');ok(lang==='en'&&step(1));hit('lang');ok(lang==='zh');hit('target');ok(step(2));"))
            steps.append(("question","hit('target');await until(()=>step(3));ok($$('.tour-dot').length===4);ok(!CountSpace.ready());"))
            steps.append(("answer","$('.tour-options button').click();ok(!$('#guidedTour [data-tour=next]'));$$('.tour-dot')[2].click();ok($('.tour-feedback').textContent.includes('67.99%'));"))
            steps.append(("export","hit('next');ok(step(4));hit('back');ok(step(3));hit('next');ok(step(4));"))
            steps.append(("xlsx","hit('target');ok(step(5));"))
            steps.append(("finished","hit('target');ok(step(6));ok($('.tour-peak').textContent.includes('M03'));"))
            steps.append(("saved","hit('save');await until(()=>!exportingNow);ok(!seen()&&!CountSpace.ready()&&page==='overview');"))
        }
    }else{
        let restored=phase=="reopen" ? "ok(lang==='zh'&&mode()==='light');" : "ok(lang==='en'&&mode()==='dark');"
        steps.append(("no-relaunch",startup+restored+"ok(!seen(),'tour opened again');ok(!modal&&page==='overview');"))
        steps.append(("manual","command('page','manual');ok(!!$('.topbar [data-go=onboarding]'));"))
        steps.append(("replay","$('.topbar [data-go=onboarding]').click();ok(step(1));hit('next');hit('next');await until(()=>step(3));"))
        steps.append(("escape","window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));ok(!seen()&&page==='manual');"))
        steps.append(("live","command('page','batch');CountSpace.act('demo');await until(()=>CountSpace.ready());CountSpace.act('next');const sel=$('#cb-axis');sel.value='total';sel.dispatchEvent(new Event('change',{bubbles:true}));window.chartBefore=$('.cb-table').textContent;window.original=$('#countSpace');ok($('#cb-group').value==='1');"))
        steps.append(("menu","await until(()=>step(1));hit('next');hit('next');await until(()=>step(3));ok($('#cb-axis').value==='total');"))
        steps.append(("unchanged","hit('exit');ok(window.original===$('#countSpace'));ok(CountSpace.ready()&&$('.cb-table').textContent===chartBefore&&$('#cb-group').value==='1'&&$('#cb-axis').value==='total');"))
    }
    func take(){
        guard !steps.isEmpty else{
            guard defaults.bool(forKey:key) else{return stop("missing acknowledgement")}
            if phase=="fresh" && !FileManager.default.fileExists(atPath:folder.appendingPathComponent("report.xlsx").path){return stop("no example workbook")}
            defaults.synchronize()
            print("PASS tour",phase)
            NSApp.terminate(nil);return
        }
        let (name,body)=steps.removeFirst()
        if name=="menu"{
            guard let item=NSApp.mainMenu?.items.flatMap({$0.submenu?.items ?? []}).first(where:{($0.representedObject as? String)=="onboarding"})else{return stop("menu missing")}
            a.act(item)
        }
        print("STEP",name)
        run(body){
            shot(name){
                if ["first","question","replay","menu"].contains(name) && a.web.acceptsDrop{return stop("drop enabled")}
                if ["saved","dismiss","no-relaunch","escape"].contains(name) && !a.web.acceptsDrop{return stop("drop did not resume")}
                take()
            }
        }
    }
    DispatchQueue.main.asyncAfter(deadline:.now()+1.2){take()}
    DispatchQueue.main.asyncAfter(deadline:.now()+40){stop("timeout")}
}
