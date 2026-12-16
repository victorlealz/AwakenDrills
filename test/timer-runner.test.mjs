import test from 'node:test';
import assert from 'node:assert/strict';
import { TimerRunner, sanitizeState } from '../public/js/app.mjs';
import { formatTime, normalizeTime, accessibleTextColor, buildSimulationPlan } from '../public/js/engine.mjs';

function harness(plan, mode = 'sparring', factory = null) {
  let time = 0, seq = 0;
  const pending = new Map(), events = [];
  const runner = new TimerRunner({
    now: () => time,
    schedule: callback => { const id = ++seq; pending.set(id, callback); return id; },
    cancel: id => pending.delete(id),
    ring: () => events.push('bell'), beep: () => events.push('beep'), beepsEnabled: () => true,
    lock: () => events.push('lock'), unlock: () => events.push('unlock'),
    onDone: () => events.push('done'), onReset: () => events.push('reset')
  });
  runner.render = () => {};
  runner.load(plan, mode, factory);
  return { runner, events, pending,
    advance(ms, deliver = true) {
      time += ms;
      if (deliver) { const entry = pending.entries().next().value; if (entry) { pending.delete(entry[0]); entry[1](); } }
    }
  };
}
const p = (...durations) => durations.map(duration => ({ kind:'sparring', duration }));

