export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0));
}

export function formatTime(seconds, countUp = false) {
  const value = Number(seconds);
  const total = Math.max(0, (countUp ? Math.floor : Math.ceil)(Number.isFinite(value) ? value : 0));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Normalize inputs without silently truncating a valid carry of seconds.
export function normalizeTime(minutes, seconds, maxMinutes) {
  const whole = value => Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 0;
  const total = clamp(whole(minutes) * 60 + whole(seconds), 0, maxMinutes * 60);
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

export function accessibleTextColor(hex) {
  const rgb = value => value.match(/[a-f0-9]{2}/gi).map(part => {
    const n = parseInt(part, 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  const luminance = value => rgb(value).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
  const background = luminance(hex);
  return (1.05 / (background + 0.05)) >= ((background + 0.05) / (luminance('#050608') + 0.05)) ? '#FFFFFF' : '#050608';
}

export function normalizeTechniques(athlete) {
  if (!Array.isArray(athlete?.techniques)) return [];
  return athlete.techniques
    .map(value => String(value ?? '').trim())
    .filter(Boolean);
}

export function techniqueFor(athlete, setIndex) {
  const techniques = normalizeTechniques(athlete);
  return techniques.length ? techniques[setIndex % techniques.length] : '';
}

export function assignUniqueColors(athletes, activeCount = 4, palette = []) {
  const source = Array.isArray(athletes) ? athletes : [];
  const colors = Array.isArray(palette) && palette.length
    ? palette
    : ['#0A84FF', '#F5F7FA', '#050608', '#FF453A', '#30D158', '#BF5AF2'];
  const count = Math.max(0, Math.min(Number(activeCount) || 0, source.length));
  const used = new Set();

  return source.map((athlete, index) => {
    if (index >= count) return { ...athlete };
    let color = athlete?.color;
    if (!colors.includes(color) || used.has(color)) {
      color = colors.find(candidate => !used.has(candidate)) || colors[index % colors.length];
    }
    used.add(color);
    return { ...athlete, color };
  });
}

export function buildDrillPlan({ athletes, workSeconds, prepSeconds, sets, techniqueCueSeconds = 0 }) {
  const activeAthletes = (Array.isArray(athletes) ? athletes : []).slice(0, 4).filter(Boolean);
  if (!activeAthletes.length) throw new Error('At least one athlete is required.');

  const work = clamp(workSeconds, 1, 60 * 60);
  const prep = clamp(prepSeconds, 0, 60 * 10);
  const totalSets = clamp(sets, 1, 20);
  const cue = clamp(techniqueCueSeconds, 0, 10);
  const phases = [];

  // A fila é criada por série, mantendo a ordem dos atletas. Cada atleta
  // possui sua própria fila de técnicas e avança nela de acordo com a série.
  for (let setIndex = 0; setIndex < totalSets; setIndex += 1) {
    for (let athleteIndex = 0; athleteIndex < activeAthletes.length; athleteIndex += 1) {
      const athlete = activeAthletes[athleteIndex];
      const technique = techniqueFor(athlete, setIndex);
      const shared = {
        athleteIndex,
        athleteName: athlete.name || `Athlete ${athleteIndex + 1}`,
        color: athlete.color || '#0A84FF',
        technique,
        setIndex,
        setNumber: setIndex + 1,
        totalSets
      };

      if (prep > 0) phases.push({ ...shared, kind: 'prepare', duration: prep });
      if (cue > 0 && technique) phases.push({ ...shared, kind: 'techniqueCue', duration: cue });
      phases.push({ ...shared, kind: 'drill', duration: work });
    }
  }

  return phases;
}

export function buildSparringPlan({ prepSeconds, roundSeconds, restSeconds, rounds }) {
  const prep = clamp(prepSeconds, 0, 60 * 10);
  const round = clamp(roundSeconds, 1, 60 * 60);
  const rest = clamp(restSeconds, 0, 60 * 30);
  const totalRounds = clamp(rounds, 1, 30);
  const phases = [];

  if (prep > 0) phases.push({ kind: 'prepare', duration: prep, roundNumber: 1, totalRounds });
  for (let index = 0; index < totalRounds; index += 1) {
    phases.push({ kind: 'sparring', duration: round, roundNumber: index + 1, totalRounds });
    if (index < totalRounds - 1 && rest > 0) {
      phases.push({
        kind: 'rest',
        duration: rest,
        roundNumber: index + 1,
        nextRoundNumber: index + 2,
        totalRounds
      });
    }
  }
  return phases;
}

export function getContrastColor(hex) {
  // Product rule: white on every colored timer; dark only on the white swatch.
  const color = String(hex || '').trim().toLowerCase();
  return ['#fff', '#ffffff', '#f5f7fa', 'white'].includes(color) ? '#050608' : '#FFFFFF';
}


// Situações fixas, com identificadores estáveis por idioma.
const SITUATIONS = [
  ['Ganhando por 2 pontos – Segurar.', 'Leading by 2 points – Hold the lead.'],
  ['Perdendo por 4 pontos – Virar.', 'Trailing by 4 points – Turn it around.'],
  ['Perdendo por 4 pontos – Finalizar.', 'Trailing by 4 points – Submit.'],
  ['Empatado em 0x0 – Pontuar.', 'Tied 0–0 – Score.'],
  ['Ganhando por 1 vantagem – Segurar.', 'Leading by 1 advantage – Hold the lead.'],
  ['Perdendo por 1 vantagem – Virar.', 'Trailing by 1 advantage – Turn it around.'],
  ['Ganhando por 7 pontos – Administrar.', 'Leading by 7 points – Manage the lead.'],
  ['Perdendo por 2 pontos – Virar.', 'Trailing by 2 points – Turn it around.'],
  ['Perdendo por 10 pontos – Finalizar.', 'Trailing by 10 points – Submit.'],
  ['Empatado, com 1 punição a mais – Pontuar.', 'Tied, with 1 more penalty – Score.'],
  ['Ganhando por 3 pontos, fazendo guarda – Segurar.', 'Leading by 3 points, playing guard – Hold the lead.'],
  ['Perdendo por 2 pontos, por cima – Passar a guarda.', 'Trailing by 2 points, on top – Pass the guard.'],
  ['Perdendo por 3 pontos, fazendo guarda – Virar.', 'Trailing by 3 points, playing guard – Turn it around.'],
  ['Ganhando por 4 pontos, montado pelo adversário – Escapar.', 'Leading by 4 points, mounted by the opponent – Escape.'],
  ['Perdendo por 6 pontos – Virar.', 'Trailing by 6 points – Turn it around.'],
  ['Empatado em pontos, vantagens e punições – Pontuar.', 'Tied on points, advantages and penalties – Score.'],
  ['Ganhando por 2 pontos, com 3 punições – Segurar sem ser punido.', 'Leading by 2 points, with 3 penalties – Hold the lead without another penalty.'],
  ['Perdendo por 1 ponto – Virar.', 'Trailing by 1 point – Turn it around.'],
  ['Ganhando por 4 pontos – Finalizar.', 'Leading by 4 points – Submit.'],
  ['Perdendo por 8 pontos – Finalizar.', 'Trailing by 8 points – Submit.']
];

export function simulationChoices(custom = [], language = 'pt-BR') {
  const langIndex = language === 'en' ? 1 : 0;
  return [
    ...SITUATIONS.map((texts, index) => ({ id: `standard:${index}`, text: texts[langIndex] })),
    ...(Array.isArray(custom) ? custom : []).map((text, index) => ({ id: `custom:${index}`, text }))
      .filter(choice => typeof choice.text === 'string' && choice.text.trim())
  ];
}

export function buildSimulationPlan({ athletes, workSeconds, prepSeconds, custom = [], selection = 'random', athleteIndex = null, language = 'pt-BR', random = Math.random, temporaryChoices = null }) {
  if (!Array.isArray(athletes) || athletes.length !== 2 || athletes.some(athlete => !athlete)) {
    throw new Error('Exactly two athletes are required.');
  }
  const provided = Array.isArray(temporaryChoices) ? temporaryChoices.filter(item =>
    typeof item?.id === 'string' && typeof item?.text === 'string' && item.text.trim()) : [];
  const choices = provided.length ? provided : simulationChoices(custom, language);
  const situation = choices.find(choice => choice.id === selection) || choices[Math.floor(random() * choices.length)];
  const target = athleteIndex === 0 || athleteIndex === 1 ? athleteIndex : Math.floor(random() * 2);
  const athlete = athletes[target];
  const shared = {
    athleteIndex: target,
    athleteName: athlete.name || `${language === 'en' ? 'Athlete' : 'Atleta'} ${target + 1}`,
    color: athlete.color || '#0A84FF',
    situation: situation.text
  };
  const prep = clamp(prepSeconds, 0, 60 * 10);
  const work = clamp(workSeconds, 1, 60 * 60);
  return [
    ...(prep > 0 ? [{ ...shared, kind: 'simulationPrepare', duration: prep }] : []),
    { ...shared, kind: 'simulationCue', duration: 5 },
    { ...shared, kind: 'simulation', duration: work }
  ];
}

// AI produces structured score/objective combinations, never arbitrary instructions.
// Shared server/client validation keeps the short, bilingual timer format deterministic.
export const AI_BATCH_SIZE = 12;
export const AI_SCENARIO_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    scenarios: { type: 'array', minItems: 12, maxItems: 24, items: {
      type: 'object', additionalProperties: false,
      properties: {
        status: { type: 'string', enum: ['leading', 'trailing', 'tied'] },
        unit: { type: 'string', enum: ['points', 'advantages'] },
        margin: { type: 'integer', minimum: 0, maximum: 10 },
        objective: { type: 'string', enum: ['protect', 'extend', 'recover', 'score', 'submit'] }
      }, required: ['status', 'unit', 'margin', 'objective']
    } }
  }, required: ['scenarios']
};

export function aiScenarioKey(item) {
  return `${item.status}:${item.unit}:${item.margin}:${item.objective}`;
}

export function validAIScenario(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item) ||
      Object.keys(item).sort().join(',') !== 'margin,objective,status,unit') return false;
  const { status, unit, margin, objective } = item;
  if (!['leading', 'trailing', 'tied'].includes(status) || !['points', 'advantages'].includes(unit) ||
      !Number.isInteger(margin) || !['protect','extend','recover','score','submit'].includes(objective)) return false;
  if (status === 'tied') return unit === 'points' && margin === 0 && ['score', 'submit'].includes(objective);
  if (margin < 1 || margin > (unit === 'points' ? 10 : 2)) return false;
  return status === 'leading' ? objective !== 'recover' : ['recover', 'score', 'submit'].includes(objective);
}

// Exclude the context-free originals semantically, not only by text spelling.
const ORIGINAL_AI_KEYS = new Set([
  'leading:points:2:protect', 'trailing:points:4:recover', 'trailing:points:4:submit',
  'tied:points:0:score', 'leading:advantages:1:protect', 'trailing:advantages:1:recover',
  'leading:points:7:protect', 'trailing:points:2:recover', 'trailing:points:10:submit',
  'trailing:points:6:recover', 'trailing:points:1:recover',
  'leading:points:4:submit', 'trailing:points:8:submit'
]);

export function validateAIBatch(items, exclude = [], limit = AI_BATCH_SIZE) {
  if (!Array.isArray(items)) return [];
  const seen = new Set(ORIGINAL_AI_KEYS);
  if (Array.isArray(exclude)) exclude.filter(validAIScenario).forEach(item => seen.add(aiScenarioKey(item)));
  const result = [];
  for (const item of items.slice(0, 24)) {
    if (!validAIScenario(item)) continue;
    const key = aiScenarioKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({status:item.status, unit:item.unit, margin:item.margin, objective:item.objective});
    if (result.length >= Math.min(AI_BATCH_SIZE, Math.max(1, limit))) break;
  }
  return result;
}

export function aiSimulationChoices(items, language = 'pt-BR') {
  const en = language === 'en';
  const goals = en
    ? {protect:'Hold the lead.', extend:'Extend the lead.', recover:'Turn it around.', score:'Score.', submit:'Submit.'}
    : {protect:'Segurar.', extend:'Ampliar a vantagem.', recover:'Virar.', score:'Pontuar.', submit:'Finalizar.'};
  return validateAIBatch(items).map((item, index) => {
    let score = en ? 'Tied on points, advantages and penalties' : 'Empatado em pontos, vantagens e puni\u00e7\u00f5es';
    if (item.status !== 'tied') {
      const status = en ? (item.status === 'leading' ? 'Leading by' : 'Trailing by') : (item.status === 'leading' ? 'Ganhando por' : 'Perdendo por');
      const unit = en ? (item.unit === 'points' ? 'point' : 'advantage') : (item.unit === 'points' ? 'ponto' : 'vantagem');
      const plural = item.margin === 1 ? unit : (!en && unit === 'vantagem' ? 'vantagens' : unit + 's');
      score = `${status} ${item.margin} ${plural}`;
    }
    return {id:`ai:${index}`, text:`${score} \u2013 ${goals[item.objective]}`};
  });
}
