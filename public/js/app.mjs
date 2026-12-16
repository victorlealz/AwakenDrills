import {
  assignUniqueColors,
  buildDrillPlan,
  buildSparringPlan,
  buildSimulationPlan,
  simulationChoices,
  formatTime,
  getContrastColor,
  accessibleTextColor,
  normalizeTime,
  AI_BATCH_SIZE,
  validateAIBatch,
  aiSimulationChoices
} from './engine.mjs?v=5.6.0';

const $ = id => document.getElementById(id);
const APP_VERSION = '5.6.0';
const STORAGE_KEY = 'awaken-drills-v5.4';
const LEGACY_KEYS = ['awaken-drills-v5.3', 'awaken-drills-v5.2', 'awaken-drills-v5'];
const PALETTE = ['#0A84FF', '#F5F7FA', '#050608', '#FF453A', '#30D158', '#BF5AF2'];

// Os quatro efeitos abaixo são os mesmos nomes/sons usados pela versão original.
// As URLs públicas são mantidas como fonte canônica para não substituí-los por sons gerados.
export const FILE_SOUNDS = Object.freeze({
  boxing: 'https://www.myinstants.com/media/sounds/boxing-bell.mp3',
  smash: 'https://www.myinstants.com/media/sounds/im-gonna-smash-your-boy.mp3',
  faaah: 'https://www.myinstants.com/media/sounds/faaah.mp3',
  fart: 'https://www.myinstants.com/media/sounds/dry-fart_3.mp3'
});

const I18N = {
  'pt-BR': {
    aiActivate:'Ativar IA', aiDeactivate:'Desativar IA', aiNewBatch:'Gerar novo lote', aiCancel:'Cancelar', aiSituations:'Situa\u00e7\u00f5es IA',
    aiReady:'Lote pronto.', aiFailed:'IA indispon\u00edvel. Tente novamente.', aiOffline:'Sem conex\u00e3o.',
    aiNotConfigured:'IA n\u00e3o configurada.', aiFreeRequired:'Confirme o plano gratuito antes de ativar a IA.',
    aiRateLimited:'Limite atingido. Tente novamente mais tarde.', aiAuth:'Verifique a chave da IA.',
    storageWarning:"Armazenamento indisponível. O treino funciona, mas alterações podem não ser salvas.",
    techniqueLimit:"Limite de 20 técnicas por atleta atingido.",
    restoreConfirm:"Restaurar padrões? As técnicas e situações personalizadas serão apagadas.",
    timeAdjusted:"Tempo ajustado aos limites permitidos.",
    removeTechnique:"Remover técnica",
    back:"Voltar",
    fullscreen:"Tela cheia",
    home:"Voltar para a tela inicial",
    ring:"Ringue clássico",
    double:"Ringue duplo",
    vintage:"Ringue vintage",
    jiuJitsuTimer:"CRONÔMETRO DE JIU-JITSU",
    sparringTimer:"CRONÔMETRO DE SPARRING",
    openTimer:"CRONÔMETRO LIVRE",
    pageTitle:"Cronômetro de Jiu-Jitsu - Awaken Drills",
    description:"Cronômetro de drills, sparring e simulação de Jiu-Jitsu, com suporte offline.",
    minutes:"Minutos",
    seconds:"Segundos",
    updateAvailable:"Nova versão disponível.",
    updateNow:"Atualizar",
    updateCloseTabs:"Feche as outras abas do aplicativo e tente novamente.",
    updateFailed:"Não foi possível atualizar agora. Tente novamente.",
    settings:'Configurações', generalPreferences:'Preferências gerais', language:'Idioma', sound:'Som', bellsAndAlerts:'Sinos e alertas',
    bell:'Sino', bellHelp:'Som ao trocar ou finalizar', previewBell:'Ouvir sino', finalCountdown:'Contagem final',
    finalCountdownHelp:'Bipes em 3, 2 e 1 segundos', keepAwake:'Manter tela ativa', keepAwakeHelp:'Durante cronômetros em execução',
    restoreDefaults:'Restaurar padrões', drillsTitle:'Drills', roundsTitle:'Rounds', athletes:'Atletas', setsPerAthlete:'Séries por atleta',
    prepare:'Preparar', drillTime:'Tempo do drill', colorIsBackground:'Cor = fundo do cronômetro', startDrill:'Iniciar drill', rounds:'Rounds',
    round:'Tempo de Luta', rest:'Descanso', startSparring:'Iniciar sparring', infiniteTitle:'Contagem infinita',
    infiniteHelp:'Cronômetro crescente sem limite de tempo.', startInfinite:'Iniciar contagem', athlete:'Atleta', name:'Nome', technique:'Técnica',
    techniqueOptional:'opcional', techniquePlaceholder:'Digite uma técnica', add:'Adicionar', noTechnique:'Nenhuma técnica', nextTechnique:'TÉCNICA',
    phasePrepare:'PREPARAR', phaseTechnique:'TÉCNICA', phaseDrill:'DRILL', phaseSparring:'SPARRING', phaseRest:'DESCANSO',
    phaseInfinite:'CONTAGEM INFINITA', phaseEnd:'FIM', pause:'Pausar', continue:'Continuar', start:'Iniciar', done:'Concluído', resetSession:'Reiniciar sessão',
    sessionDone:'Sessão concluída.', drillTimeRequired:'Defina um tempo de drill maior que zero.',
    roundTimeRequired:'Defina um tempo de round maior que zero.', setProgress:'Série {current}/{total} · {athlete}',
    roundProgress:'Round {current}/{total}', nextRound:'Próximo: round {current}/{total}', duplicateTechnique:'Essa técnica já foi adicionada.',
    simulationTitle:'Simulação', startSimulation:'Iniciar simulação', situations:'Situações de luta', standardSituations:'Situações padrão', customSituations:'Situações personalizadas',
    randomSituation:'Aleatória', situationPlaceholder:'Digite uma situação', noSituation:'Nenhuma situação personalizada',
    simulationTarget:'Direcionar situação para este atleta', simulationTargetHelp:'Sem seleção, o atleta será sorteado.',
    phaseSimulation:'SIMULAÇÃO', phaseSituation:'SITUAÇÃO', simulationTimeRequired:'Defina um tempo de luta maior que zero.',
    duplicateSituation:'Essa situação já foi adicionada.', removeSituation:'Remover situação', previousStage:'Etapa anterior', nextStage:'Próxima etapa'
  },
  en: {
    aiActivate:'Activate AI', aiDeactivate:'Deactivate AI', aiNewBatch:'Generate new batch', aiCancel:'Cancel', aiSituations:'AI situations',
    aiReady:'Batch ready.', aiFailed:'AI unavailable. Try again.', aiOffline:'No connection.',
    aiNotConfigured:'AI not configured.', aiFreeRequired:'Confirm the free tier before activating AI.',
    aiRateLimited:'Limit reached. Try again later.', aiAuth:'Check the AI key.',
    storageWarning:"Storage unavailable. Training works, but changes may not be saved.",
    techniqueLimit:"Limit of 20 techniques per athlete reached.",
    restoreConfirm:"Restore defaults? Custom techniques and situations will be deleted.",
    timeAdjusted:"Time adjusted to the allowed limits.",
    removeTechnique:"Remove technique",
    back:"Back",
    fullscreen:"Fullscreen",
    home:"Return to home screen",
    ring:"Classic ring",
    double:"Double ring",
    vintage:"Vintage ring",
    jiuJitsuTimer:"JIU-JITSU TIMER",
    sparringTimer:"SPARRING TIMER",
    openTimer:"OPEN TIMER",
    pageTitle:"BJJ Drills - Awaken Drills",
    description:"Jiu-Jitsu drills, sparring and simulation timer, with offline support.",
    minutes:"Minutes",
    seconds:"Seconds",
    updateAvailable:"New version available.",
    updateNow:"Update",
    updateCloseTabs:"Close the other app tabs and try again.",
    updateFailed:"Could not update now. Try again.",
    settings:'Settings', generalPreferences:'General preferences', language:'Language', sound:'Sound', bellsAndAlerts:'Bells and alerts',
    bell:'Bell', bellHelp:'Sound when switching or finishing', previewBell:'Preview bell', finalCountdown:'Final countdown',
    finalCountdownHelp:'Beeps at 3, 2 and 1 seconds', keepAwake:'Keep screen awake', keepAwakeHelp:'While timers are running',
    restoreDefaults:'Restore defaults', drillsTitle:'Drills', roundsTitle:'Rounds', athletes:'Athletes', setsPerAthlete:'Sets per athlete',
    prepare:'Get ready', drillTime:'Drill time', colorIsBackground:'Color = timer background', startDrill:'Start drill', rounds:'Rounds',
    round:'Round', rest:'Rest', startSparring:'Start sparring', infiniteTitle:'Infinite count',
    infiniteHelp:'Count-up timer with no time limit.', startInfinite:'Start count', athlete:'Athlete', name:'Name', technique:'Technique',
    techniqueOptional:'optional', techniquePlaceholder:'Type a technique', add:'Add', noTechnique:'No technique', nextTechnique:'TECHNIQUE',
    phasePrepare:'GET READY', phaseTechnique:'TECHNIQUE', phaseDrill:'DRILL', phaseSparring:'SPARRING', phaseRest:'REST',
    phaseInfinite:'INFINITE COUNT', phaseEnd:'END', pause:'Pause', continue:'Continue', start:'Start', done:'Done', resetSession:'Reset session',
    sessionDone:'Session complete.', drillTimeRequired:'Set a drill time greater than zero.',
    roundTimeRequired:'Set a round time greater than zero.', setProgress:'Set {current}/{total} · {athlete}',
    roundProgress:'Round {current}/{total}', nextRound:'Next: round {current}/{total}', duplicateTechnique:'That technique has already been added.',
    simulationTitle:'Simulation', startSimulation:'Start simulation', situations:'Fight situations', standardSituations:'Standard situations', customSituations:'Custom situations',
    randomSituation:'Random', situationPlaceholder:'Type a situation', noSituation:'No custom situations',
    simulationTarget:'Assign situation to this athlete', simulationTargetHelp:'If neither is selected, the athlete will be chosen randomly.',
    phaseSimulation:'SIMULATION', phaseSituation:'SITUATION', simulationTimeRequired:'Set a fight time greater than zero.',
    duplicateSituation:'That situation has already been added.', removeSituation:'Remove situation', previousStage:'Previous stage', nextStage:'Next stage'
  }
};

