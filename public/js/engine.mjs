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
  const normalized = String(hex || '').replace('#', '');
  const value = normalized.length === 3
    ? normalized.split('').map(char => char + char).join('')
    : normalized.padEnd(6, '0').slice(0, 6);
  const r = parseInt(value.slice(0, 2), 16) || 0;
  const g = parseInt(value.slice(2, 4), 16) || 0;
  const b = parseInt(value.slice(4, 6), 16) || 0;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.62 ? '#050608' : '#FFFFFF';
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

export function buildSimulationPlan({ athletes, workSeconds, prepSeconds, custom = [], selection = 'random', athleteIndex = null, language = 'pt-BR', random = Math.random }) {
  if (!Array.isArray(athletes) || athletes.length !== 2 || athletes.some(athlete => !athlete)) {
    throw new Error('Exactly two athletes are required.');
  }
  const choices = simulationChoices(custom, language);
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
