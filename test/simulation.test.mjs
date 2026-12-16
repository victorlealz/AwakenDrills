import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { buildSimulationPlan, simulationChoices } from '../public/js/engine.mjs';
const athletes = [{name:'A',color:'#0A84FF'},{name:'B',color:'#F5F7FA'}];
const options = {athletes,workSeconds:60,prepSeconds:5,selection:'standard:2',athleteIndex:1};
const expected = [
'Ganhando por 2 pontos – Segurar.',
'Perdendo por 4 pontos – Virar.',
'Perdendo por 4 pontos – Finalizar.',
'Empatado em 0x0 – Pontuar.',
'Ganhando por 1 vantagem – Segurar.',
'Perdendo por 1 vantagem – Virar.',
'Ganhando por 7 pontos – Administrar.',
'Perdendo por 2 pontos – Virar.',
'Perdendo por 10 pontos – Finalizar.',
'Empatado, com 1 punição a mais – Pontuar.',
'Ganhando por 3 pontos, fazendo guarda – Segurar.',
'Perdendo por 2 pontos, por cima – Passar a guarda.',
'Perdendo por 3 pontos, fazendo guarda – Virar.',
'Ganhando por 4 pontos, montado pelo adversário – Escapar.',
'Perdendo por 6 pontos – Virar.',
'Empatado em pontos, vantagens e punições – Pontuar.',
'Ganhando por 2 pontos, com 3 punições – Segurar sem ser punido.',
'Perdendo por 1 ponto – Virar.',
'Ganhando por 4 pontos – Finalizar.',
'Perdendo por 8 pontos – Finalizar.' ];
test('20 default situations reproduce the exact supplied text',()=>assert.deepEqual(simulationChoices().map(x=>x.text),expected));
test('manual selections create one fight preceded by a five-second cue',()=>{
 const plan=buildSimulationPlan({...options,random:()=>{throw Error('unexpected draw')}});
 assert.deepEqual(plan.map(x=>[x.kind,x.duration]),[['simulationPrepare',5],['simulationCue',5],['simulation',60]]);
 assert.ok(plan.every(x=>x.athleteIndex===1&&x.athleteName==='B'&&x.color==='#F5F7FA'&&x.situation===expected[2]));
});
test('zero preparation retains the entire five-second cue',()=>assert.deepEqual(buildSimulationPlan({...options,prepSeconds:0,workSeconds:12}).map(x=>[x.kind,x.duration]),[['simulationCue',5],['simulation',12]]));
test('random selection includes all standard and custom scenarios',()=>{
 const custom=['Custom A','Custom B']; const choices=simulationChoices(custom);
 choices.forEach((choice,i)=>assert.equal(buildSimulationPlan({...options,custom,selection:'random',random:()=>(i+.5)/choices.length}).at(-1).situation,choice.text));
});
test('athlete draw can choose either athlete and repeat',()=>{
 for(const [draw,target] of [[0,0],[.999,1],[.999,1]]) assert.equal(buildSimulationPlan({...options,athleteIndex:null,random:()=>draw}).at(-1).athleteIndex,target);
});
test('manual target uses only the scenario draw',()=>{
 let draws=0; const plan=buildSimulationPlan({...options,selection:'random',random:()=>{draws++;return .999}});
 assert.equal(draws,1); assert.equal(plan.at(-1).athleteIndex,1); assert.equal(plan.at(-1).situation,expected[19]);
});
test('custom text and selection IDs survive language changes',()=>{
 const custom=['  Texto próprio <b> & sinais  ']; const pt=simulationChoices(custom); const en=simulationChoices(custom,'en');
 assert.deepEqual(pt.map(x=>x.id),en.map(x=>x.id)); assert.notEqual(pt[0].text,en[0].text); assert.equal(en.at(-1).text,custom[0]);
 assert.equal(buildSimulationPlan({...options,custom,selection:'custom:0',language:'en'}).at(-1).situation,custom[0]);
});
test('exactly two athletes are required; timing and names have safe defaults',()=>{
 assert.throws(()=>buildSimulationPlan({...options,athletes:[athletes[0]]}));
 assert.throws(()=>buildSimulationPlan({...options,athletes:[...athletes,athletes[0]]}));
 const plan=buildSimulationPlan({...options,athletes:[{},{}],workSeconds:9999,language:'en'});assert.equal(plan.at(-1).duration,3600);assert.equal(plan.at(-1).athleteName,'Athlete 2');
});
const app=fs.readFileSync(new URL('../public/js/app.mjs',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../public/css/app.css',import.meta.url),'utf8');
test('Sparring immersive buttons reuse normal runner navigation',()=>{
 assert.match(app,/\['immersivePreviousPhase', -1\], \['immersiveNextPhase', 1\]/);
 assert.match(app,/if \(runner.mode !== 'sparring'\) return;\s*runner.go\(delta\);\s*showImmersiveControls\(\)/);
 assert.match(app,/\$\('previousPhase'\)\.onclick = \(\) => runner.go\(-1\)/);
 assert.match(app,/\$\('nextPhase'\)\.onclick = \(\) => runner.go\(1\)/);
 assert.match(css,/\.timer-controls \.skip-symbol\s*\{\s*margin:\s*auto;/);
});
test('new tab is positioned between sparring and infinite, with exclusive scenario selection',()=>{
 assert.deepEqual([...html.matchAll(/<button class="mode-button[^"]*" data-mode="([a-z]+)"/g)].map(x=>x[1]),['drill','sparring','simulation','infinite']);
 assert.match(html,/<select id="simulationSelection"><\/select>/);assert.ok(!html.includes('IBJJF'));assert.ok(!app.includes('IBJJF'));
});
test('existing storage key remains and situation is visible during the fight in fullscreen',()=>{
 assert.match(app,/const STORAGE_KEY = 'awaken-drills-v5\.4'/);
 assert.match(app,/\['drill', 'simulationCue', 'simulation'\]\.includes\(phase.kind\)/);
 assert.match(css,/\.immersive \.timer-screen:not\(\[data-mode="simulation"\]\) \.timer-center \.current-technique\s*\{\s*display:\s*none;/);
});