test('timer catches up multiple phases at once using absolute deadline, no accumulated drift', () => {
  const h = harness(p(5, 10, 15, 20)); h.runner.play(); h.advance(16123, false); h.runner.reconcile();
  assert.equal(h.runner.index, 2); assert.equal(h.runner.remainingMs, 13877);
  assert.equal(h.runner.endAt, 30000); assert.deepEqual(h.events, ['lock','bell']); assert.equal(h.pending.size, 1);
  h.advance(14000); assert.equal(h.runner.index, 3); assert.equal(h.runner.remainingMs, 19877); assert.equal(h.runner.endAt, 50000);
});
test('suspension through end emits one final bell before done, not a burst, and releases lock', () => {
  const h = harness(p(1,2,3)); h.runner.play({ initialBell:true }); h.advance(20000,false); h.runner.reconcile();
  assert.deepEqual(h.events, ['lock','bell','unlock','done']);
  assert.equal(h.runner.controlState,'done'); assert.equal(h.runner.remainingMs,0); assert.equal(h.pending.size,0);
  h.runner.reconcile(); h.advance(30000); assert.equal(h.events.filter(x=>x==='bell').length,1);
});
test('entering a cue after a gap does not replay older transition sounds', () => {
  const plan = [{kind:'prepare',duration:1},{kind:'drill',duration:4},{kind:'techniqueCue',duration:2},{kind:'drill',duration:10}];
  const h=harness(plan,'drill'); h.runner.play({initialBell:true}); h.advance(5500,false); h.runner.reconcile();
  assert.equal(h.runner.current().kind,'techniqueCue'); assert.equal(h.runner.remainingMs,1500); assert.equal(h.events.filter(x=>x==='bell').length,0);
  h.advance(1600); assert.equal(h.runner.current().kind,'drill'); assert.equal(h.events.filter(x=>x==='bell').length,1);
});
test('pause freezes remaining time and resuming in same second never duplicates beep', () => {
  const h=harness(p(5)); h.runner.play(); h.advance(2100); assert.equal(h.events.filter(x=>x==='beep').length,1);
  h.runner.pause(); h.advance(50000,false); assert.equal(h.runner.remainingMs,2900);
  h.runner.play(); assert.equal(h.events.filter(x=>x==='beep').length,1); h.advance(1000); assert.equal(h.events.filter(x=>x==='beep').length,2);
});
test('phase boundary gives bell precedence over countdown on a short phase', () => {
  const h=harness(p(4,2)); h.runner.play(); h.advance(4000); assert.deepEqual(h.events,['lock','bell']);
  h.advance(1000); assert.deepEqual(h.events,['lock','bell','beep']);
});
test('render is not responsible for sound and repeated same-second updates are silent', () => {
  const h=harness(p(3)); h.runner.play(); h.runner.render(); h.runner.render(); h.advance(100); h.advance(100);
  assert.equal(h.events.filter(x=>x==='beep').length,1);
});
test('boundaries cannot restart first or final phase, and pre-start navigation preserves Start', () => {
  const h=harness(p(5,10)); h.runner.go(-1); assert.equal(h.runner.index,0);
  h.runner.go(1); assert.equal(h.runner.controlState,'start'); assert.equal(h.runner.remainingMs,10000);
  h.runner.play(); h.advance(2500); h.runner.go(1); assert.equal(h.runner.remainingMs,7500); assert.equal(h.runner.index,1);
  h.runner.go(-1); assert.equal(h.runner.remainingMs,5000); assert.equal(h.runner.running,true);
  assert.equal(h.events.filter(x=>x==='lock').length,1);
});
test('done reset immediately restarts same drill/sparring plan', () => {
  const plan=p(4,5); const h=harness(plan); h.runner.play(); h.advance(10000); h.runner.reset();
  assert.equal(h.runner.plan,plan); assert.equal(h.runner.index,0); assert.equal(h.runner.running,true); assert.equal(h.runner.remainingMs,4000);
});
test('simulation reset generates fresh random draws, respects manual selections and original durations', () => {
  const options={athletes:[{name:'A'},{name:'B'}],workSeconds:5,prepSeconds:0,selection:'standard:2',athleteIndex:null};
  let draw=0; const factory=()=>buildSimulationPlan({...options,random:()=>draw});
  const h=harness(factory(),'simulation',factory); assert.equal(h.runner.current().athleteIndex,0); h.runner.play(); h.advance(10000);
  draw=.99; h.runner.reset(); assert.equal(h.runner.current().athleteIndex,1); assert.equal(h.runner.current().situation, factory()[0].situation); assert.equal(h.runner.current().duration,5); assert.equal(h.runner.running,true);
});
test('infinite elapsed excludes pause, includes suspension and renders floor seconds', () => {
  const h=harness([{kind:'infinite',duration:0}],'infinite'); h.runner.play(); h.advance(59900,false); h.runner.reconcile();
  assert.equal(formatTime(h.runner.elapsedMs/1000,true),'00:59'); h.runner.pause(); h.advance(5000,false); h.runner.play(); h.advance(100); assert.equal(h.runner.elapsedMs,60000);
  assert.equal(formatTime(.001,true),'00:00'); assert.equal(formatTime(.001),'00:01');
});
test('normalization carries seconds, borrows negative seconds and bounds time to original limits', () => {
  assert.deepEqual(normalizeTime(1,99,60),{minutes:2,seconds:39});
  assert.deepEqual(normalizeTime(1,-30,60),{minutes:0,seconds:30});
  assert.deepEqual(normalizeTime(100,99,60),{minutes:60,seconds:0});
  assert.deepEqual(normalizeTime(0,-5,30),{minutes:0,seconds:0});
  assert.deepEqual(normalizeTime(30,1,30),{minutes:30,seconds:0});
});
test('corrupt persisted mode, names, colors, count and settings do not prevent usable defaults', () => {
  const result=sanitizeState({mode:'bad', drill:{athleteCount:999,athletes:[{name:3,color:'evil'},{name:null}]},settings:{language:'bad',bellType:'bad',audioEnabled:'false'}});
  assert.equal(result.mode,'drill'); assert.equal(result.drill.athleteCount,2); assert.equal(result.drill.athletes[0].name,''); assert.equal(result.drill.athletes[0].color,'#0A84FF'); assert.equal(result.settings.language,'pt-BR'); assert.equal(result.settings.bellType,'boxing'); assert.equal(result.settings.audioEnabled,true);
});
test('legacy techniques above limit and custom situation identity are preserved during load', () => {
  const techniques=Array.from({length:22},(_,i)=>`T${i}`);
  const result=sanitizeState({drill:{athletes:[{techniques}]},simulation:{custom:['',null,'Kept'],selection:'custom:2'}});
  assert.deepEqual(result.drill.athletes[0].techniques,techniques);
  assert.equal(result.simulation.selection,'custom:0'); assert.deepEqual(result.simulation.custom,['Kept']);
});
test('legacy accessibleTextColor utility meets AA independently of the requested timer color policy', () => {
  const lum = h => h.match(/[a-f0-9]{2}/gi).map(c=>parseInt(c,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
  for (const bg of ['#0A84FF','#F5F7FA','#050608','#FF453A','#30D158','#BF5AF2']) {
    const fg=accessibleTextColor(bg); const a=lum(bg), b=lum(fg); assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,`${bg}/${fg}`);
  }
});
test('reset before completion preserves the previous ready-to-start behavior', () => {
  const h=harness(p(4,5)); h.runner.play(); h.advance(1000); h.runner.reset();
  assert.equal(h.runner.running,false); assert.equal(h.runner.controlState,'start'); assert.equal(h.runner.remainingMs,4000); assert.equal(h.pending.size,0);
});
