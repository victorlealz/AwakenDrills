"""Optional Chromium DOM QA. No network or live Service Worker; APIs mocked.
Run: python test/browser-smoke.py (requires Python Playwright + Chromium).
"""
import base64
import json
import os
from pathlib import Path
import re
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'public'
VERSION = json.loads((ROOT.parent / 'package.json').read_text())['version']
html = (ROOT / 'index.html').read_text()
html = re.sub(r'<link\b[^>]*>', '', html)
html = re.sub(r'<script\b[^>]*>\s*</script>', '', html)
html = html.replace('</head>', '<style>' + (ROOT / 'css/app.css').read_text() + '</style></head>')
logo = base64.b64encode((ROOT / 'assets/logo.png').read_bytes()).decode()
html = html.replace('src="/assets/logo.png"', 'src="data:image/png;base64,' + logo + '"')
engine = (ROOT / 'js/engine.mjs').read_text().replace('export ', '')
app = re.sub(r'^import\s*\{[\s\S]*?\}\s*from\s*[^;]+;', '', (ROOT / 'js/app.mjs').read_text(), count=1).replace('export ', '')
MOCKS = r'''
(seed) => {
 const store = new Map(seed.state ? [['awaken-drills-v5.4', JSON.stringify(seed.state)]] : []);
 Object.defineProperty(window,'localStorage',{configurable:true,get(){if(seed.blocked)throw Error('storage disabled');return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};}});
 Object.defineProperty(Element.prototype,'requestFullscreen',{value:undefined,configurable:true});
 Object.defineProperty(navigator,'serviceWorker',{value:{controller:null,addEventListener(){},register:async()=>{throw Error('SW not available in DOM harness')}},configurable:true});
 window.fetch=async()=>new Response(null,{status:404});
 window.offsetMs=0; const realNow=Date.now.bind(Date); Date.now=()=>realNow()+window.offsetMs;
 window.tones=[];window.plays=[];
 window.Audio=class {constructor(src){this.src=src;this.paused=true;this.ended=false;this.muted=false;} pause(){this.paused=true} play(){plays.push(this.src);return Promise.reject(Error('blocked media'));}};
 window.AudioContext=class {constructor(){this.state='running';this.currentTime=0;this.destination={}} resume(){return Promise.resolve()} createOscillator(){return {frequency:{value:0},connect:g=>g,start(){tones.push(this.frequency.value)},stop(){}}} createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}};
 window.locks=[];window.lockPending=[];Object.defineProperty(navigator,'wakeLock',{value:{request:()=>new Promise(resolve=>lockPending.push(()=>{const lock=new EventTarget();lock.released=false;lock.release=async()=>{lock.released=true;lock.dispatchEvent(new Event('release'))};locks.push(lock);resolve(lock)}))},configurable:true});
}
'''
results=[]
def run(name, fn, seed=None):
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.set_default_timeout(2500)
    try:
        page.set_content(html);page.evaluate(MOCKS,seed or {});page.add_script_tag(content=engine+'\n'+app)
        page.wait_for_selector('#athletesContainer .athlete-card',state='attached')
        fn(page)
        assert not errors,errors
        print('PASS:',name,flush=True);results.append(True)
    except Exception as err:
        print('FAIL:',name,str(err),flush=True);results.append(False)
    finally:page.close()

def drafts(page):
    assert page.locator('.version-badge').text_content()=='v'+VERSION
    assert page.locator('[data-mode]').count()==4
    a=page.locator('[data-tech="0"]');b=page.locator('[data-tech="1"]')
    a.fill('A technique');b.fill('Typing B');b.evaluate('(e)=>{e.focus();e.setSelectionRange(3,3)}')
    page.locator('[data-add="0"]').click();assert b.input_value()=='Typing B';assert page.evaluate('document.activeElement.dataset.tech')=='1';assert b.evaluate('e=>e.selectionStart')==3
    page.locator('[data-athlete="0"][data-color="#FF453A"]').click();assert b.input_value()=='Typing B';assert page.evaluate('document.activeElement.dataset.tech')=='1';assert b.evaluate('e=>e.selectionStart')==3
    page.locator('#athleteCount').select_option('1');page.locator('#athleteCount').select_option('2');assert b.input_value()=='Typing B'
    if os.getenv('AWAKEN_QA_SCREENSHOTS'): page.screenshot(path=os.path.join(os.getenv('AWAKEN_QA_SCREENSHOTS'),'setup.png'),full_page=True)