const defaultState = () => ({
  settings: {
    language: 'pt-BR',
    audioEnabled: true,
    bellType: 'boxing',
    countdownBeeps: true,
    wakeLockEnabled: true
  },
  mode: 'drill',
  drill: {
    athleteCount: 2,
    sets: 2,
    prep: 5,
    minutes: 1,
    seconds: 0,
    athletes: [
      { name:'', color:PALETTE[0], techniques:[] },
      { name:'', color:PALETTE[1], techniques:[] },
      { name:'', color:PALETTE[2], techniques:[] },
      { name:'', color:PALETTE[3], techniques:[] }
    ]
  },
  sparring: { rounds:5, prep:10, minutes:5, seconds:0, restMinutes:1, restSeconds:0 },
  simulation: {
    prep:5, minutes:1, seconds:0, selection:'random', athleteIndex:null, custom:[],
    athletes:[{ name:'', color:PALETTE[0] }, { name:'', color:PALETTE[1] }]
  }
});

let storageUnavailable = false;
let storageWarned = false;
let state = loadState();
const techniqueDrafts = new Map();
const aiSession = { enabled:false, busy:false, items:[], selection:'random', controller:null, requestId:0 };
let wakeLock = null;
let immersiveControlsTimer = 0;

function t(key, vars = {}) {
  let value = (I18N[state.settings.language] || I18N['pt-BR'])[key] || key;
  return value.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
}

export function sanitizeState(saved) {
  const base = defaultState();
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return base;
  const int = (value, min, max, fallback) => Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max ? Number(value) : fallback;
  const choice = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;
  const prep = (value, allowed, fallback) => choice(Number(value), allowed, fallback);
  const athleteCount = int(saved.drill?.athleteCount, 1, 4, base.drill.athleteCount);
  const athletes = base.drill.athletes.map((athlete, index) => {
    const previous = saved.drill?.athletes?.[index] || {};
    // Do not discard techniques created by older versions above the UI limit.
    const techniques = Array.isArray(previous.techniques)
      ? previous.techniques.filter(value => typeof value === 'string' || typeof value === 'number').map(value => String(value).trim()).filter(Boolean) : [];
    return { name: typeof previous.name === 'string' ? previous.name : athlete.name,
      color: choice(previous.color, PALETTE, athlete.color), techniques };
  });
  const previousSimulation = saved.simulation || {};
  const simulationAthletes = base.simulation.athletes.map((athlete, index) => {
    const previous = previousSimulation.athletes?.[index] || {};
    return { name: typeof previous.name === 'string' ? previous.name : athlete.name, color: choice(previous.color, PALETTE, athlete.color) };
  });
  // Reindex a selected custom situation if corrupt/empty entries must be removed.
  const rawCustom = Array.isArray(previousSimulation.custom) ? previousSimulation.custom : [];
  const custom = [];
  let selectedCustom = null;
  rawCustom.forEach((value, index) => {
    if (typeof value !== 'string' || !value.trim()) return;
    if (previousSimulation.selection === `custom:${index}`) selectedCustom = `custom:${custom.length}`;
    custom.push(value);
  });
  const candidate = selectedCustom ?? (typeof previousSimulation.selection === 'string' && previousSimulation.selection.startsWith('standard:') ? previousSimulation.selection : 'random');
  const selection = simulationChoices(custom).some(item => item.id === candidate) ? candidate : 'random';
  const settings = saved.settings || {};
  const times = (section, defaults, max) => normalizeTime(section?.minutes ?? defaults.minutes, section?.seconds ?? defaults.seconds, max);
  const rest = normalizeTime(saved.sparring?.restMinutes ?? base.sparring.restMinutes, saved.sparring?.restSeconds ?? base.sparring.restSeconds, 30);
  return {
    mode: choice(saved.mode, ['drill', 'sparring', 'simulation', 'infinite'], base.mode),
    settings: {
      language: choice(settings.language, ['pt-BR', 'en'], base.settings.language),
      bellType: choice(settings.bellType, [...Object.keys(FILE_SOUNDS), 'ring', 'double', 'vintage'], base.settings.bellType),
      ...Object.fromEntries(['audioEnabled', 'countdownBeeps', 'wakeLockEnabled'].map(key => [key, typeof settings[key] === 'boolean' ? settings[key] : base.settings[key]]))
    },
    drill: { athleteCount, sets: int(saved.drill?.sets, 1, 10, base.drill.sets),
      prep: prep(saved.drill?.prep, [0,3,5,10,15,20,30], base.drill.prep),
      ...times(saved.drill, base.drill, 60), athletes: assignUniqueColors(athletes, athleteCount, PALETTE) },
    sparring: { rounds: int(saved.sparring?.rounds, 1, 10, base.sparring.rounds),
      prep: prep(saved.sparring?.prep, [0,5,10,15,30], base.sparring.prep), ...times(saved.sparring, base.sparring, 60),
      restMinutes: rest.minutes, restSeconds: rest.seconds },
    simulation: { prep: prep(previousSimulation.prep, [0,3,5,10,15,20,30], base.simulation.prep),
      ...times(previousSimulation, base.simulation, 60), custom, selection,
      athleteIndex: previousSimulation.athleteIndex === 0 || previousSimulation.athleteIndex === 1 ? previousSimulation.athleteIndex : null,
      athletes: assignUniqueColors(simulationAthletes, 2, PALETTE) }
  };
}

