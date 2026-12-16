"""HTTP/browser regression QA. Actual ES modules + Worker, mocked Gemini only.
Requires: pip install playwright; playwright install chromium
Restricted browser network: set AWAKEN_QA_DOM=1 for DOM/Worker-bridge tests (no native SW).
CHROMIUM_PATH may point to an installed Chromium. No real key is used.
"""
import base64, json, os, re, socket, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('AWAKEN_QA_SCREENSHOTS',str(ROOT/'qa-output')))
OUT.mkdir(parents=True,exist_ok=True)
with socket.socket() as s:
    s.bind(('127.0.0.1',0));PORT=s.getsockname()[1]
URL=f'http://127.0.0.1:{PORT}'
server=subprocess.Popen(['node','scripts/qa-server.mjs'],cwd=ROOT,env={**os.environ,'QA_PORT':str(PORT)},stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
if server.stdout.readline().strip()!='QA_SERVER_READY':
    raise RuntimeError(server.stderr.read())
results=[]
DOM = os.environ.get('AWAKEN_QA_DOM') == '1'
HTML=(ROOT/'public/index.html').read_text()
HTML=re.sub(r'<link\b[^>]*>', '', HTML)
HTML=re.sub(r'<script\b[^>]*>\s*</script>', '', HTML)
HTML=HTML.replace('</head>', '<style>'+(ROOT/'public/css/app.css').read_text()+'</style></head>')
HTML=HTML.replace('src="/assets/logo.png"','src="data:image/png;base64,'+base64.b64encode((ROOT/'public/assets/logo.png').read_bytes()).decode()+'"')
ENGINE=(ROOT/'public/js/engine.mjs').read_text().replace('export ', '')
APP=re.sub(r'^import\s*\{[\s\S]*?\}\s*from\s*[^;]+;', '', (ROOT/'public/js/app.mjs').read_text(), count=1).replace('export ', '')
DOM_SETUP=r'''
(seed)=>{
 const now=Date.now;window.__qaOffset=0;Date.now=()=>now()+window.__qaOffset;
 const store=new Map([['awaken-drills-v5.4',JSON.stringify(seed)]]);
 const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k),clear:()=>store.clear(),key:i=>[...store.keys()][i]??null,get length(){return store.size}};
 Object.defineProperty(window,'localStorage',{value:storage,configurable:true});
 Object.defineProperty(window,'sessionStorage',{value:{},configurable:true});
 Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});
 Object.defineProperty(navigator,'serviceWorker',{value:{controller:null,addEventListener(){},register:async()=>{throw Error('no network SW in DOM test')}},configurable:true});
 window.fetch=async (url,options={})=>{
  if(url!=='/api/ai/situations')return new Response(null,{status:404});
  if(window.__qaApiError){await window.qaRecord(options.body);return new Response(JSON.stringify({error:window.__qaApiError.code}),{status:window.__qaApiError.status,headers:{'Content-Type':'application/json'}})}
  if(window.__qaMalformed){await window.qaRecord(options.body);return new Response('{"scenarios":[{"text":"<script>attack</script>"}]}',{headers:{'Content-Type':'application/json'}})}
  const result=await window.qaGenerate(options.body);
  return new Response(result.body,{status:result.status,headers:{'Content-Type':'application/json'}});
 };
}
'''

def load_document(page,state):
    page.goto('about:blank');page.set_content(HTML);page.evaluate(DOM_SETUP,state);page.add_script_tag(content=ENGINE+'\n'+APP)
    page.wait_for_selector('#athletesContainer .athlete-card',state='attached')

def set_error(page,code,status):
    if DOM:page.evaluate('(e)=>window.__qaApiError=e',{'code':code,'status':status})
    else:page.route('**/api/ai/situations',lambda route:route.fulfill(status=status,content_type='application/json',body=json.dumps({'error':code})))


INIT=r'''
(() => {
  const now=Date.now; window.__qaOffset=0; Date.now=()=>now()+window.__qaOffset;
  Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});
  if (!sessionStorage.getItem('__qa_seeded')) {
    localStorage.setItem('awaken-drills-v5.4',JSON.stringify(SEED));
    sessionStorage.setItem('__qa_seeded','1');
  }
})();
'''

def run(name,fn,seed=None,viewport=None,service_workers='block'):
    ctx=browser.new_context(viewport=viewport or {'width':390,'height':844},is_mobile=True,has_touch=True,service_workers=service_workers)
    data={'settings':{'audioEnabled':False,'wakeLockEnabled':False}}
    if seed:data.update(seed)
    if not DOM:ctx.add_init_script(INIT.replace('SEED',json.dumps(data)))
    ctx.route('https://**/*',lambda r:r.abort())
    page=ctx.new_page();errors=[];requests=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    if not DOM:page.on('request',lambda r:requests.append(r.post_data) if '/api/ai/' in r.url else None)
    if DOM:
        def bridge(source,body):
            requests.append(body)
            req=urllib.request.Request(URL+'/api/ai/situations',data=body.encode(),headers={'Origin':URL,'Content-Type':'application/json'},method='POST')
            try:
                with urllib.request.urlopen(req,timeout=5) as response:return {'status':response.status,'body':response.read().decode()}
            except urllib.error.HTTPError as response:return {'status':response.code,'body':response.read().decode()}
        page.expose_binding('qaGenerate',bridge)
        page.expose_binding('qaRecord',lambda source,body:requests.append(body))
    page.set_default_timeout(4000)
    try:
        if DOM:load_document(page,data)
        else:page.goto(URL);page.wait_for_selector('#athletesContainer .athlete-card',state='attached')
        fn(page,ctx,requests)
        assert not errors,errors
        results.append((name,True));print('PASS:',name,flush=True)
    except Exception as exc:
        results.append((name,False));print('FAIL:',name,str(exc),flush=True)
        page.screenshot(path=str(OUT/('failure-'+str(len(results))+'.png')),full_page=True)
    finally:ctx.close()

def sim(p):p.locator('[data-mode="simulation"]').click()
def activate(p):
    sim(p);p.locator('#toggleAI').click();p.wait_for_function("document.querySelector('#toggleAI').getAttribute('aria-pressed')==='true'")
    assert p.locator('#simulationSelection option').count()==13

def begin(p,selection=None):
    p.locator('#simulationPrep').select_option('0');p.locator('#simulationMinutes').fill('0');p.locator('#simulationSeconds').fill('2')
    p.locator('[data-simulation-target="0"]').check()
    if selection:p.locator('#simulationSelection').select_option(selection)
    p.locator('#startSimulation').click();p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='simulationCue'")

def no_ai(p,c,r):
    for mode in ['simulation','sparring','infinite','drill']:p.locator(f'[data-mode="{mode}"]').click()
    sim(p);assert p.locator('#toggleAI').inner_text()=='Ativar IA';assert p.locator('#newAIBatch').is_hidden();assert len(r)==0
    assert p.locator('#simulationSelection option').count()==21
    p.evaluate('window.scrollTo(0,0)');p.wait_for_timeout(120)
    p.screenshot(path=str(OUT/'simulation-mobile.png'),full_page=True)

def batch_timer(p,c,r):
    activate(p);assert len(r)==1
    expected=p.locator('#simulationSelection option[value="ai:2"]').text_content()
    begin(p,'ai:2');assert p.locator('#currentTechnique').text_content()==expected
    p.screenshot(path=str(OUT/'simulation-ai-blue.png'))
    p.evaluate('window.__qaOffset+=5200');p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='simulation'")
    assert p.locator('#currentTechnique').text_content()==expected
    p.evaluate('window.__qaOffset+=2200');p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='done'")
    p.locator('#immersiveReset').click();p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='simulationCue'")
    assert p.locator('#currentTechnique').text_content()==expected;assert len(r)==1

def preserve(p,c,r):
    sim(p);p.locator('#simulationCustomInput').fill('Meu treino original');p.locator('#addSituation').click();p.locator('#simulationSelection').select_option('custom:0')
    before=p.evaluate("localStorage.getItem('awaken-drills-v5.4')")
    activate(p);assert p.evaluate("localStorage.getItem('awaken-drills-v5.4')")==before
    p.locator('#toggleAI').click();assert p.locator('#simulationSelection').input_value()=='custom:0'
    assert p.locator('#simulationCustomList .chip-text').inner_text()=='Meu treino original'
    assert p.evaluate("localStorage.getItem('awaken-drills-v5.4')")==before
    assert len(r)==1

def regenerate(p,c,r):
    activate(p);first=p.locator('#simulationSelection option').all_text_contents()[1:]
    p.locator('#newAIBatch').click();p.wait_for_function("document.querySelector('#toggleAI').getAttribute('aria-busy')==='false'")
    assert len(r)==2;body=json.loads(r[1]);assert list(body)==['exclude'];assert len(body['exclude'])==12
    second=p.locator('#simulationSelection option').all_text_contents()[1:]
    assert not(set(first)&set(second))
    p.evaluate('window.scrollTo(0,0)');p.wait_for_timeout(120)
    p.screenshot(path=str(OUT/'simulation-ai-controls.png'),full_page=True)

def english(p,c,r):
    activate(p);p.locator('#simulationSelection').select_option('ai:1')
    p.locator('#settingsToggle').click();p.locator('#langEN').click();p.keyboard.press('Escape')
    assert p.locator('#toggleAI').inner_text()=='Deactivate AI';assert p.locator('#newAIBatch').inner_text()=='Generate new batch'
    assert p.locator('#simulationSelection').input_value()=='ai:1'
    assert 'Leading by' in p.locator('#simulationSelection option[value="ai:1"]').text_content();assert len(r)==1

def reload_temp(p,c,r):
    activate(p)
    if DOM:load_document(p,p.evaluate("JSON.parse(localStorage.getItem('awaken-drills-v5.4'))"))
    else:p.reload();p.wait_for_selector('#toggleAI',state='attached')
    sim(p)
    assert p.locator('#toggleAI').inner_text()=='Ativar IA';assert p.locator('#simulationSelection option[value^="ai:"]').count()==0;assert len(r)==1
    values=p.evaluate("localStorage.getItem('awaken-drills-v5.4')")
    assert 'ai:' not in values and 'objective' not in values

def error_case(code,status,text):
    def check(p,c,r):
        set_error(p,code,status)
        sim(p);p.locator('#toggleAI').click();p.wait_for_function("document.querySelector('#toggleAI').getAttribute('aria-busy')==='false'")
        assert p.locator('#toggleAI').get_attribute('aria-pressed')=='false'
        assert text in p.locator('#toast').inner_text();assert len(r)==1;begin(p,'standard:0')
        assert 'Ganhando por 2 pontos' in p.locator('#currentTechnique').text_content()
    return check

def bad_regenerate(p,c,r):
    activate(p);p.locator('#simulationSelection').select_option('ai:3');first=p.locator('#simulationSelection').inner_text()
    set_error(p,'GENERATION_FAILED',503)
    p.locator('#newAIBatch').click();p.wait_for_function("document.querySelector('#toggleAI').getAttribute('aria-busy')==='false'")
    assert p.locator('#simulationSelection').inner_text()==first;assert p.locator('#simulationSelection').input_value()=='ai:3'
    assert p.locator('#toggleAI').get_attribute('aria-pressed')=='true'

def cancel(p,c,r):
    sim(p);p.evaluate("""() => {window.__pendingCalls=0;window.fetch=(url,options)=>{window.__pendingCalls++;return new Promise(resolve=>window.__resolveAI=resolve)}}""")
    p.locator('#toggleAI').click();assert p.locator('#toggleAI').inner_text()=='Cancelar'
    p.locator('#toggleAI').click();assert p.locator('#toggleAI').inner_text()=='Ativar IA'
    p.evaluate("window.__resolveAI(new Response(JSON.stringify({scenarios:[]}),{headers:{'Content-Type':'application/json'}}))")
    p.wait_for_timeout(80);assert p.locator('#toggleAI').get_attribute('aria-pressed')=='false';assert p.evaluate('window.__pendingCalls')==1
    assert p.locator('#simulationSelection option[value^="ai:"]').count()==0

def offline(p,c,r):
    sim(p);c.set_offline(True);p.locator('#toggleAI').click();assert 'Sem conex' in p.locator('#toast').inner_text();assert len(r)==0
    begin(p,'standard:0')

def offline_batch(p,c,r):
    activate(p);c.set_offline(True);begin(p,'ai:1');assert 'Ganhando por' in p.locator('#currentTechnique').text_content();assert len(r)==1

def restore(p,c,r):
    activate(p);p.locator('#settingsToggle').click();p.once('dialog',lambda d:d.accept());p.locator('#restoreDefaults').click()
    assert p.locator('#drillSetup').is_visible();p.keyboard.press('Escape');sim(p);assert p.locator('#toggleAI').inner_text()=='Ativar IA'
    assert p.locator('#simulationSelection option[value^="ai:"]').count()==0

def malformed(p,c,r):
    if DOM:p.evaluate('window.__qaMalformed=true')
    else:p.route('**/api/ai/situations',lambda route:route.fulfill(status=200,content_type='application/json',body='{"scenarios":[{"text":"<script>attack</script>"}]}'))
    sim(p);p.locator('#toggleAI').click();p.wait_for_function("document.querySelector('#toggleAI').getAttribute('aria-busy')==='false'")
    assert p.locator('#toggleAI').get_attribute('aria-pressed')=='false';assert 'attack' not in p.locator('#simulationSelection').inner_text()

def color_case(color):
    def check(p,c,r):
        sim(p);begin(p,'standard:0');expected='rgb(5, 6, 8)' if color=='#F5F7FA' else 'rgb(255, 255, 255)'
        for id in ['timerAthlete','currentTechnique','clock','phaseLabel','phaseProgress']:
            assert p.locator('#'+id).evaluate('(e)=>getComputedStyle(e).color')==expected,(color,id)
        rect=p.locator('#currentTechnique').bounding_box();view=p.viewport_size
        assert rect['x']>=0 and rect['x']+rect['width']<=view['width']+1 and rect['y']+rect['height']<=view['height']+1
        p.screenshot(path=str(OUT/('color-'+color[1:]+'.png')))
        p.evaluate('window.__qaOffset+=5200');p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='simulation'")
        assert p.locator('#currentTechnique').evaluate('(e)=>getComputedStyle(e).color')==expected
    return check

def other_modes(p,c,r):
    p.locator('#athleteCount').select_option('1');p.locator('#drillSets').select_option('1');p.locator('#drillPrep').select_option('0')
    p.locator('[data-athlete="0"][data-color="#30D158"]').click();p.locator('[data-tech="0"]').fill('T1');p.locator('[data-add="0"]').click();p.locator('#startDrill').click()
    p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='techniqueCue'")
    assert p.locator('#techniqueText').evaluate('(e)=>getComputedStyle(e).color')=='rgb(255, 255, 255)'
    p.locator('#immersiveHome').click();p.locator('[data-mode="sparring"]').click();p.locator('#sparringPrep').select_option('0');p.locator('#sparringMinutes').fill('0');p.locator('#sparringSeconds').fill('2');p.locator('#restMinutes').fill('0');p.locator('#restSeconds').fill('2');p.locator('#startSparring').click()
    p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='sparring'")
    assert p.locator('#phaseLabel').evaluate('(e)=>getComputedStyle(e).color')=='rgb(255, 255, 255)'
    p.evaluate('window.__qaOffset+=2200');p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='rest'")
    assert p.locator('#clock').evaluate('(e)=>getComputedStyle(e).color')=='rgb(5, 6, 8)'
    p.locator('#immersiveHome').click();p.locator('[data-mode="infinite"]').click();p.locator('#startInfinite').click();p.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='infinite'")
    assert p.locator('#clock').evaluate('(e)=>getComputedStyle(e).color')=='rgb(255, 255, 255)';assert len(r)==0

def pwa(p,c,r):
    p.evaluate('navigator.serviceWorker.ready');p.wait_for_function('!!navigator.serviceWorker.controller')
    activate(p)
    cached=p.evaluate("(async()=>{let a=[];for(const k of await caches.keys()){for(const r of await (await caches.open(k)).keys())a.push(r.url)}return a})()")
    assert not any('/api/' in u for u in cached)
    c.set_offline(True);p.goto(URL+'/?offline=1');p.wait_for_selector('#toggleAI',state='attached');sim(p)
    assert p.locator('#toggleAI').inner_text()=='Ativar IA';assert p.locator('#simulationSelection option[value^="ai:"]').count()==0
    begin(p,'standard:0')

try:
  with sync_playwright() as pw:
    executable=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium')
    args={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
    if Path(executable).exists():args['executable_path']=executable
    browser=pw.chromium.launch(**args)
    run('AI off by default; all four modes accessible; no API traffic',no_ai)
    run('one batch drives cue, fight and reset without additional calls',batch_timer)
    run('custom situations and original selection untouched by activation',preserve)
    run('new temporary batch excludes previous batch and sends no personal data',regenerate)
    run('AI situations and buttons switch PT/EN without network',english)
    run('reload discards AI activation/data and keeps them out of storage',reload_temp)
    run('missing key leaves original simulation working',error_case('NOT_CONFIGURED',503,'configurada'))
    run('free-tier confirmation required without broken timers',error_case('FREE_TIER_REQUIRED',503,'gratuito'))
    run('quota limit shows error without automatic request loop',error_case('QUOTA_EXHAUSTED',429,'Limite'))
    run('invalid key is handled without leaking server output',error_case('INVALID_KEY',502,'chave'))
    run('failed regeneration retains previous batch and selection',bad_regenerate)
    run('cancel ignores late response and prevents duplicate generation',cancel)
    run('offline activation fails gracefully; original simulation runs',offline)
    run('already-loaded batch works offline for the current session',offline_batch)
    run('restore defaults removes temporary AI state',restore)
    run('malformed generation cannot inject markup or enable AI',malformed)
    for i,color in enumerate(['#0A84FF','#F5F7FA','#050608','#FF453A','#30D158','#BF5AF2']):
      other='#050608' if color!='#050608' else '#F5F7FA'
      seed={'simulation':{'athletes':[{'name':'1','color':color},{'name':'2','color':other}]}}
      run('simulation cue and timer foreground '+color,color_case(color),seed,{'width':844,'height':390} if i%2==0 else {'width':390,'height':844})
    run('Drill, Sparring and Infinite use same foreground policy',other_modes)
    if not DOM:run('real service worker offline app; AI requests are never cached',pwa,service_workers='allow')
    else:print('NOT RUN: native HTTP/PWA due to browser network policy; SW covered by Node tests.')
    browser.close()
finally:
    server.terminate()
    try:server.wait(timeout=3)
    except subprocess.TimeoutExpired:server.kill()
print(f'{sum(ok for _,ok in results)}/{len(results)} '+('DOM + Worker bridge' if DOM else 'HTTP/browser')+' cases passed')
(OUT/'browser-results.json').write_text(json.dumps([{'test':n,'pass':ok} for n,ok in results],indent=2))
sys.exit(0 if all(ok for _,ok in results) else 1)