def limits(page):
    cards=page.locator('#athletesContainer .athlete-card').first
    assert cards.locator('.tech-chip').count()==21
    page.locator('[data-tech="0"]').fill('new');page.locator('[data-add="0"]').click();assert '20' in page.locator('#toast').inner_text();assert cards.locator('.tech-chip').count()==21

def language(page):
    page.locator('#settingsToggle').click();page.locator('#langEN').click();assert page.locator('#settingsToggle').get_attribute('aria-label')=='Settings';assert page.locator('#bellType option[value="ring"]').text_content()=='Classic ring';page.keyboard.press('Escape');assert page.locator('#settingsMenu').is_hidden();assert page.evaluate('document.activeElement.id')=='settingsToggle'
    page.locator('#drillMinutes').fill('1');page.locator('#drillSeconds').fill('99');page.locator('#drillSeconds').press('Tab');assert page.locator('#drillMinutes').input_value()=='2';assert page.locator('#drillSeconds').input_value()=='39';assert 'adjusted' in page.locator('#toast').inner_text()

def restore(page):
    page.locator('[data-mode="simulation"]').click();page.locator('#simulationCustomInput').fill('  New situation  ');page.locator('#addSituation').click();assert page.locator('#simulationCustomList .chip-text').inner_text()=='New situation';page.locator('#settingsToggle').click();page.once('dialog',lambda d:d.dismiss());page.locator('#restoreDefaults').click();assert page.locator('#simulationSetup').is_visible();page.once('dialog',lambda d:d.accept());page.locator('#restoreDefaults').click();assert page.locator('#drillSetup').is_visible();assert page.locator('#simulationCustomList .tech-chip').count()==0

def drill(page):
    page.locator('#athleteCount').select_option('1');page.locator('#drillSets').select_option('1');page.locator('#drillPrep').select_option('0');page.locator('#drillMinutes').fill('0');page.locator('#drillSeconds').fill('10');page.locator('[data-tech="0"]').fill('LongTechniqueWithoutSpaces'*6);page.locator('[data-add="0"]').click();page.locator('#startDrill').click();page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='techniqueCue'");page.evaluate("document.body.classList.remove('immersive')")
    assert page.locator('#previousPhase').is_disabled() and page.locator('#nextPhase').is_enabled();assert page.locator('#backButton').is_visible() and page.locator('#playPause').is_visible()
    page.set_viewport_size({'width':844,'height':390});page.wait_for_timeout(100);rect=page.locator('#resetTimer').bounding_box();assert rect and rect['y']+rect['height']<=390,rect
    if os.getenv('AWAKEN_QA_SCREENSHOTS'):page.screenshot(path=os.path.join(os.getenv('AWAKEN_QA_SCREENSHOTS'),'landscape.png'))
    page.locator('#playPause').click();assert page.locator('#playPause').inner_text()=='Continuar';page.locator('#nextPhase').click();assert page.locator('#nextPhase').is_disabled();assert page.locator('#clock').inner_text()=='00:10';page.locator('#playPause').click();page.evaluate('offsetMs+=12000');page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='done'");assert page.locator('#clock').inner_text()=='FIM';page.locator('#playPause').click();page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='techniqueCue'");assert page.locator('#playPause').inner_text()=='Pausar'