function loadState() {
  let raw;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) for (const key of LEGACY_KEYS) {
      raw = localStorage.getItem(key);
      if (raw) break;
    }
  } catch { storageUnavailable = true; return defaultState(); }
  try { return sanitizeState(raw ? JSON.parse(raw) : null); }
  catch { return defaultState(); }
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch { storageUnavailable = true; }
  if (storageUnavailable && !storageWarned && typeof document !== 'undefined' && $('toast')) {
    storageWarned = true;
    toast(t('storageWarning'), 5000);
  }
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, char => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[char]));
}

function toast(message, duration = 1800) {
  const element = $('toast');
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { element.hidden = true; }, duration);
}

function applyLanguage() {
  document.documentElement.lang = state.settings.language;
  document.title = t('pageTitle');
  document.querySelector('meta[name=description]').content = t('description');
  document.querySelectorAll('[data-i18n-label]').forEach(element => element.setAttribute('aria-label', t(element.dataset.i18nLabel)));
  document.querySelectorAll('[data-i18n]').forEach(element => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll('[data-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === state.settings.language));
  });
  renderAthletes();
  renderSimulationAthletes();
  renderSimulationSituations();
  document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
    element.setAttribute('aria-label', element.placeholder);
  });
  renderAIControls();
  runner.render();
}

function updateMarkup(element, markup) {
  if (element.dataset.renderedMarkup === markup) return;
  const active = document.activeElement;
  const focused = element.contains(active) ? Array.from(element.querySelectorAll('button')).indexOf(active) : -1;
  element.innerHTML = markup;
  element.dataset.renderedMarkup = markup;
  if (focused >= 0) {
    const buttons = element.querySelectorAll('button');
    const replacement = buttons[Math.min(focused, buttons.length - 1)];
    if (replacement && !replacement.disabled) replacement.focus({ preventScroll:true });
  }
}

function updateName(input, value) {
  if (input.value !== value && document.activeElement !== input) input.value = value;
}

function renderAthletes() {
  const container = $('athletesContainer');
  const count = Number(state.drill.athleteCount);
  while (container.children.length > count) {
    const card = container.lastElementChild;
    const input = card.querySelector('[data-tech]');
    techniqueDrafts.set(Number(input.dataset.tech), input.value);
    card.remove();
  }
  for (let index = 0; index < count; index += 1) {
    const athlete = state.drill.athletes[index];
    let card = container.children[index];
    if (!card) {
      card = document.createElement('div');
      card.className = 'athlete-card';
      card.innerHTML = `<div class="athlete-top"><div><div class="athlete-number"></div>
        <label class="field"><span></span><input data-name="${index}"></label></div>
        <div class="color-picker"></div></div><div class="tech-box">
        <div class="tech-box-header"><span></span><small></small></div>
        <div class="tech-custom"><input data-tech="${index}"><button data-add="${index}" type="button"></button></div>
        <div class="tech-chips"></div></div>`;
      card.querySelector('[data-tech]').value = techniqueDrafts.get(index) || '';
      techniqueDrafts.delete(index);
      container.appendChild(card);
    }
    card.style.setProperty('--athlete-color', athlete.color);
    card.querySelector('.athlete-number').textContent = `${t('athlete')} ${index + 1}`;
    card.querySelector('.field span').textContent = t('name');
    updateName(card.querySelector('[data-name]'), athlete.name);
    const used = new Set(state.drill.athletes.slice(0, count).map((item, itemIndex) => itemIndex === index ? null : item.color));
    updateMarkup(card.querySelector('.color-picker'), PALETTE.map(color => `<button type="button" class="color-dot" data-color="${color}" data-athlete="${index}" style="--dot:${color}" aria-label="${color}" aria-pressed="${athlete.color === color}" ${used.has(color) ? 'disabled' : ''}></button>`).join(''));
    card.querySelector('.tech-box-header span').textContent = t('technique');
    card.querySelector('.tech-box-header small').textContent = t('techniqueOptional');
    const input = card.querySelector('[data-tech]');
    input.placeholder = t('techniquePlaceholder');
    input.setAttribute('aria-label', t('techniquePlaceholder'));
    card.querySelector('[data-add]').textContent = t('add');
    updateMarkup(card.querySelector('.tech-chips'), athlete.techniques.length
      ? athlete.techniques.map((technique, techniqueIndex) => `<span class="tech-chip"><b>${techniqueIndex + 1}</b><span class="chip-text">${escapeHtml(technique)}</span><button type="button" data-remove="${techniqueIndex}" data-athlete="${index}" aria-label="${t('removeTechnique')}">×</button></span>`).join('')
      : `<span class="empty-tech">${t('noTechnique')}</span>`);
  }
}

function renderSimulationAthletes() {
  const container = $('simulationAthletes');
  state.simulation.athletes.forEach((athlete, index) => {
    let card = container.children[index];
    if (!card) {
      card = document.createElement('div');
      card.className = 'athlete-card';
      card.innerHTML = `<div class="athlete-top"><div><div class="athlete-number"></div>
        <label class="field"><span></span><input data-simulation-name="${index}"></label></div>
        <div class="color-picker"></div></div>
        <label class="simulation-target"><input type="checkbox" data-simulation-target="${index}"><span></span></label>`;
      container.appendChild(card);
    }
    card.style.setProperty('--athlete-color', athlete.color);
    card.querySelector('.athlete-number').textContent = `${t('athlete')} ${index + 1}`;
    card.querySelector('.field span').textContent = t('name');
    updateName(card.querySelector('[data-simulation-name]'), athlete.name);
    const otherColor = state.simulation.athletes[1 - index].color;
    updateMarkup(card.querySelector('.color-picker'), PALETTE.map(color => `<button type="button" class="color-dot" data-simulation-color="${color}" data-simulation-athlete="${index}" style="--dot:${color}" aria-label="${color}" aria-pressed="${athlete.color === color}" ${otherColor === color ? 'disabled' : ''}></button>`).join(''));
    card.querySelector('[data-simulation-target]').checked = state.simulation.athleteIndex === index;
    card.querySelector('.simulation-target span').textContent = t('simulationTarget');
  });
}

function renderSimulationSituations() {
  const select = $('simulationSelection');
  select.replaceChildren(new Option(t('randomSituation'), 'random'));
  const choices = aiSession.enabled ? aiSimulationChoices(aiSession.items, state.settings.language) : simulationChoices(state.simulation.custom, state.settings.language);
  const groups = aiSession.enabled ? [['ai:', 'aiSituations']] : [['standard:', 'standardSituations'], ['custom:', 'customSituations']];
  for (const [prefix, label] of groups) {
    const group = document.createElement('optgroup');
    group.label = t(label);
    choices.filter(choice => choice.id.startsWith(prefix)).forEach(choice => {
      const text = prefix === 'standard:' ? `${String(Number(choice.id.slice(prefix.length)) + 1).padStart(2, '0')}. ${choice.text}` : choice.text;
      group.appendChild(new Option(text, choice.id));
    });
    if (group.children.length) select.appendChild(group);
  }
  select.value = aiSession.enabled ? aiSession.selection : state.simulation.selection;
  if (!select.value) select.value = 'random';
  $('simulationCustomList').innerHTML = state.simulation.custom.length
    ? state.simulation.custom.map((situation, index) => `<span class="tech-chip"><span class="chip-text">${escapeHtml(situation)}</span><button type="button" data-remove-situation="${index}" aria-label="${t('removeSituation')}">×</button></span>`).join('')
    : `<span class="empty-tech">${t('noSituation')}</span>`;
}


function renderAIControls() {
  const toggle = $('toggleAI');
  if (!toggle) return;
  toggle.textContent = t(aiSession.busy ? 'aiCancel' : aiSession.enabled ? 'aiDeactivate' : 'aiActivate');
  toggle.setAttribute('aria-pressed', String(aiSession.enabled));
  toggle.setAttribute('aria-busy', String(aiSession.busy));
  $('newAIBatch').textContent = t('aiNewBatch');
  $('newAIBatch').hidden = !aiSession.enabled;
  $('newAIBatch').disabled = aiSession.busy;
}

function cancelAIGeneration() {
  aiSession.requestId += 1;
  aiSession.controller?.abort();
  aiSession.controller = null;
  aiSession.busy = false;
  renderAIControls();
}

function deactivateAI() {
  cancelAIGeneration();
  aiSession.enabled = false;
  aiSession.items = [];
  aiSession.selection = 'random';
  renderAIControls();
  renderSimulationSituations();
}

async function generateAIBatch() {
  if (aiSession.busy) return;
  if (navigator.onLine === false) return toast(t('aiOffline'), 3500);
  const id = ++aiSession.requestId;
  const controller = new AbortController();
  aiSession.controller = controller;
  aiSession.busy = true;
  renderAIControls();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const response = await fetch('/api/ai/situations', {
      method:'POST', headers:{'Content-Type':'application/json'}, cache:'no-store',
      credentials:'same-origin', signal:controller.signal,
      body:JSON.stringify({exclude:aiSession.items})
    });
    if (id !== aiSession.requestId) return;
    const data = await response.json();
    if (!response.ok) {
      const messages = {NOT_CONFIGURED:'aiNotConfigured', FREE_TIER_REQUIRED:'aiFreeRequired',
        RATE_LIMITED:'aiRateLimited', QUOTA_EXHAUSTED:'aiRateLimited', INVALID_KEY:'aiAuth'};
      throw new Error(messages[data?.error] || 'aiFailed');
    }
    const items = validateAIBatch(data?.scenarios, aiSession.items);
    if (items.length !== AI_BATCH_SIZE) throw new Error('aiFailed');
    if (id !== aiSession.requestId) return;
    aiSession.items = items;
    aiSession.enabled = true;
    aiSession.selection = 'random';
    renderSimulationSituations();
    toast(t('aiReady'));
  } catch (error) {
    if (id !== aiSession.requestId) return;
    const keys = ['aiNotConfigured','aiFreeRequired','aiRateLimited','aiAuth'];
    toast(t(keys.includes(error.message) ? error.message : 'aiFailed'), 4500);
  } finally {
    clearTimeout(timeout);
    if (id === aiSession.requestId) {
      aiSession.busy = false;
      aiSession.controller = null;
      renderAIControls();
    }
  }
}

function addSimulationSituation() {
  const input = $('simulationCustomInput');
  const value = input.value.trim();
  if (!value) return;
  if (state.simulation.custom.some(item => item.trim().toLowerCase() === value.trim().toLowerCase())) {
    toast(t('duplicateSituation'));
    return;
  }
  state.simulation.custom.push(value);
  input.value = '';
  saveState();
  renderSimulationSituations();
}

function syncUI() {
  $('athleteCount').value = state.drill.athleteCount;
  $('drillSets').value = state.drill.sets;
  $('drillPrep').value = state.drill.prep;
  $('drillMinutes').value = state.drill.minutes;
  $('drillSeconds').value = state.drill.seconds;
  $('sparringRounds').value = state.sparring.rounds;
  $('sparringPrep').value = state.sparring.prep;
  $('sparringMinutes').value = state.sparring.minutes;
  $('sparringSeconds').value = state.sparring.seconds;
  $('restMinutes').value = state.sparring.restMinutes;
  $('restSeconds').value = state.sparring.restSeconds;
  $('simulationPrep').value = state.simulation.prep;
  $('simulationMinutes').value = state.simulation.minutes;
  $('simulationSeconds').value = state.simulation.seconds;
  $('simulationCustomInput').value = '';
  renderSimulationAthletes();
  renderSimulationSituations();
  $('audioEnabled').checked = state.settings.audioEnabled;
  $('countdownBeeps').checked = state.settings.countdownBeeps;
  $('wakeLockEnabled').checked = state.settings.wakeLockEnabled;
  $('bellType').value = state.settings.bellType;
  if (!$('bellType').value) {
    state.settings.bellType = 'boxing';
    $('bellType').value = 'boxing';
  }
  renderAthletes();
}

function collectSetup() {
  state.drill.athleteCount = Number($('athleteCount').value);
  state.drill.sets = Number($('drillSets').value);
  state.drill.prep = Number($('drillPrep').value);
  state.sparring.rounds = Number($('sparringRounds').value);
  state.sparring.prep = Number($('sparringPrep').value);
  state.simulation.prep = Number($('simulationPrep').value);
  let adjusted = false;
  for (const [section, prefix, max, minutesKey, secondsKey] of [
    ['drill', 'drill', 60, 'minutes', 'seconds'], ['sparring', 'sparring', 60, 'minutes', 'seconds'],
    ['sparring', 'rest', 30, 'restMinutes', 'restSeconds'], ['simulation', 'simulation', 60, 'minutes', 'seconds']
  ]) {
    const m = $(`${prefix}Minutes`), sec = $(`${prefix}Seconds`);
    const normalized = normalizeTime(m.value, sec.value, max);
    adjusted ||= m.validity.badInput || sec.validity.badInput || Number(m.value) !== normalized.minutes || Number(sec.value) !== normalized.seconds;
    state[section][minutesKey] = normalized.minutes;
    state[section][secondsKey] = normalized.seconds;
    m.value = normalized.minutes;
    sec.value = normalized.seconds;
  }
  saveState();
  if (adjusted) toast(t('timeAdjusted'));
}

function setMode(mode) {
  if (!['drill', 'sparring', 'simulation', 'infinite'].includes(mode)) mode = 'drill';
  state.mode = mode;
  ['drill', 'sparring', 'simulation', 'infinite'].forEach(name => {
    $(`${name}Setup`).hidden = name !== mode;
    document.querySelector(`[data-mode="${name}"]`).classList.toggle('is-active', name === mode);
  });
  saveState();
}