def simulation(page):
    page.locator('[data-mode="simulation"]').click();page.locator('#simulationPrep').select_option('0');page.locator('#simulationMinutes').fill('0');page.locator('#simulationSeconds').fill('1');page.locator('#simulationSelection').select_option('standard:2');page.evaluate('Math.random=()=>0');page.locator('#startSimulation').click();page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='simulationCue'");assert page.locator('#timerAthlete').text_content()=='Atleta 1';page.evaluate('offsetMs+=7000');page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='done'");page.wait_for_timeout(2100);assert page.locator('#immersiveReset').is_visible();page.evaluate('Math.random=()=>0.99');page.locator('#immersiveReset').click();page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='simulationCue'");assert page.locator('#timerAthlete').text_content()=='Atleta 2';assert 'Finalizar' in page.locator('#currentTechnique').text_content()

def sparring(page):
    page.locator('[data-mode="sparring"]').click();page.locator('#sparringRounds').select_option('2');page.locator('#sparringPrep').select_option('0');page.locator('#sparringMinutes').fill('0');page.locator('#sparringSeconds').fill('3');page.locator('#restMinutes').fill('0');page.locator('#restSeconds').fill('2');page.locator('#startSparring').click();page.evaluate('offsetMs+=5500');page.wait_for_function("document.querySelector('#phaseProgress').textContent.includes('2/2')");assert page.locator('#immersiveNextPhase').is_disabled();assert page.locator('#immersivePreviousPhase').is_enabled()

def infinite(page):
    page.locator('[data-mode="infinite"]').click();page.locator('#startInfinite').click();assert page.locator('#clock').inner_text()=='00:00';page.evaluate("document.body.classList.remove('immersive')");page.wait_for_function('lockPending.length>0');page.locator('#playPause').click();page.locator('#playPause').click();page.evaluate('lockPending.splice(0).forEach(resolve=>resolve())');page.wait_for_function('lockPending.length>0');page.evaluate('lockPending.splice(0).forEach(resolve=>resolve())');page.wait_for_timeout(50);assert page.evaluate('locks.filter(x=>!x.released).length')==1;page.locator('#playPause').click();page.wait_for_timeout(50);assert page.evaluate('locks.filter(x=>!x.released).length')==0

def audio(page):
    page.locator('#settingsToggle').click();page.locator('#previewBell').click();page.wait_for_function('tones.includes(660)');assert page.evaluate('plays.some(x=>x.includes("boxing-bell.mp3"))')

def blocked(page):
    assert 'Armazenamento' in page.locator('#toast').inner_text();page.locator('[data-mode="infinite"]').click();page.locator('#startInfinite').click();page.wait_for_function("document.querySelector('#timerScreen').dataset.phase==='infinite'")

with sync_playwright() as pw:
    executable=os.getenv('CHROMIUM_PATH','/usr/bin/chromium')
    browser=pw.chromium.launch(executable_path=executable,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    run('initialization and preservation of draft/focus/cursor',drafts)
    run('legacy 21 techniques retained, new additions blocked',limits,{'state':{'drill':{'athletes':[{'techniques':['T'+str(i) for i in range(21)]}]}}})
    run('localization, Escape, time normalization',language)
    run('trim custom situation and confirm restore to Drill',restore)
    run('Drill cue controls, landscape, boundaries and FIM reset',drill)
    run('simulation draws again and persistent immersive FIM reset',simulation)
    run('Sparring catch-up through rest',sparring)
    run('infinite floor and pending Wake Lock race (mock)',infinite)
    run('audio fallback (mocked blocked playback)',audio)
    run('localStorage unavailable with working controls',blocked,{'blocked':True})
    run('invalid mode and athlete count recovered',lambda page: (page.locator('#drillSetup').is_visible() and page.locator('#athletesContainer .athlete-card').count()==2) or (_ for _ in ()).throw(AssertionError()),{'state':{'mode':'invalid','drill':{'athleteCount':999}}})
    browser.close()
print(f'{sum(results)}/{len(results)} browser DOM cases passed')
sys.exit(0 if all(results) else 1)