const LOCAL_SOUNDS = Object.fromEntries(Object.entries(FILE_SOUNDS).map(([key, url]) => [key, `/assets/audio/${url.split('/').pop()}`]));
const audio = {
  ctx: null,
  players: new Map(),
  local: new Set(),
  generation: 0,
  bellUntil: 0,
  active: null,
  doubleTimer: 0,

  async detectLocal() {
    await Promise.allSettled(Object.entries(LOCAL_SOUNDS).map(async ([key, url]) => {
      const response = await fetch(url, { method:'HEAD' });
      if (response.ok && /^audio\//i.test(response.headers.get('content-type') || '')) this.local.add(key);
    }));
  },

  ensure() {
    if (!state.settings.audioEnabled) return;
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') this.ctx.resume()?.catch(() => {});
    } catch {}
  },

  tone(freq = 880, duration = 0.08) {
    if (!state.settings.audioEnabled) return;
    this.ensure();
    if (!this.ctx) return;
    try {
      const oscillator = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
      oscillator.connect(gain).connect(this.ctx.destination);
      oscillator.start();
      oscillator.stop(this.ctx.currentTime + duration);
    } catch {}
  },

  beep() {
    if (Date.now() < this.bellUntil || (this.active && !this.active.paused && !this.active.ended)) return;
    this.tone(1050, 0.07);
  },

  filePlayer(key) {
    if (!FILE_SOUNDS[key]) return null;
    let player = this.players.get(key);
    if (!player) {
      player = new Audio(this.local.has(key) ? LOCAL_SOUNDS[key] : FILE_SOUNDS[key]);
      player.preload = 'auto';
      this.players.set(key, player);
    }
    return player;
  },

  // Run inside the actual tap, before awaiting fullscreen (important on iOS).
  prime() {
    this.ensure();
    if (!state.settings.audioEnabled) return;
    try {
      const player = this.filePlayer(state.settings.bellType);
      if (!player || player === this.active && !player.paused) return;
      const token = this.generation;
      player.muted = true;
      const finish = () => {
        if (token !== this.generation) return;
        player.pause();
        try { player.currentTime = 0; } catch {}
        player.muted = false;
      };
      Promise.resolve(player.play()).then(finish, finish);
    } catch {}
  },

  stop() {
    this.generation += 1;
    clearTimeout(this.doubleTimer);
    for (const player of this.players.values()) {
      player.onerror = null;
      player.pause();
      player.muted = false;
    }
    this.active = null;
    this.bellUntil = 0;
  },

  playFile(key) {
    const token = this.generation;
    let fallbackUsed = false;
    let player;
    const fallback = () => {
      if (fallbackUsed || token !== this.generation) return;
      fallbackUsed = true;
      if (player) { player.onerror = null; player.pause(); }
      this.active = null;
      this.bellUntil = Date.now() + 300;
      this.tone(660, 0.22);
    };
    try {
      player = this.filePlayer(key);
      if (!player) return fallback();
      this.active = player;
      player.onerror = fallback;
      player.pause();
      player.muted = false;
      player.currentTime = 0;
      // A blocked or very slow resource must not leave the timer silent.
      const timeout = setTimeout(fallback, 1500);
      Promise.resolve(player.play()).then(() => clearTimeout(timeout), () => { clearTimeout(timeout); fallback(); });
    } catch { fallback(); }
  },

  bell() {
    if (!state.settings.audioEnabled) return;
    this.stop();
    this.ensure();
    this.bellUntil = Date.now() + 350;
    const selected = state.settings.bellType;
    if (FILE_SOUNDS[selected]) return this.playFile(selected);
    this.tone(selected === 'vintage' ? 520 : selected === 'double' ? 760 : 660, 0.22);
    if (selected === 'double') this.doubleTimer = setTimeout(() => this.tone(760, 0.18), 120);
  }
};

// Keep a single request in flight; release the exact acquired lock, never a newer one.
let wakeRequest = null;
let wakeGeneration = 0;
async function requestWakeLock() {
  if (!runner.running || !state.settings.wakeLockEnabled || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  if (wakeLock && !wakeLock.released || wakeRequest) return;
  const generation = wakeGeneration;
  const pending = (async () => {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (generation !== wakeGeneration || !runner.running || !state.settings.wakeLockEnabled || document.visibilityState !== 'visible') {
        await lock.release();
        return;
      }
      wakeLock = lock;
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; }, { once:true });
    } catch {}
  })();
  wakeRequest = pending;
  await pending;
  if (wakeRequest === pending) wakeRequest = null;
  // A pause/resume may have invalidated the pending request before it resolved.
  if (generation !== wakeGeneration && runner.running) requestWakeLock();
}

async function releaseWakeLock() {
  wakeGeneration += 1;
  const lock = wakeLock;
  wakeLock = null;
  try { await lock?.release(); } catch {}
}

export class TimerRunner {
  constructor({ now = () => Date.now(), schedule = callback => document.visibilityState === 'hidden'
    ? { id:setTimeout(callback, 100), timeout:true } : { id:requestAnimationFrame(callback), timeout:false },
    cancel = task => task.timeout ? clearTimeout(task.id) : cancelAnimationFrame(task.id),
    ring = () => audio.bell(), beep = () => audio.beep(),
    beepsEnabled = () => state.settings.countdownBeeps,
    lock = requestWakeLock, unlock = releaseWakeLock,
    onDone = () => { $('announcement').textContent = t('sessionDone'); showImmersiveControls(); },
    onReset = restart => { $('announcement').textContent = ''; audio.stop(); if (restart) audio.prime(); },
    } = {}) {
    Object.assign(this, { now, schedule, cancel, ring, beep, beepsEnabled, lock, unlock, onDone, onReset });
    this.plan = [];
    this.index = 0;
    this.running = false;
    this.remainingMs = 0;
    this.elapsedMs = 0;
    this.frame = null;
    this.mode = 'drill';
    this.controlState = 'start';
    this.lastBeepSecond = null;
    this.planFactory = null;
  }

  current() { return this.plan[this.index]; }

  load(plan, mode, planFactory = null) {
    if (this.running) this.unlock();
    this.stopLoop();
    this.running = false;
    this.plan = Array.isArray(plan) ? plan : [];
    this.index = 0;
    this.mode = mode;
    this.planFactory = planFactory;
    this.remainingMs = mode === 'infinite' ? 0 : (this.plan[0]?.duration || 0) * 1000;
    this.elapsedMs = 0;
    this.controlState = 'start';
    this.lastBeepSecond = null;
    this.render();
  }

  stopLoop() {
    if (this.frame !== null) this.cancel(this.frame);
    this.frame = null;
  }

  play({ initialBell = false } = {}) {
    if (!this.current() || this.controlState === 'done' || this.running) return;
    this.running = true;
    const now = this.now();
    if (this.mode === 'infinite') this.startedAt = now - this.elapsedMs;
    else this.endAt = now + this.remainingMs;
    this.controlState = 'pause';
    this.lock();
    this.update(now, initialBell);
    this.loop();
  }

  pause() {
    if (!this.running) return;
    // Reconcile first, including when the click arrives immediately after suspension.
    this.update(this.now(), true);
    if (!this.running) return;
    this.running = false;
    this.stopLoop();
    this.controlState = 'continue';
    this.unlock();
    this.render();
  }

  toggle() {
    if (this.running) this.pause();
    else if (this.controlState === 'done') this.reset();
    else this.play();
  }

  loop() {
    this.stopLoop();
    if (!this.running) return;
    this.frame = this.schedule(() => {
      this.frame = null;
      if (!this.running) return;
      this.update(this.now());
      this.loop();
    });
  }

  reconcile() {
    if (!this.running) return;
    this.update(this.now());
    this.loop();
  }

  shouldRingAtTransition(finished, next) {
    if (!next) return true;
    if (this.mode === 'simulation') return next.kind === 'simulation';
    if (next.kind === 'techniqueCue') return false;
    if (finished?.kind === 'techniqueCue' && next.kind === 'drill') return true;
    return finished?.kind !== 'techniqueCue';
  }

  update(now = this.now(), suppressBeep = false) {
    if (!this.running) return;
    if (this.mode === 'infinite') {
      this.elapsedMs = Math.max(this.elapsedMs, now - this.startedAt);
      this.render();
      return;
    }
    let transition = false;
    let ring = false;
    // Anchor every phase to the previous deadline rather than the delayed callback.
    // Only the transition into the CURRENT phase (or end) is audible after a gap.
    while (now >= this.endAt) {
      const finished = this.current();
      const next = this.plan[this.index + 1];
      if (!next) {
        this.running = false;
        this.stopLoop();
        this.remainingMs = 0;
        this.ring();
        this.controlState = 'done';
        this.unlock();
        this.render();
        this.onDone();
        return;
      }
      ring = this.shouldRingAtTransition(finished, next);
      transition = true;
      this.index += 1;
      this.endAt += next.duration * 1000;
      this.lastBeepSecond = null;
    }
    this.remainingMs = Math.max(0, this.endAt - now);
    if (transition && ring) this.ring();
    const seconds = Math.ceil(this.remainingMs / 1000);
    if (!['techniqueCue', 'simulationCue'].includes(this.current()?.kind) && seconds >= 1 && seconds <= 3 && seconds !== this.lastBeepSecond) {
      this.lastBeepSecond = seconds;
      if (!suppressBeep && !(transition && ring) && this.beepsEnabled()) this.beep();
    }
    this.render();
  }

  canGo(delta) {
    return this.mode !== 'infinite' && this.mode !== 'simulation' && this.controlState !== 'done'
      && this.index + delta >= 0 && this.index + delta < this.plan.length;
  }

  go(delta) {
    if (this.running) this.update(this.now(), true);
    if (!this.canGo(delta)) return;
    this.index += delta;
    this.remainingMs = this.current().duration * 1000;
    this.lastBeepSecond = null;
    if (this.running) {
      this.endAt = this.now() + this.remainingMs;
      this.update(this.now());
      this.loop();
    } else this.render();
  }

  reset() {
    const restart = this.controlState === 'done';
    const mode = this.mode;
    const factory = this.planFactory;
    const plan = factory ? factory() : this.plan;
    this.onReset(restart);
    this.load(plan, mode, factory);
    if (!restart) return;
    const initialBell = ['drill', 'sparring'].includes(plan[0]?.kind);
    if (initialBell) this.ring();
    this.play({ initialBell });
  }

  render() {
    const phase = this.current();
    if (!phase || !$('timerScreen')) return;

    const total = Math.max(1, (phase.duration || 1) * 1000);
    const isDone = this.controlState === 'done' && this.mode !== 'infinite';
    $('clock').textContent = isDone
      ? t('phaseEnd')
      : this.mode === 'infinite' ? formatTime(this.elapsedMs / 1000, true) : formatTime(this.remainingMs / 1000);
    $('phaseBarFill').style.width = isDone
      ? '100%'
      : this.mode === 'infinite'
        ? '0%'
        : `${Math.min(100, Math.max(0, (1 - this.remainingMs / total) * 100))}%`;

    let background = '#050608';
    let label = '';
    let progress = '';
    let athlete = '';
    let technique = '';

    if (isDone) {
      background = '#FF453A';
      label = t('phaseEnd');
    } else if (phase.kind === 'infinite') {
      label = t('phaseInfinite');
    } else if (this.mode === 'simulation') {
      background = phase.color || '#0A84FF';
      athlete = phase.athleteName;
      label = phase.kind === 'simulationPrepare' ? t('phasePrepare') : phase.kind === 'simulationCue' ? t('phaseSituation') : t('phaseSimulation');
      technique = phase.kind === 'simulationPrepare' ? '' : phase.situation;
    } else if (['prepare', 'techniqueCue', 'drill'].includes(phase.kind) && phase.athleteName) {
      background = phase.color || '#0A84FF';
      athlete = phase.athleteName;
      technique = phase.technique || '';
      label = phase.kind === 'prepare' ? t('phasePrepare') : phase.kind === 'techniqueCue' ? t('phaseTechnique') : t('phaseDrill');
      progress = t('setProgress', { current: phase.setNumber, total: phase.totalSets, athlete });
    } else if (phase.kind === 'sparring') {
      background = '#0A84FF';
      label = t('phaseSparring');
      progress = t('roundProgress', { current: phase.roundNumber, total: phase.totalRounds });
    } else if (phase.kind === 'rest') {
      background = '#F5F7FA';
      label = t('phaseRest');
      progress = t('nextRound', { current: phase.nextRoundNumber, total: phase.totalRounds });
    } else {
      label = t('phasePrepare');
    }

    const foreground = getContrastColor(background);
    const screen = $('timerScreen');
    screen.style.setProperty('--timer-bg', background);
    screen.style.setProperty('--timer-fg', foreground);
    screen.style.setProperty('--timer-fg-small', foreground);
    screen.style.setProperty('--timer-button-text', accessibleTextColor(foreground));
    $('phaseLabel').textContent = label;
    $('phaseProgress').textContent = progress;
    $('timerAthlete').textContent = athlete;
    $('currentTechnique').textContent = !isDone && ['drill', 'simulationCue', 'simulation'].includes(phase.kind) ? technique : '';
    screen.dataset.mode = this.mode;
    screen.dataset.phase = isDone ? 'done' : phase.kind;
    for (const [id, delta, label] of [['previousPhase', -1, 'previousStage'], ['nextPhase', 1, 'nextStage'], ['immersivePreviousPhase', -1, 'previousStage'], ['immersiveNextPhase', 1, 'nextStage']]) {
      $(id).disabled = !this.canGo(delta);
      $(id).setAttribute('aria-label', t(label));
    }

    const cueVisible = !isDone && phase.kind === 'techniqueCue' && Boolean(technique);
    $('techniqueCue').hidden = !cueVisible;
    $('techniqueAthlete').textContent = cueVisible ? athlete : '';
    $('techniqueText').textContent = cueVisible ? technique : '';
    $('clock').hidden = cueVisible || (!isDone && phase.kind === 'simulationCue');
    $('playPause').textContent = t(isDone ? 'resetSession' : this.controlState);
    $('immersiveReset').hidden = !isDone;
    $('resetTimer').hidden = isDone;

    const immersiveToggle = $('immersivePlayPause');
    if (immersiveToggle) {
      immersiveToggle.hidden = isDone;
      const immersiveAction = this.running || this.controlState === 'start' ? 'pause' : 'continue';
      immersiveToggle.dataset.state = immersiveAction;
      immersiveToggle.setAttribute('aria-label', t(immersiveAction));
    }
  }
}

const runner = new TimerRunner();

function prepareTimer(plan, mode, planFactory = null) {
  closeSettings();
  $('updateNotice').hidden = true;
  $('announcement').textContent = '';
  $('timerScreen').hidden = false;
  document.body.style.overflow = 'hidden';
  runner.load(plan, mode, planFactory);
  $('previousPhase').hidden = mode === 'infinite' || mode === 'simulation';
  $('nextPhase').hidden = mode === 'infinite' || mode === 'simulation';
  $('immersivePreviousPhase').hidden = mode !== 'sparring';
  $('immersiveNextPhase').hidden = mode !== 'sparring';
}


async function enterImmersive() {
    document.body.classList.add('immersive');

    try {
        if ($('timerScreen').requestFullscreen && !document.fullscreenElement) {
            await $('timerScreen').requestFullscreen({
                navigationUI: 'hide'
            });
        }
    } catch {
        // Mantem o modo imersivo CSS.
    }

    showImmersiveControls();
}


async function exitImmersive() {
  hideImmersiveControls();
  document.body.classList.remove('immersive');
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
  } catch {}
}

function hideImmersiveControls() {
  clearTimeout(immersiveControlsTimer);
  immersiveControlsTimer = 0;
  document.body.classList.remove('immersive-controls-visible');
}

function showImmersiveControls() {
    if (!document.body.classList.contains('immersive')) return;
    clearTimeout(immersiveControlsTimer);
    immersiveControlsTimer = 0;

    document.body.classList.add('immersive-controls-visible');

    // Na tela FIM, manter os controles visiveis.
    if ($('timerScreen').dataset.phase === 'done') return;

    // Nas demais telas, ocultar apos 2 segundos.
    immersiveControlsTimer = setTimeout(
        hideImmersiveControls, 2000
    );
}

async function startPreparedTimer(plan, mode, planFactory = null) {
  if (updateApplying || !$('timerScreen').hidden) return;
  prepareTimer(plan, mode, planFactory);
  // Regra principal: o cronômetro NÃO começa antes da tentativa de fullscreen terminar.
  await enterImmersive();
  if ($('timerScreen').hidden) return;
  if (['drill', 'sparring'].includes(plan[0]?.kind)) audio.bell();
  runner.play({ initialBell: ['drill', 'sparring'].includes(plan[0]?.kind) });
}

function leaveTimer() {
  if (runner.running) runner.pause();
  exitImmersive();
  $('timerScreen').hidden = true;
  document.body.style.overflow = '';
  audio.stop();
  refreshUpdateNotice();
}

async function startDrill() {
  collectSetup();
  const workSeconds = state.drill.minutes * 60 + state.drill.seconds;
  if (workSeconds <= 0) return toast(t('drillTimeRequired'));

  const athletes = state.drill.athletes
    .slice(0, state.drill.athleteCount)
    .map((athlete, index) => ({
      ...athlete,
      name: athlete.name.trim() || `${t('athlete')} ${index + 1}`,
      techniques: [...athlete.techniques]
    }));

  audio.prime();
  const plan = buildDrillPlan({
    athletes,
    workSeconds,
    prepSeconds: state.drill.prep,
    sets: state.drill.sets,
    techniqueCueSeconds: 2
  });

  await startPreparedTimer(plan, 'drill');
}

async function startSparring() {
  collectSetup();
  const roundSeconds = state.sparring.minutes * 60 + state.sparring.seconds;
  if (roundSeconds <= 0) return toast(t('roundTimeRequired'));
  const restSeconds = state.sparring.restMinutes * 60 + state.sparring.restSeconds;
  audio.prime();
  await startPreparedTimer(buildSparringPlan({
    prepSeconds: state.sparring.prep,
    roundSeconds,
    restSeconds,
    rounds: state.sparring.rounds
  }), 'sparring');
}

async function startSimulation() {
  collectSetup();
  const workSeconds = state.simulation.minutes * 60 + state.simulation.seconds;
  if (workSeconds <= 0) return toast(t('simulationTimeRequired'));
  const athletes = state.simulation.athletes.map((athlete, index) => ({
    ...athlete, name:athlete.name.trim() || `${t('athlete')} ${index + 1}`
  }));
  audio.prime();
  const options = { athletes, workSeconds, prepSeconds:state.simulation.prep,
    custom:[...state.simulation.custom], selection:aiSession.enabled ? aiSession.selection : state.simulation.selection,
    temporaryChoices:aiSession.enabled ? aiSimulationChoices(aiSession.items, state.settings.language) : null,
    athleteIndex:state.simulation.athleteIndex, language:state.settings.language };
  const factory = () => buildSimulationPlan(options);
  await startPreparedTimer(factory(), 'simulation', factory);
}

async function startInfinite() {
  audio.prime();
  await startPreparedTimer([{ kind:'infinite', duration:0 }], 'infinite');
}

function bind() {
  document.querySelectorAll('[data-mode]').forEach(button => {
    button.onclick = () => setMode(button.dataset.mode);
  });

  document.querySelectorAll('[data-lang]').forEach(button => {
    button.onclick = () => {
      state.settings.language = button.dataset.lang;
      saveState();
      applyLanguage();
    };
  });

  $('settingsToggle').onclick = event => {
    event.stopPropagation();
    if (!$('settingsMenu').hidden) closeSettings();
    else { $('settingsMenu').hidden = false; $('settingsToggle').setAttribute('aria-expanded', 'true'); }
  };
  document.addEventListener('click', closeSettings);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('settingsMenu').hidden) { closeSettings(); $('settingsToggle').focus(); }
  });
  $('settingsMenu').onclick = event => event.stopPropagation();

  ['audioEnabled', 'countdownBeeps', 'wakeLockEnabled'].forEach(id => {
    $(id).onchange = () => {
      state.settings[id] = $(id).checked;
      if (id === 'wakeLockEnabled') state.settings[id] ? requestWakeLock() : releaseWakeLock();
      if (id === 'audioEnabled' && !state.settings[id]) audio.stop();
      saveState();
    };
  });

  $('bellType').onchange = () => {
    state.settings.bellType = $('bellType').value;
    saveState();
  };
  $('previewBell').onclick = () => audio.bell();

  $('restoreDefaults').onclick = () => {
    if (!window.confirm(t('restoreConfirm'))) return;
    deactivateAI();
    state = defaultState();
    techniqueDrafts.clear();
    $('athletesContainer').replaceChildren();
    $('simulationAthletes').replaceChildren();
    syncUI();
    setMode(state.mode);
    applyLanguage();
  };

  $('athleteCount').onchange = () => {
    collectSetup();
    state.drill.athletes = assignUniqueColors(state.drill.athletes, state.drill.athleteCount, PALETTE);
    saveState();
    renderAthletes();
  };

  [
    'drillSets', 'drillPrep', 'drillMinutes', 'drillSeconds',
    'sparringRounds', 'sparringPrep', 'sparringMinutes', 'sparringSeconds',
    'restMinutes', 'restSeconds',
    'simulationPrep', 'simulationMinutes', 'simulationSeconds'
  ].forEach(id => { $(id).onchange = collectSetup; });

  // Clicking a card action should not dismiss the keyboard of a different input.
  for (const id of ['athletesContainer', 'simulationAthletes']) {
    $(id).addEventListener('pointerdown', event => {
      if (event.target.closest('button') && document.activeElement?.matches('[data-tech], [data-name], [data-simulation-name]')) event.preventDefault();
    });
  }

  $('athletesContainer').addEventListener('input', event => {
    if (event.target.matches('[data-name]')) {
      state.drill.athletes[Number(event.target.dataset.name)].name = event.target.value;
      saveState();
    }
  });

  $('athletesContainer').addEventListener('keydown', event => {
    if (event.key === 'Enter' && event.target.matches('[data-tech]')) {
      event.preventDefault();
      document.querySelector(`[data-add="${event.target.dataset.tech}"]`)?.click();
    }
  });

  $('athletesContainer').addEventListener('click', event => {
    const colorButton = event.target.closest('[data-color]');
    if (colorButton && !colorButton.disabled) {
      state.drill.athletes[Number(colorButton.dataset.athlete)].color = colorButton.dataset.color;
      saveState();
      renderAthletes();
      return;
    }

    const addButton = event.target.closest('[data-add]');
    if (addButton) {
      const athleteIndex = Number(addButton.dataset.add);
      const input = document.querySelector(`[data-tech="${athleteIndex}"]`);
      const value = input.value.trim();
      if (!value) return;
      if (state.drill.athletes[athleteIndex].techniques.some(item => item.toLowerCase() === value.toLowerCase())) {
        toast(t('duplicateTechnique'));
        return;
      }
      if (state.drill.athletes[athleteIndex].techniques.length >= 20) return toast(t('techniqueLimit'));
      state.drill.athletes[athleteIndex].techniques.push(value);
      input.value = '';
      saveState();
      renderAthletes();
      return;
    }

    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      const athleteIndex = Number(removeButton.dataset.athlete);
      const techniqueIndex = Number(removeButton.dataset.remove);
      state.drill.athletes[athleteIndex].techniques.splice(techniqueIndex, 1);
      saveState();
      renderAthletes();
    }
  });

  $('simulationAthletes').addEventListener('input', event => {
    if (event.target.matches('[data-simulation-name]')) {
      state.simulation.athletes[Number(event.target.dataset.simulationName)].name = event.target.value;
      saveState();
    }
  });
  $('simulationAthletes').addEventListener('change', event => {
    if (event.target.matches('[data-simulation-target]')) {
      state.simulation.athleteIndex = event.target.checked ? Number(event.target.dataset.simulationTarget) : null;
      $('simulationAthletes').querySelectorAll('[data-simulation-target]').forEach(input => {
        input.checked = Number(input.dataset.simulationTarget) === state.simulation.athleteIndex;
      });
      saveState();
    }
  });
  $('simulationAthletes').addEventListener('click', event => {
    const button = event.target.closest('[data-simulation-color]');
    if (button && !button.disabled) {
      state.simulation.athletes[Number(button.dataset.simulationAthlete)].color = button.dataset.simulationColor;
      saveState();
      renderSimulationAthletes();
    }
  });
  $('simulationSelection').onchange = () => {
    if (aiSession.enabled) aiSession.selection = $('simulationSelection').value;
    else { state.simulation.selection = $('simulationSelection').value; saveState(); }
  };
  $('toggleAI').onclick = () => {
    if (aiSession.busy) cancelAIGeneration();
    else if (aiSession.enabled) deactivateAI();
    else generateAIBatch();
  };
  $('newAIBatch').onclick = () => generateAIBatch();
  $('addSituation').onclick = addSimulationSituation;
  $('simulationCustomInput').onkeydown = event => {
    if (event.key === 'Enter') { event.preventDefault(); addSimulationSituation(); }
  };
  $('simulationCustomList').addEventListener('click', event => {
    const button = event.target.closest('[data-remove-situation]');
    if (!button) return;
    const index = Number(button.dataset.removeSituation);
    const selected = state.simulation.selection;
    state.simulation.custom.splice(index, 1);
    if (selected === `custom:${index}`) state.simulation.selection = 'random';
    else if (selected.startsWith('custom:') && Number(selected.slice(7)) > index) {
      state.simulation.selection = `custom:${Number(selected.slice(7)) - 1}`;
    }
    saveState();
    renderSimulationSituations();
  });

  $('startSimulation').onclick = () => { startSimulation(); };
  $('startDrill').onclick = () => { startDrill(); };
  $('startSparring').onclick = () => { startSparring(); };
  $('startInfinite').onclick = () => { startInfinite(); };
  $('playPause').onclick = () => { if (!runner.running && runner.controlState !== 'done') audio.prime(); runner.toggle(); };
  $('previousPhase').onclick = () => runner.go(-1);
  $('nextPhase').onclick = () => runner.go(1);
  $('resetTimer').onclick = () => runner.reset();
  $('immersiveReset').onclick = event => { event.stopPropagation(); runner.reset(); showImmersiveControls(); };
  $('backButton').onclick = leaveTimer;
  $('fullscreenButton').onclick = () => document.body.classList.contains('immersive') ? exitImmersive() : enterImmersive();
  $('timerScreen').onclick = event => {
    if (!document.body.classList.contains('immersive')) return;
    if (event.target.closest('.immersive-action')) return;
    showImmersiveControls();
  };
  $('immersiveHome').onclick = event => {
    event.stopPropagation();
    leaveTimer();
  };
  $('immersivePlayPause').onclick = event => {
    event.stopPropagation();
    if (runner.controlState === 'done') return;
    if (!runner.running) audio.prime();
    runner.toggle();
    showImmersiveControls();
  };

  for (const [id, delta] of [['immersivePreviousPhase', -1], ['immersiveNextPhase', 1]]) {
    $(id).onclick = event => {
      event.stopPropagation();
      if (runner.mode !== 'sparring') return;
      runner.go(delta);
      showImmersiveControls();
    };
  }

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      hideImmersiveControls();
      document.body.classList.remove('immersive');
    }
  });
  document.addEventListener('visibilitychange', () => {
    runner.reconcile();
    if (document.visibilityState === 'visible') {
      requestWakeLock();
      checkForUpdate();
    } else releaseWakeLock();
  });
  window.addEventListener('pageshow', () => runner.reconcile());
  $('updateButton').onclick = applyWaitingUpdate;
}

function closeSettings() {
  $('settingsMenu').hidden = true;
  $('settingsToggle').setAttribute('aria-expanded', 'false');
}

function init() {
  syncUI();
  setMode(state.mode);
  applyLanguage();
  bind();
  saveState();
  audio.detectLocal().catch(() => {});
  initUpdates();
}

let registration = null;
let updateApplying = false;
let updateTimeout = 0;
let reloadPending = false;
let lastUpdateCheck = 0;

function refreshUpdateNotice() {
  if (reloadPending && $('timerScreen').hidden) { location.reload(); return; }
  $('updateNotice').hidden = !registration?.waiting || !navigator.serviceWorker?.controller || !$('timerScreen').hidden;
  $('updateButton').disabled = updateApplying;
}

function checkForUpdate() {
  if (!registration || Date.now() - lastUpdateCheck < 60000) return;
  lastUpdateCheck = Date.now();
  registration.update().catch(() => {});
}

function cancelUpdate(message) {
  clearTimeout(updateTimeout);
  updateApplying = false;
  refreshUpdateNotice();
  toast(t(message), 4000);
}

function applyWaitingUpdate() {
  if (!registration?.waiting || !$('timerScreen').hidden || updateApplying) return;
  updateApplying = true;
  refreshUpdateNotice();
  registration.waiting.postMessage({ type:'APPLY_UPDATE' });
  updateTimeout = setTimeout(() => cancelUpdate('updateFailed'), 10000);
}

async function initUpdates() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  let controlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) { controlled = true; return; }
    clearTimeout(updateTimeout);
    reloadPending = true;
    // A different tab may have activated a worker; never reload a visible timer.
    refreshUpdateNotice();
  });
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'UPDATE_CLOSE_TABS' && updateApplying) cancelUpdate('updateCloseTabs');
    if (event.data?.type === 'UPDATE_FAILED' && updateApplying) cancelUpdate('updateFailed');
  });
  try {
    registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache:'none' });
    refreshUpdateNotice();
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', refreshUpdateNotice);
    });
    checkForUpdate();
    setInterval(() => { if (document.visibilityState === 'visible') checkForUpdate(); }, 60000);
  } catch {}
}

if (typeof document !== 'undefined') init();
