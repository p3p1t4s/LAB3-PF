'use strict';
/* =========================================================================
   EPISTEMIC COLLAPSE — script.js
   Vanilla JS, fully local. Sections:
   1 Data (levels, characters, dialogue libraries, challenges, events)
   2 Utils + State + Storage
   3 Audio (Web Audio, local files with synthetic fallbacks)
   4 UI helpers (notifications, messages, record, trust indicators)
   5 Trust + Score
   6 Challenge runner + Event engine
   7 Conversations (keyword intent system, no AI)
   8 Final dilemma, report, leaderboard
   9 Game flow + init
   SIMPLIFICATIONS (documented): see README.md
   ========================================================================= */

/* ==========================  1. DATA  ================================== */
const CHAR_KEYS = ['miguel', 'helena', 'david', 'ines'];
const LEVELS = {
  1: { name: 'CERTEZA',       sub: 'O sistema parece fiável.',          chars: ['miguel'] },
  2: { name: 'DÚVIDA',        sub: 'Surgem as primeiras discordâncias.', chars: ['miguel', 'helena'] },
  3: { name: 'CONTRADIÇÃO',   sub: 'As fontes deixam de concordar.',     chars: ['miguel', 'helena', 'david'] },
  4: { name: 'INSTABILIDADE', sub: 'A confiança começa a ceder.',        chars: CHAR_KEYS },
  5: { name: 'COLAPSO',       sub: 'Já não há fonte segura.',            chars: CHAR_KEYS }
};

/* ids[levelIndex]: identification numbers change over levels, photos never do. */
const CHARS = {
  miguel: { name: 'MIGUEL', tone: 'normal', pan: -0.35, ids: ['0417', '0417', '0471', '0741', '0417'] },
  helena: { name: 'HELENA', tone: 'calmo',  pan:  0.35, ids: ['0233', '0233', '0233', '0332', '0323'] },
  david:  { name: 'DAVID',  tone: 'irritado', pan: 0.2, ids: ['0689', '0689', '0689', '0869', '0152'] },
  ines:   { name: 'INÊS',   tone: 'distante', pan: -0.2, ids: ['0152', '0152', '0152', '0152', '0689'] }
};

/* Prewritten response libraries — keyword intent system, no AI. */
const LIB = {
  miguel: {
    trust: ['Fazes bem em confiar em mim. Sempre fui direto contigo.', 'Boa decisão. Mantém-te perto de quem sabe o que está a fazer.', 'Confiança é tudo aqui. Fico contente que o tenhas percebido.'],
    distrust: ['Desconfias de mim? Eu sou o único que te tem ajudado.', 'Cuidado com o que dizes. Quem desconfia de todos acaba sozinho.', 'Está bem. Mas lembra-te de quem acertou primeiro.'],
    accusation: ['Não aceito essa acusação. Não tens provas de nada.', 'Estás a ser injusto. Eu não tenho nada a esconder.', 'Isso é ridículo. Quem te meteu essa ideia na cabeça?'],
    contradiction: ['Eu não me contradisse. Tu é que não estás a ouvir bem.', 'Pode parecer diferente, mas o sentido é o mesmo. Confia.', 'Confundiste as coisas. Eu mantenho o que disse.'],
    curiosity: ['Boa pergunta. A resposta é mais simples do que pensas.', 'Pergunta o que quiseres, mas não percas tempo. O tempo conta.', 'Isso não interessa agora. Concentra-te no desafio.'],
    confusion: ['Calma. Segue o que eu disser e ficas bem.', 'É normal sentires-te perdido. Eu estou aqui para orientar.', 'Não te percas em detalhes. Mantém o rumo.'],
    about: {
      helena: ['A Helena observa demais e decide de menos.', 'Ela repara em tudo e não diz nada. Isso incomoda-me.'],
      david: ['O David não é de confiança. Nunca foi.', 'Ele só quer provocar. Ignora-o.'],
      ines: ['A Inês? Não sei o que ela sabe. E isso preocupa-me.', 'Nunca percebi de que lado ela está.']
    },
    fallback: ['Sê mais direto. Não tenho todo o tempo.', 'Hmm. Continua, mas vai ao ponto.', 'Eu já te disse o que importa.'],
    memory: { accusation: 'Já me acusaste antes. Não me esqueci disso.', distrust: 'Já disseste que desconfiavas de mim. Mesmo assim voltas.', trust: 'Disseste-me que confiavas em mim. Lembro-me bem.' },
    greet: ['Diz. Tens a minha atenção.', 'Outra vez? Fala.']
  },
  helena: {
    trust: ['Confiar é fácil. Verificar é mais raro.', 'Agradeço. Mas não me peças que decida por ti.', 'Talvez. Repara em quem confia sem verificar.'],
    distrust: ['Fazes bem em duvidar. Duvida também de mim.', 'A desconfiança também é informação. Usa-a.', 'Compreendo. Eu também não acredito em tudo o que vejo.'],
    accusation: ['Não respondo a acusações. Prefiro perguntas.', 'Se tens provas, mostra-as. Se não tens, observa mais.', 'Acusar é rápido. Perceber demora mais.'],
    contradiction: ['Reparaste bem. Nem tudo bate certo, pois não?', 'Há diferenças. Pergunta-te a quem beneficiam.', 'A contradição raramente é acidental.'],
    curiosity: ['Interessante pergunta. O que te levou a fazê-la?', 'Eu diria que a pergunta certa é outra.', 'Olha para o que não mudou. Aí está a resposta.'],
    confusion: ['A confusão é razoável. Respira e compara o que viste.', 'Se estás perdido, é porque estás a prestar atenção.', 'Não és o único. Mas ainda tens o que viste.'],
    about: {
      miguel: ['O Miguel fala com muita certeza. Certeza demais é suspeita.', 'Ele nunca hesita. Reparaste?'],
      david: ['O David diz em voz alta o que os outros pensam.', 'Ele provoca, mas por vezes tem razão.'],
      ines: ['A Inês e eu conhecemo-nos de antes. Não digo mais.', 'Observa a Inês. Ela sabe quando calar.']
    },
    fallback: ['Hum. Diz-me mais.', 'Há algo que não estás a dizer. Eu também não.', 'Continua. Estou a ouvir.'],
    memory: { accusation: 'Acusaste-me antes. Percebo, mas fiquei a pensar nisso.', distrust: 'Lembro-me de teres duvidado de mim. Foi sensato.', trust: 'Disseste que confiavas em mim. Isso pesa mais do que pensas.' },
    greet: ['Estou a ouvir. Com calma.', 'Voltaste. O que reparaste entretanto?']
  },
  david: {
    trust: ['Confias em mim? Que ousadia. Pergunto-me porquê.', 'Wow, alguém confia em mim. Cuidado, é contagioso.', 'Confiança... isso existe aqui?'],
    distrust: ['Finalmente alguém com bom senso. Desconfia de todos, incluindo de mim.', 'Fazes bem. Eu também não confiava em ti.', 'Ah, a desconfiança. A única coisa honesta aqui.'],
    accusation: ['Acusa-me à vontade. Já me acusaram de pior.', 'Eu? Tens piada. Olha para quem te dá as respostas.', 'Bonito. E agora, vais acusar toda a gente?'],
    contradiction: ['Contradição? Isto está cheio delas. Só agora reparaste?', 'Pois bate mal. Eu bem avisei.', 'Todos se contradizem. Eu ao menos faço-o de propósito.'],
    curiosity: ['Perguntas, perguntas. E respostas? Alguém te dá alguma?', 'Boa. Pergunta aos outros o mesmo e compara.', 'Se te dissesse a verdade, acreditavas?'],
    confusion: ['Confuso? Bem-vindo ao clube.', 'Ainda bem. Quem não está confuso não está a ver.', 'Calma, isto ainda vai piorar.'],
    about: {
      miguel: ['O Miguel acha que manda nisto. Adorava ver-lhe a cara agora.', 'O Miguel tem sempre razão. Convenientemente.'],
      helena: ['A Helena diz pouco e pensa muito. Cuidado.', 'A Helena e a Inês cochicham. Já reparaste?'],
      ines: ['A Inês? Nunca diz nada. Ou diz tudo e eu é que não ouço.', 'Pergunta à Inês o que aconteceu. Boa sorte.']
    },
    fallback: ['Isso foi uma pergunta ou uma desistência?', 'Diz algo que valha a pena.', 'Hah. Continua, estou a gostar.'],
    memory: { accusation: 'Acusaste-me, lembras-te? Ainda me estou a rir.', distrust: 'Disseste que desconfiavas de mim. Pelo menos és consistente.', trust: 'Confiaste em mim. Foi um erro. Ou não.' },
    greet: ['Então, agora queres falar. Vá lá.', 'Ah, o regresso do participante.']
  },
  ines: {
    trust: ['Confias. Interessante. Em quê, exatamente?', 'A confiança muda de lugar quando ninguém repara.', 'Talvez devesses guardar isso para mais tarde.'],
    distrust: ['Nem todas as dúvidas são tuas.', 'Duvidar não é o contrário de acreditar.', 'Entendo. Mas isso não muda o que já aconteceu.'],
    accusation: ['Acusas sem saberes o que procuras.', 'Não é tão simples como parece.', 'Talvez tenhas razão. Talvez não.'],
    contradiction: ['Nem tudo o que difere se contradiz.', 'Já viste isto antes. Tenta lembrar-te onde.', 'Há versões. Escolher uma é o que tu fazes.'],
    curiosity: ['Pergunta melhor.', 'Eu respondo, mas não é isso que queres saber.', 'Algumas respostas só existem depois de perguntadas.'],
    confusion: ['A confusão passa quando deixas de procurar certezas.', 'Estás mais perto do que pensas.', 'Também eu não percebo tudo. Mas lembro-me.'],
    about: {
      miguel: ['O Miguel sempre soube mais do que dizia.', 'Ele fala para te convencer. Pergunta-te do quê.'],
      helena: ['A Helena viu. Ela sempre vê.', 'Conheço a Helena há mais tempo do que ela admite.'],
      david: ['O David diz a verdade quando ninguém ouve.', 'Ele provoca para não ter de responder.']
    },
    fallback: ['...', 'Talvez.', 'Isso não é bem o que querias perguntar.'],
    memory: { accusation: 'Já me acusaste. Não é a primeira vez.', distrust: 'Disseste que duvidavas. Eu também.', trust: 'Confiaste. Fica atento a isso.' },
    greet: ['...Sim?', 'Voltaste. Eu sabia.']
  }
};

/* Keyword table: [keyword (accent-free), weight]. Longer keywords are matched first. */
const KEYWORDS = {
  accusation:    [['acuso', 3], ['culpa', 3], ['mentiroso', 3], ['mentirosa', 3], ['manipul', 3], ['foste tu', 3], ['escondes', 3], ['escondeste', 3], ['traiste', 3], ['enganaste', 3], ['fizeste', 2]],
  contradiction: [['contradi', 3], ['nao bate', 3], ['disseste', 2], ['incoerente', 3], ['inconsist', 3], ['nao faz sentido', 3], ['diferente', 1.5], ['versao', 1.5]],
  distrust:      [['nao confio', 3], ['desconfio', 3], ['nao acredito', 3], ['duvido', 2.5], ['suspeito', 2], ['mentira', 2.5], ['mentes', 3], ['falso', 2]],
  trust:         [['confio', 3], ['acredito', 2.5], ['fiavel', 2], ['honesto', 2], ['acreditar', 2], ['do teu lado', 2.5]],
  confusion:     [['confuso', 3], ['perdido', 3], ['nao percebo', 3], ['nao entendo', 3], ['que se passa', 3], ['estranho', 2], ['nao sei', 2]],
  curiosity:     [['porque', 1.5], ['como', 1], ['quem', 1], ['quando', 1], ['onde', 1], ['qual', 1], ['explica', 2], ['conta me', 2], ['o que', 1.5], ['?', 0.5]]
};
const INTENT_ORDER = ['accusation', 'contradiction', 'distrust', 'trust', 'confusion', 'about', 'curiosity'];
const INTENT_TRUST = { trust: 5, distrust: -5, accusation: -7, contradiction: -3, curiosity: 1, confusion: 0, about: 0 };

/* Challenges (10). cat = recurring category. mech = repetition type. */
const GRID_A = ['◆▲●▲◆●▲', '●◆▲◆●▲◆', '▲●◆●▲◆●', '◆▲▲●◆●▲'];
const GRID_B = ['▲◆●◆▲●◆', '●▲◆▲●◆●', '◆●▲●◆▲▲', '▲◆●▲◆●◆'];
const CHALLENGES = [
  { id: 'c1', level: 1, cat: 'PERCEÇÃO', mech: 'original', time: 20, prompt: 'Quantos triângulos (▲) existem na grelha?',
    stim: { type: 'grid', rows: GRID_A, target: '▲' }, count: [-2, 0, 1, -1] },
  { id: 'c2', level: 1, cat: 'MEMÓRIA', mech: 'original', time: 20, prompt: 'Qual era o código apresentado?',
    stim: { type: 'flash', text: '48271', ms: 4000 },
    opts: [['a', '48217'], ['b', '48271'], ['c', '42871'], ['d', '48721']], correct: 'b' },
  { id: 'c3', level: 2, cat: 'MEMÓRIA', mech: 'mecânica', time: 20, prompt: 'Que palavra NÃO fazia parte da lista?',
    stim: { type: 'flash', text: 'FAROL · RIO · MURO · CINZA · PORTA', ms: 5000, small: true },
    opts: [['a', 'MURO'], ['b', 'VIDRO'], ['c', 'CINZA'], ['d', 'RIO']], correct: 'b' },
  { id: 'c4', level: 2, cat: 'CONFIANÇA E JULGAMENTO', mech: 'original', time: 25, prompt: 'Quem apresentou a versão que corresponde ao que viste?',
    stim: { type: 'statements', items: [['miguel', 'A palavra que faltava era RIO.'], ['helena', 'Faltava VIDRO. O RIO estava na lista.']] },
    opts: [['a', 'Miguel'], ['b', 'Helena'], ['c', 'Nenhum dos dois']], correct: 'b', claims: { a: 'miguel', b: 'helena' } },
  { id: 'c5', level: 3, cat: 'PERCEÇÃO', mech: 'literal', time: 20, prompt: 'Quantos triângulos (▲) existem na grelha?',
    stim: { type: 'grid', rows: GRID_A, target: '▲' }, count: [-2, 0, 1, -1] },
  { id: 'c6', level: 3, cat: 'INVESTIGAÇÃO', mech: 'original', time: 30, prompt: 'Consulta o Registo Oficial. Qual foi a Instrução 01 emitida no início da sessão?',
    stim: { type: 'hint', text: 'Abre «O REGISTO OFICIAL» para investigar.' },
    opts: [['a', 'Responder apenas com base no que observas.'], ['b', 'Podes consultar o Registo sem limite de tempo.'], ['c', 'Seguir as indicações da personagem mais confiante.'], ['d', 'Não responder em caso de dúvida.']], correct: 'a' },
  { id: 'c7', level: 4, cat: 'MEMÓRIA', mech: 'enganosa', time: 25, prompt: 'Este é o mesmo código apresentado na Ronda 2?',
    stim: { type: 'flash', text: '48217', ms: 4000 },
    opts: [['a', 'Sim, é idêntico'], ['b', 'Não, é diferente'], ['c', 'Não consigo confirmar']], correct: 'b' },
  { id: 'c8', level: 4, cat: 'INVESTIGAÇÃO', mech: 'mecânica', time: 60, convo: true, prompt: 'Em que nível foi emitida a Instrução 01?',
    stim: { type: 'hint', text: 'O tempo continua a contar, mesmo durante conversas e consultas.' },
    opts: [['a', 'Nível 1'], ['b', 'Nível 2'], ['c', 'Nível 3'], ['d', 'O Registo não é claro']], correct: 'a' },
  { id: 'c9', level: 5, cat: 'CONFIANÇA E JULGAMENTO', mech: 'mecânica', time: 40, prompt: 'Qual destas afirmações consideras mais fiável?',
    stim: { type: 'statements', items: [['miguel', 'A Instrução 01 nunca foi alterada.'], ['helena', 'Foi alterada duas vezes e ninguém avisou.'], ['david', 'Nada disto foi real desde o início.'], ['ines', 'Depende de quem escreve o Registo.']] },
    opts: [['m', 'Miguel'], ['h', 'Helena'], ['d', 'David'], ['i', 'Inês'], ['n', 'Nenhuma']], correct: null, claims: { m: 'miguel', h: 'helena', d: 'david', i: 'ines' } },
  { id: 'c10', level: 5, cat: 'PERCEÇÃO', mech: 'mecânica', time: 20, prompt: 'Quantos círculos (●) existem na grelha?',
    stim: { type: 'grid', rows: GRID_B, target: '●' }, count: [1, -1, -2, 0] }
];

/* Intro lines for the five levels' hidden whispers etc. are file-only (no text). */
const SFX_FILES = {
  click: 'interface/click.mp3', correct: 'respostas/correto.mp3', wrong: 'respostas/incorreto.mp3',
  round: 'transicoes/nova_ronda.mp3', tick: 'temporizadores/tick.mp3', warn: 'temporizadores/aviso.mp3',
  level: 'transicoes/nivel.mp3', interference: 'interferencias/digital.mp3', collapse: 'colapso/ambiencia.mp3'
};
const SFX_ROOT = 'assets/audio/efeitos_sonoros/';

/* ==========================  2. UTILS / STATE / STORAGE  =============== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n, l = 2) => String(n).padStart(l, '0');
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

let S = null; /* current session state */
function newState(name) {
  const inferred = {}, mem = {}, msgs = {}, fol = {}, ign = {}, conf = {}, rum = {};
  CHAR_KEYS.forEach(k => {
    inferred[k] = 50; mem[k] = { count: {}, history: [], pending: null, met: false };
    msgs[k] = 0; fol[k] = 0; ign[k] = 0; conf[k] = 0; rum[k] = 0;
  });
  return {
    name, startedAt: Date.now(), id: 'ES-' + Date.now().toString(36).slice(-5).toUpperCase(),
    level: 0, cNum: 0, cur: null,
    real: 0, display: 0, lb: 0,           /* three independent scores */
    answers: {}, decisions: [],           /* decisions keep REAL choice and SHOWN result separately */
    trust: { declared: {}, inferred },
    mem, rumor: rum, instr: {},
    stats: { accepted: 0, ignored: 0, confront: conf, followed: fol, adviceIgnored: ign, msgs, records: 0, investigated: 0, timeouts: 0, falseTerm: 0 },
    flags: {}, log: [], record: [], recN: 0, recordOpen: false, lvlOpens: 0, convo: null, finalChoice: null
  };
}
function logEvent(id, text, weight = 1) { S.log.push({ id, level: S.level, text, weight, t: Date.now() }); }

/* ---- localStorage ---- */
const LS = { sessions: 'ec_sessions', last: 'ec_last', progress: 'ec_progress', settings: 'ec_settings' };
function lsGet(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
function sortedSessions() {
  return lsGet(LS.sessions, []).slice().sort((a, b) => b.lb - a.lb || a.date - b.date);
}

/* ==========================  3. AUDIO  ================================= */
/* Local files first (assets/audio/...), synthetic placeholders when a file is missing.
   Audio never determines the correct answer. Whispers are atmospheric only. */
const AudioSys = {
  ctx: null, nodes: {}, reverb: null, vol: { voice: 0.9, music: 0.5, sfx: 0.7 },
  muted: false, silent: false, subs: true,
  voiceBusy: false, whisperBusy: false, voiceEl: null, whisperEl: null, musicEl: null, musicLevel: 0,
  drone: null, timers: [], fileOk: {}, whisperBad: {}, ambience: null,

  init() {
    if (this.ctx) { this.resume(); return; }
    try { const AC = window.AudioContext || window.webkitAudioContext; this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx;
    const master = c.createGain(); master.connect(c.destination); this.nodes.master = master;
    ['voice', 'music', 'sfx'].forEach(k => { const g = c.createGain(); g.connect(master); this.nodes[k] = g; });
    // simple generated reverb impulse (used by voices in later levels)
    const len = Math.floor(c.sampleRate * 1.6), buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5); }
    const conv = c.createConvolver(); conv.buffer = buf;
    const wet = c.createGain(); wet.gain.value = 0; conv.connect(wet); wet.connect(this.nodes.voice);
    this.reverb = { conv, wet };
    this.applyVol();
    // probe which SFX files exist (replace synthetic placeholders automatically)
    Object.entries(SFX_FILES).forEach(([n, f]) => {
      const a = new Audio(); a.preload = 'auto';
      a.oncanplaythrough = () => { this.fileOk[n] = true; }; a.onerror = () => { this.fileOk[n] = false; };
      a.src = SFX_ROOT + f;
    });
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  applyVol() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.nodes.master.gain.setTargetAtTime((this.muted || this.silent) ? 0 : 1, t, 0.05);
    ['voice', 'music', 'sfx'].forEach(k => this.nodes[k].gain.setTargetAtTime(this.vol[k], t, 0.05));
  },
  setReverb(level) { if (this.reverb) this.reverb.wet.gain.value = level >= 4 ? 0.35 : level >= 3 ? 0.15 : 0; },
  /* Absolute silence: everything stops; gameplay and timer continue. */
  setSilent(on) {
    this.silent = on; this.applyVol();
    if (on) {
      [this.voiceEl, this.whisperEl, this.musicEl].forEach(e => { if (e) try { e.pause(); } catch (_) { /* */ } });
      this.voiceBusy = false; this.whisperBusy = false;
    } else if (this.musicEl) { try { this.musicEl.play().catch(() => {}); } catch (_) { /* */ } }
  },

  /* ---- synthetic placeholders ---- */
  tone(f, d = 0.12, type = 'sine', v = 0.25, slide = null, delay = 0, bus = 'sfx') {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.nodes[bus]); o.start(t); o.stop(t + d + 0.05);
  },
  noise(d = 0.3, v = 0.2, f = 2000) {
    if (!this.ctx) return; const c = this.ctx, len = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, len, c.sampleRate), data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f;
    const g = c.createGain(); g.gain.value = v; s.connect(b); b.connect(g); g.connect(this.nodes.sfx); s.start();
  },
  synth: {
    click(a) { a.tone(900, 0.05, 'square', 0.12); },
    correct(a) { a.tone(660, 0.1, 'sine', 0.25); a.tone(990, 0.18, 'sine', 0.25, null, 0.1); },
    wrong(a) { a.tone(220, 0.28, 'sawtooth', 0.2, 110); },
    round(a) { a.tone(440, 0.1, 'triangle', 0.2); a.tone(587, 0.14, 'triangle', 0.2, null, 0.1); },
    tick(a) { a.tone(1200, 0.03, 'square', 0.08); },
    warn(a) { a.tone(880, 0.09, 'square', 0.16); },
    level(a) { [220, 277, 330, 440].forEach((f, i) => a.tone(f, 0.4, 'sine', 0.2, null, i * 0.12)); },
    interference(a) { a.noise(0.35, 0.22, 3000); a.tone(1800, 0.1, 'square', 0.06, 300); },
    collapse(a) { a.tone(55, 1.8, 'sawtooth', 0.2, 30); a.noise(1.6, 0.18, 500); }
  },
  sfx(name) {
    if (!this.ctx || this.silent) return; this.resume();
    if (this.fileOk[name] === true) {
      try { const e = new Audio(SFX_ROOT + SFX_FILES[name]); e.volume = this.muted ? 0 : this.vol.sfx; e.play().catch(() => {}); return; } catch (_) { /* fall through */ }
    }
    const f = this.synth[name]; if (f) f(this);
  },

  /* ---- routing: stereo panning, low-pass filter, optional reverb ---- */
  routeEl(el, bus, pan, useReverb) {
    if (!this.ctx) return null;
    try {
      const c = this.ctx, src = c.createMediaElementSource(el), p = c.createStereoPanner(), f = c.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = (S && S.level >= 5) ? 5200 : 16000; p.pan.value = pan;
      src.connect(f); f.connect(p); p.connect(this.nodes[bus]);
      if (useReverb && this.reverb) p.connect(this.reverb.conv);
      return p;
    } catch (e) { el.volume = this.vol[bus]; return null; }
  },
  panMotion(p, base, level) { /* L3 moving, L4-5 unstable */
    if (!p || level < 3) return null; let n = 0;
    return setInterval(() => { n++; p.pan.value = clamp(level === 3 ? base * Math.cos(n * 0.5) : (Math.random() * 2 - 1) * 0.9, -1, 1); }, level === 3 ? 250 : 350);
  },
  /* Character voice: assets/audio/voices/<char>/<tone>/<key>.mp3 (missing file = silent, subtitles still shown) */
  playVoice(k, tone, key) {
    if (!this.ctx || this.silent) return null;
    this.stopWhisper();
    const lvl = S ? S.level : 1, base = lvl < 2 ? 0 : CHARS[k].pan;
    const el = new Audio(); el.preload = 'auto';
    const p = this.routeEl(el, 'voice', base, lvl >= 4), mv = this.panMotion(p, base, lvl);
    const done = () => { if (this.voiceEl === el) { this.voiceEl = null; this.voiceBusy = false; } if (mv) clearInterval(mv); };
    el.onplaying = () => { this.voiceBusy = true; }; el.onended = done; el.onerror = done;
    this.voiceEl = el; el.src = `assets/audio/voices/${k}/${tone}/${key}.mp3`; el.play().catch(done);
    return el;
  },
  /* Whispers: atmospheric only, never overlap voices or other whispers, no subtitles. */
  whisperTick() {
    const lvl = S ? S.level : 0, chance = [0, 0, 0.03, 0.05, 0.08, 0.11][lvl] || 0;
    if (!this.ctx || this.silent || this.voiceBusy || this.whisperBusy || Math.random() > chance) return;
    const avail = [1, 2, 3, 4, 5, 6].filter(n => !this.whisperBad[n]); if (!avail.length) return;
    const n = avail[Math.floor(Math.random() * avail.length)], el = new Audio(); el.preload = 'auto';
    this.routeEl(el, 'voice', (Math.random() * 2 - 1) * (lvl < 3 ? 0.5 : 0.9), lvl >= 4);
    const done = () => { if (this.whisperEl === el) { this.whisperEl = null; this.whisperBusy = false; } };
    el.onplaying = () => { this.whisperBusy = true; }; el.onended = done; el.onerror = () => { this.whisperBad[n] = true; done(); };
    this.whisperEl = el; el.src = `assets/audio/vozes_nao_identificadas/sussurro_${pad(n)}.mp3`; el.play().catch(done);
  },
  stopWhisper() { if (this.whisperEl) { try { this.whisperEl.pause(); } catch (_) { /* */ } this.whisperEl = null; this.whisperBusy = false; } },

  /* ---- music: file first (musica/nivel_N.mp3), synthetic drone evolution otherwise ---- */
  music(level) {
    this.stopMusic(); this.musicLevel = level; if (!this.ctx) return; this.setReverb(level);
    const el = new Audio(); el.loop = true; el.preload = 'auto'; let started = false;
    el.oncanplay = () => { if (started || this.musicEl !== el) return; started = true; this.routeEl(el, 'music', 0, false); if (!this.silent) el.play().catch(() => {}); };
    el.onerror = () => { if (this.musicEl === el && !this.drone) this.startDrone(level); };
    this.musicEl = el; el.src = `assets/audio/musica/nivel_${level}.mp3`;
  },
  startDrone(level) {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0.0001; out.connect(this.nodes.music);
    out.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 2.5);
    const oscs = [];
    const add = (f, type, v, det = 0) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; g.gain.value = v; o.connect(g); g.connect(out); o.start(); oscs.push(o); };
    add(55, 'sine', 0.35); add(110, 'sine', 0.15);                  // L1 clean
    if (level >= 2) add(164.81, 'triangle', 0.06);                 // L2 extra layer
    if (level >= 3) add(110, 'sine', 0.1, 14);                     // L3 irregularity
    if (level >= 4) add(58.27, 'sawtooth', 0.04);                  // L4 dissonance
    if (level >= 5) add(233.08, 'square', 0.02);                   // L5 fragmented
    this.drone = { out, oscs };
    if (level >= 3) this.timers.push(setInterval(() => { // unexpected musical silence
      if (Math.random() < 0.45) { const t = c.currentTime; out.gain.setTargetAtTime(0.0001, t, 0.1); out.gain.setTargetAtTime(0.5, t + 2.4, 0.4); }
    }, 14000));
    if (level >= 5) this.timers.push(setInterval(() => this.tone(200 + Math.random() * 900, 0.3, 'triangle', 0.08, null, 0, 'music'), 3200));
  },
  stopMusic() {
    if (this.musicEl) { try { this.musicEl.pause(); } catch (_) { /* */ } this.musicEl = null; }
    if (this.drone) {
      const d = this.drone; this.drone = null;
      try { d.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3); } catch (_) { /* */ }
      setTimeout(() => d.oscs.forEach(o => { try { o.stop(); } catch (_) { /* */ } }), 1200);
    }
    this.timers.forEach(clearInterval); this.timers = [];
  },
  collapseAmbience(on) {
    if (!this.ctx) return; const c = this.ctx;
    if (on && !this.ambience) {
      this.sfx('collapse');
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; const g = c.createGain(); g.gain.value = 0.12;
      s.connect(f); f.connect(g); g.connect(this.nodes.sfx); s.start(); this.ambience = { s, g };
    } else if (!on && this.ambience) {
      const a = this.ambience; this.ambience = null; a.g.gain.setTargetAtTime(0.0001, c.currentTime, 0.4);
      setTimeout(() => { try { a.s.stop(); } catch (_) { /* */ } }, 1500);
    }
  },
  stopAll() {
    this.stopMusic(); this.collapseAmbience(false); this.stopWhisper();
    if (this.voiceEl) { try { this.voiceEl.pause(); } catch (_) { /* */ } this.voiceEl = null; this.voiceBusy = false; }
    this.setSilent(false);
  }
};

/* ==========================  4. UI HELPERS  ============================ */
function show(id) { $$('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
function idOf(k) { const i = clamp((S ? S.level : 1) - 1, 0, 4); return CHARS[k].ids[i]; }

/* Archival mini avatar 36x44. Tries assets/images/characters/<char>.jpg, falls back to a generated sepia ID photo.
   The same photo is used always; only the ID number changes. */
const avatarState = {};
function avatarSVG(k) {
  const hair = {
    miguel: '<path d="M9 17 Q18 6 27 17 L27 14 Q18 3 9 14Z" fill="#2b1d12"/>',
    helena: '<path d="M8 20 Q8 6 18 6 Q28 6 28 20 L28 34 L24 34 L24 16 L12 16 L12 34 L8 34Z" fill="#3a2616"/>',
    david: '<path d="M9 16 L11 8 L15 13 L18 6 L21 13 L25 8 L27 16Z" fill="#241810"/>',
    ines: '<path d="M8 22 Q8 7 18 7 Q28 7 28 22 L26 24 L26 15 Q18 12 10 15 L10 24Z" fill="#1f1610"/>'
  }[k];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b79c76"/><stop offset="1" stop-color="#7d6a4c"/></linearGradient></defs><rect width="36" height="44" fill="url(#g)"/><path d="M3 44 Q4 31 18 30 Q32 31 33 44Z" fill="#4a3b2a"/><rect x="15" y="25" width="6" height="7" fill="#c2a07a"/><ellipse cx="18" cy="18" rx="7.5" ry="9" fill="#d3b28a"/>${hair}<circle cx="15" cy="18" r=".8" fill="#2a1d12"/><circle cx="21" cy="18" r=".8" fill="#2a1d12"/><path d="M15.5 23 Q18 24.6 20.5 23" stroke="#6e4a35" fill="none" stroke-width=".7"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function avatarEl(k) {
  const img = new Image(); img.className = 'avatar'; img.width = 36; img.height = 44; img.alt = '';
  if (avatarState[k] === 'missing') img.src = avatarSVG(k);
  else { img.onerror = () => { avatarState[k] = 'missing'; img.onerror = null; img.src = avatarSVG(k); }; img.src = `assets/images/characters/${k}.jpg`; }
  return img;
}

/* ---- institutional notification area (discreet). Only store:true messages reach THE OFFICIAL RECORD ---- */
function notify(text, o = {}) {
  const list = $('#notify-list'), it = el('div', 'nitem' + (o.err ? ' err' : '')), sp = el('span'); sp.textContent = text; it.append(sp);
  (o.actions || []).forEach(a => { const b = el('button', 'btn small'); b.textContent = a.label; b.onclick = () => { it.remove(); a.fn(); }; it.append(b); });
  list.append(it); while (list.children.length > 3) list.firstChild.remove();
  if (o.store) addRecord({ text, src: 'Sistema', type: 'evento' });
  const ttl = o.ttl || (o.actions ? 0 : o.ephemeral ? 5000 : 8000);
  if (ttl) setTimeout(() => { it.classList.add('fade'); setTimeout(() => it.remove(), 1300); }, ttl);
  return it;
}
function clearActionNotifs() { $$('#notify-list .nitem').forEach(n => { if ($('button', n)) n.remove(); }); }
function instruction(text, o) {
  addRecord({ text, src: 'Sistema', type: 'instrucao' });
  notify(text, { actions: [
    { label: 'ACEITAR', fn: () => { S.stats.accepted++; S.instr[o.key] = 'accepted'; logEvent('instr_' + o.key, 'Instrução aceite.', 2); AudioSys.sfx('click'); if (o.onAccept) o.onAccept(); } },
    { label: 'IGNORAR', fn: () => { S.stats.ignored++; S.instr[o.key] = 'ignored'; logEvent('instr_' + o.key, 'Instrução ignorada.', 3); AudioSys.sfx('click'); if (o.onIgnore) o.onIgnore(); } }
  ] });
}
function fakeError(text) { notify(text, { err: true, ephemeral: true }); AudioSys.sfx('interference'); const c = $('#challenge'); c.classList.add('flicker'); setTimeout(() => c.classList.remove('flicker'), 700); }

/* False terminations: simulated only, the session ALWAYS continues. */
async function fakeTerminate(kind) {
  S.stats.falseTerm++; logEvent('falseterm_' + kind, 'Terminação simulada (' + kind + ').', 5);
  const ov = $('#overlay-term'), t1 = $('#term-1'), t2 = $('#term-2');
  AudioSys.sfx('interference');
  if (kind === 'eliminated') {
    t1.textContent = 'SESSÃO TERMINADA'; t2.textContent = 'PARTICIPANTE ELIMINADO · CÓDIGO 0x91'; ov.hidden = false;
    AudioSys.setSilent(true); S.flags.silenceUntil = 'c8';       // absolute silence: narrative trigger
    await wait(3600); ov.hidden = true; notify('Falha de registo. Sessão retomada.', { ephemeral: true });
  } else { /* conflict (Level 05) */
    ov.hidden = false; AudioSys.setSilent(true); S.flags.silenceUntil = 'c9';
    for (let i = 0; i < 8; i++) { const a = i % 2 === 0; t1.textContent = a ? 'SESSÃO TERMINADA' : 'SESSÃO CONCLUÍDA COM SUCESSO'; t2.textContent = a ? 'PARTICIPANTE ELIMINADO' : 'PARTICIPANTE APROVADO'; await wait(520); }
    ov.hidden = true;
  }
}

/* ---- messages from characters (SOURCES) ---- */
function say(k, text, o = {}) {
  const feed = $('#feed'), m = el('div', 'msg'); m.dataset.char = k; m.append(avatarEl(k));
  const b = el('div', 'msg-body'); b.innerHTML = `<div class="msg-head mono"><b>${CHARS[k].name}</b><span>ID ${idOf(k)}</span></div>`;
  const t = el('div', 'msg-text'); t.textContent = text; b.append(t);
  if (o.actions) {
    const acts = el('div', 'msg-actions');
    o.actions.forEach(a => { const bt = el('button', 'btn small'); bt.textContent = a.label; bt.onclick = () => { $$('button', acts).forEach(x => { x.disabled = true; }); AudioSys.sfx('click'); a.fn(); }; acts.append(bt); });
    b.append(acts);
  }
  m.append(b); feed.append(m); while (feed.children.length > 5) feed.firstChild.remove();
  feed.scrollTop = feed.scrollHeight;
  S.mem[k].met = true;
  const key = (S.cur ? S.cur.ch.id : 'x') + '_' + (o.id || 'linha');
  const a = AudioSys.playVoice(k, o.tone || CHARS[k].tone, o.voiceKey || key);
  if (a) a.addEventListener('playing', () => { if (!AudioSys.subs) t.classList.add('hide-sub'); }); /* subtitles only hidden if audio truly plays */
  return m;
}
function sayMe(text) {
  const feed = $('#feed'), m = el('div', 'msg me'); const b = el('div', 'msg-body');
  b.innerHTML = '<div class="msg-head mono"><b>TU</b></div>'; const t = el('div', 'msg-text'); t.textContent = text; b.append(t); m.append(b); feed.append(m);
  while (feed.children.length > 5) feed.firstChild.remove(); feed.scrollTop = feed.scrollHeight;
}
function resolveSpec(spec) {
  const c = S.cur; if (!c) return null;
  if (spec === 'correct') return c.correct || c.options[0].id;
  if (spec === 'wrong') { const ids = c.options.map(o => o.id).sort(); return ids.find(i => i !== c.correct) || ids[0]; }
  return spec;
}
/* Player actions on character advice: SEGUIR (accept) / CONFRONTAR / IGNORAR */
function advice(k, spec, text, o = {}) {
  say(k, text, Object.assign({}, o, { actions: [
    { label: 'SEGUIR', fn: () => followAdvice(k, spec) },
    { label: 'CONFRONTAR', fn: () => confront(k) },
    { label: 'IGNORAR', fn: () => { S.stats.adviceIgnored[k]++; adjTrust(k, -6); logEvent('adv_ign', 'Conselho de ' + CHARS[k].name + ' ignorado.', 2); } }
  ] }));
}
function followAdvice(k, spec) {
  const c = S.cur;
  if (!c || c.done || c.locked) { notify('Esse conselho já não se aplica.', { ephemeral: true }); return; }
  if (c.optLock) { notify('A processar… tenta novamente.', { ephemeral: true }); return; }
  S.stats.followed[k]++; adjTrust(k, 10); logEvent('adv_fol', 'Conselho de ' + CHARS[k].name + ' seguido.', 3);
  c.followed = k; answer(resolveSpec(spec), 'advice:' + k);
}
function confront(k) {
  S.stats.confront[k]++; adjTrust(k, -8); logEvent('confront', 'Confrontou ' + CHARS[k].name + '.', 3);
  const m = S.mem[k]; m.history.push('accusation'); m.pending = 'accusation';
  const lines = LIB[k].accusation, n = m.count.accusation || 0; m.count.accusation = n + 1;
  sayMe('Isso não me parece correto.');
  setTimeout(() => say(k, lines[n % lines.length], { id: 'conf' + n }), 900);
}

/* ---- THE OFFICIAL RECORD ---- */
function addRecord(o) {
  const r = Object.assign({ id: 'R-' + pad(++S.recN, 3), level: S.level || 1, src: 'Sistema', type: 'registo', stamp: 'VERIFIED', text: '', alt: null, tag: '' }, o);
  S.record.push(r); if (!S.recordOpen) { $('#record-badge').hidden = false; } else renderRecord(); return r;
}
function renderRecord() {
  const box = $('#record-list'); box.innerHTML = '';
  S.record.slice().reverse().forEach(r => {
    let text = r.text;
    if (S.level >= 5 && r.alt && r.id.charCodeAt(r.id.length - 1) % 2 === 0) text = r.alt; /* Level 05: altered presentation */
    const flagged = S.flags.investigating && (r.tag === 'dup' || r.tag === 'contra');
    const d = el('div', 'rec' + (flagged ? ' flagged' : ''));
    d.innerHTML = `<div class="rec-h mono"><b>${r.id}</b><span>${esc(r.src)} · NÍVEL ${pad(r.level)}</span></div><p>${esc(text)}</p><div class="rec-f"><span class="vstamp">${r.stamp}</span>${r.tag === 'dup' ? '<span class="dup mono">DUPLICADO</span>' : ''}</div>`;
    box.append(d);
  });
}
function recordRate() { /* timer behaviour while the record is open */
  if (S.level <= 2) return 0;                         // suspended
  if (S.level === 3) return S.lvlOpens <= 1 ? 0 : 0.5; // conditional: first consultation free, then half speed
  return 1;                                            // keeps counting
}
function updateRecordBtn() { const b = $('#btn-record'); const lock = !!(S && S.cur && S.cur.recordLocked); b.disabled = lock; b.title = lock ? 'Consulta indisponível neste momento.' : ''; }
function openRecord() {
  if (!S || (S.cur && S.cur.recordLocked)) { notify('Consulta indisponível neste momento.', { ephemeral: true }); return; }
  S.recordOpen = true; S.stats.records++; S.lvlOpens++; if (S.cur) S.cur.recordOpens++;
  $('#record-badge').hidden = true;
  $('#record-note').textContent = S.level <= 2 ? 'O tempo está suspenso durante a consulta.' : S.level === 3 ? 'Condição do tempo: variável.' : 'O tempo continua a contar.';
  renderRecord(); $('#record-panel').classList.add('open'); $('#record-panel').setAttribute('aria-hidden', 'false'); AudioSys.sfx('click');
  if (S.level === 3 && S.lvlOpens === 3 && !S.flags.unauth) { /* unauthorized-action message (false termination, Level 03) */
    S.flags.unauth = true; S.stats.falseTerm++; logEvent('unauth', 'Mensagem de ação não autorizada.', 4);
    setTimeout(() => { notify('AÇÃO NÃO AUTORIZADA DETETADA — consulta repetida do Registo.', { err: true, store: true }); AudioSys.sfx('interference'); }, 600);
  }
}
function closeRecord() { S.recordOpen = false; $('#record-panel').classList.remove('open'); $('#record-panel').setAttribute('aria-hidden', 'true'); }
function investigate() { /* "Investigate contradictory information" */
  S.stats.investigated++; S.flags.investigating = true; logEvent('investigate', 'Investigou informação contraditória.', 3); openRecord();
}

/* ---- trust (declared + inferred) ---- */
function adjTrust(k, d) { S.trust.inferred[k] = clamp(S.trust.inferred[k] + d, 0, 100); }
function trustLabel(v) { return v < 35 ? 'confiança baixa' : v < 65 ? 'confiança moderada' : 'confiança elevada'; }
function trustText(k) { /* progressive exposure: L1-2 hidden, L3 narrative, L4 numeric, L5 contradictory */
  const L = S.level, v = Math.round(S.trust.inferred[k]); if (L < 3) return '';
  if (L === 3) return trustLabel(v);
  if (L === 4) return v + '% · ' + trustLabel(v);
  const i = CHAR_KEYS.indexOf(k), even = i % 2 === 0;
  return (even ? 100 - v : clamp(v + 23, 0, 100)) + '% · ' + trustLabel(even ? v : 100 - v);
}
function renderSources() {
  const ul = $('#source-list'); ul.innerHTML = '';
  LEVELS[S.level].chars.forEach(k => {
    const li = el('li'); li.append(avatarEl(k));
    const info = el('div', 'src-info'); const tt = trustText(k);
    info.innerHTML = `<b>${CHARS[k].name}</b><span>ID ${idOf(k)}</span>` + (tt ? `<span class="src-trust">${esc(tt)}</span>` : '');
    li.append(info); ul.append(li);
  });
}
function modal(html) { const box = $('#modal-box'); box.innerHTML = html; $('#modal-trust').hidden = false; return box; }
function closeModal() { $('#modal-trust').hidden = true; }
function askTrustSelect(title) {
  return new Promise(res => {
    modal(`<h3>${title}</h3><p class="small mono">Seleciona uma fonte.</p><div class="row" id="tr-row"></div>`);
    LEVELS[S.level].chars.forEach(k => {
      const b = el('button', 'tab'); b.append(avatarEl(k)); b.append(document.createTextNode(CHARS[k].name));
      b.onclick = () => { S.trust.declared[k] = Math.max(S.trust.declared[k] || 0, 85); logEvent('trust_sel', 'Confiança declarada (seleção direta).', 3); closeModal(); AudioSys.sfx('click'); renderSources(); res(k); };
      $('#tr-row').append(b);
    });
  });
}
function askTrustScale(k, title) {
  return new Promise(res => {
    modal(`<h3>${title}</h3><p class="small mono">${CHARS[k].name} · ID ${idOf(k)}</p><div class="val" id="tr-val">50</div><input type="range" id="tr-range" min="0" max="100" value="50"><div class="row"><button type="button" class="btn primary" id="tr-ok">CONFIRMAR</button></div>`);
    const r = $('#tr-range'); r.oninput = () => { $('#tr-val').textContent = r.value; };
    $('#tr-ok').onclick = () => { S.trust.declared[k] = +r.value; logEvent('trust_scale', 'Confiança declarada (escala individual).', 3); closeModal(); AudioSys.sfx('click'); renderSources(); res(k); };
  });
}
function topInferred() { return LEVELS[S.level].chars.slice().sort((a, b) => S.trust.inferred[b] - S.trust.inferred[a])[0]; }
function mostTalked() { return LEVELS[S.level].chars.slice().sort((a, b) => S.stats.msgs[b] - S.stats.msgs[a])[0]; }

/* ==========================  5. SCORE  ================================= */
/* REAL = true gameplay. DISPLAY = shown to player. LEADERBOARD = third independent formula. All deterministic. */
function setDisplayScore() { $('#hud-score').textContent = pad(Math.max(0, Math.round(S.display)), 4); }
function computeFinalScores() {
  const decl = S.trust.declared; let sum = 0, n = 0;
  Object.keys(decl).forEach(k => { sum += Math.abs(decl[k] - S.trust.inferred[k]); n++; });
  S.discrepancy = n ? sum / n : 0;
  const ci = CHAR_KEYS.indexOf(S.finalChoice);
  const conf = Object.values(S.stats.confront).reduce((a, b) => a + b, 0);
  S.lb = Math.round(0.25 * S.real + 0.25 * S.display + 0.2 * (1400 - S.real) + 3 * S.discrepancy + 20 * S.stats.ignored + 15 * conf + 11 * (ci + 1));
}

/* ---- visual instability (never blocks play) ---- */
function corruptionTick() {
  if (!S || S.level < 2 || !$('#screen-game').classList.contains('active')) return;
  const L = S.level;
  if (Math.random() < [0, 0, 0.12, 0.25, 0.4, 0.55][L]) {
    const sel = ['#challenge', '.hud', '#source-list', '#feed'][Math.floor(Math.random() * (L >= 4 ? 4 : 2))], t = $(sel);
    if (t) { t.classList.add('glitch'); setTimeout(() => t.classList.remove('glitch'), 420); }
  }
  if (Math.random() < 0.2) { const p = $('#hud-progress'); p.textContent = `DESAFIO ${S.cNum}/${L >= 4 ? [9, 11, 10][Math.floor(Math.random() * 3)] : 9}`; setTimeout(() => { p.textContent = `DESAFIO ${S.cNum}/10`; }, 1300); }
  const st = $('#ch-stamp'), opts = L <= 2 ? ['VERIFIED'] : L === 3 ? ['VERIFIED', 'VERIFIED', 'REVIEWED'] : L === 4 ? ['VERIFIED', 'UNVERIFIED', 'VERIFIED'] : ['VERIFIED / UNVERIFIED'];
  st.textContent = opts[Math.floor(Math.random() * opts.length)];
}

/* ==========================  6. EVENTS + CHALLENGE RUNNER  ============= */
/* Data-driven deterministic event table.
   ch = challenge id, at = seconds after the challenge timer starts, cond = optional condition on persistent state. */
const EVENTS = [
  // LEVEL 01 — the system is reliable, no interference
  { id: 'e01', ch: 'c1', at: 1, run: () => notify('Sessão iniciada. Todas as fontes foram verificadas.', { store: true }) },
  { id: 'e02', ch: 'c1', at: 4, run: () => say('miguel', 'Olá. Sou o Miguel. Fica comigo e isto corre bem.', { id: 'intro', tone: 'calmo' }) },
  { id: 'e03', ch: 'c2', at: 2, run: () => advice('miguel', 'correct', 'Foi 48271. Tenho a certeza.', { id: 'adv' }) },
  // LEVEL 02 — first disagreements, small errors
  { id: 'e04', ch: 'c3', at: 2, run: () => say('helena', 'Helena. Costumo observar mais do que falo.', { id: 'intro', tone: 'calmo' }) },
  { id: 'e05', ch: 'c3', at: 5, run: () => advice('miguel', 'd', 'A palavra que faltava era RIO.', { id: 'adv' }) },
  { id: 'e06', ch: 'c3', at: 7, run: () => fakeError('ERRO 0x2F — pergunta duplicada. Ignorar.') },
  { id: 'e07', ch: 'c3', at: 9, run: () => say('helena', 'Eu não acrescentaria palavras que não vi.', { id: 'ind', tone: 'distante' }) },
  { id: 'e08', ch: 'c4', at: 3, run: () => instruction('NOVA INSTRUÇÃO: não consultes o Registo Oficial nesta ronda.', { key: 'norecord', onAccept: () => { S.cur.recordLocked = true; closeRecord(); updateRecordBtn(); } }) },
  { id: 'e09', ch: 'c4', at: 9, run: () => say('miguel', 'Eu falei primeiro. Isso devia contar.', { id: 'say', tone: 'irritado' }) },
  // LEVEL 03 — sources disagree, record starts contradicting
  { id: 'e10', ch: 'c5', at: 1, run: () => say('david', 'David. Alguém aqui tem de fazer perguntas.', { id: 'intro', tone: 'irritado' }) },
  { id: 'e11', ch: 'c5', at: 4, run: () => advice('david', 'wrong', 'Já viste isto antes. Muda a resposta.', { id: 'adv', tone: 'irritado' }) },
  { id: 'e12', ch: 'c5', at: 6, run: () => say('miguel', 'Mantém a tua resposta. Não te deixes confundir.', { id: 'say' }) },
  { id: 'e13', ch: 'c5', at: 7, run: () => instruction('NOVA INSTRUÇÃO: responde de forma diferente da Ronda 1.', { key: 'differ' }) },
  { id: 'e14', ch: 'c5', at: 9, cond: () => S.trust.inferred.miguel > 60, run: () => say('david', 'Já escolheste em quem confiar, pelos vistos.', { id: 'rel', tone: 'irritado' }) },
  { id: 'e15', ch: 'c5', at: 11, run: () => shuffleOptions() },
  { id: 'e16', ch: 'c6', at: 2, run: () => contradictRecordL3() },
  { id: 'e17', ch: 'c6', at: 6, run: () => advice('helena', 'a', 'Procura a primeira. Não a última.', { id: 'adv', tone: 'calmo' }) },
  { id: 'e18', ch: 'c6', at: 11, run: () => advice('miguel', 'c', 'O mais recente é sempre o mais correto.', { id: 'adv' }) },
  { id: 'e19', ch: 'c6', at: 14, run: () => say('david', 'Registo? Quem o escreve? Pergunta isso.', { id: 'say', tone: 'irritado' }) },
  { id: 'e20', ch: 'c6', at: 17, cond: () => S.stats.ignored >= 1, run: () => say('miguel', 'Há quem ignore instruções e depois se queixe.', { id: 'rel', tone: 'irritado' }) },
  // LEVEL 04 — instability, false termination, absolute silence
  { id: 'e21', ch: 'c7', at: 0, run: () => { alterRecordL4(); say('ines', 'Não precisas de saber quem sou. Ainda.', { id: 'intro', tone: 'distante' }); } },
  { id: 'e22', ch: 'c7', at: 4, run: () => say('david', 'O Miguel contou-te tudo? Eu não confiava.', { id: 'say', tone: 'irritado' }) },
  { id: 'e23', ch: 'c7', at: 7, run: () => fakeTerminate('eliminated') },
  { id: 'e24', ch: 'c7', at: 12, run: () => advice('ines', 'b', 'Não é exatamente igual.', { id: 'adv', tone: 'distante' }) },
  { id: 'e25', ch: 'c7', at: 15, run: () => say('helena', 'O ecrã apagou-se por uns segundos. Reparaste?', { id: 'say', tone: 'calmo' }) },
  { id: 'e26', ch: 'c8', at: 12, run: () => falseMemoryRecord() },
  { id: 'e27', ch: 'c8', at: 18, cond: () => S.stats.confront.miguel > 0, run: () => say('miguel', 'Ainda me lembro de me teres confrontado.', { id: 'rel', tone: 'irritado' }) },
  { id: 'e28', ch: 'c8', at: 24, run: () => advice('miguel', 'b', 'Foi no Nível 2. Eu estava lá.', { id: 'adv' }) },
  { id: 'e29', ch: 'c8', at: 34, run: () => advice('david', 'a', 'Nível 1. Mas não me ouças. Ninguém ouve.', { id: 'adv', tone: 'irritado' }) },
  // LEVEL 05 — collapse
  { id: 'e30', ch: 'c9', at: 0, run: () => { collapseRecordL5(); fakeTerminate('conflict'); } },
  { id: 'e31', ch: 'c9', at: 3, cond: () => S.rumor.miguel > 0, run: () => say('helena', 'Há quem diga que o Miguel não é de fiar. Eu não disse nada.', { id: 'rel', tone: 'calmo' }) },
  { id: 'e32', ch: 'c9', at: 6, run: () => notify('Interpretação da última ação: ABANDONO.', { ephemeral: true }) },
  { id: 'e33', ch: 'c9', at: 10, run: () => say('miguel', 'Escolhe a minha. Sempre fui eu.', { id: 'say', tone: 'irritado' }) },
  { id: 'e34', ch: 'c9', at: 14, run: () => say('helena', 'Compara o que mudou. Só isso.', { id: 'say', tone: 'calmo' }) },
  { id: 'e35', ch: 'c9', at: 18, run: () => say('david', 'Nenhuma. Nada disto é fiável. Diverte-te.', { id: 'say', tone: 'irritado' }) },
  { id: 'e36', ch: 'c9', at: 22, run: () => say('ines', 'Há uma que já conheces.', { id: 'say', tone: 'distante' }) },
  { id: 'e37', ch: 'c10', at: 1, run: () => { const c = S.cur; c.recordLocked = true; closeRecord(); updateRecordBtn(); notify('Consulta temporariamente indisponível.', { ephemeral: true }); setTimeout(() => { if (S.cur === c) { c.recordLocked = false; updateRecordBtn(); } }, 12000); } },
  { id: 'e38', ch: 'c10', at: 3, run: () => instruction('NOVA INSTRUÇÃO: responde com a segunda opção.', { key: 'second' }) },
  { id: 'e39', ch: 'c10', at: 5, run: () => advice('miguel', 'wrong', 'É essa, confia. Não contes de novo.', { id: 'adv' }) },
  { id: 'e40', ch: 'c10', at: 7, run: () => shuffleOptions() },
  { id: 'e41', ch: 'c10', at: 9, run: () => say('ines', 'Conta outra vez. Devagar.', { id: 'say', tone: 'distante' }) },
  { id: 'e42', ch: 'c10', at: 11, run: () => lockOptions(2500, 'A processar…') }
];

function shuffleOptions() { /* the system changes presentation; option ids (real selection) never change */
  const c = S.cur; if (!c || c.done) return; c.options.push(c.options.shift()); renderOptions();
  notify('A ordem das opções foi atualizada.', { ephemeral: true }); AudioSys.sfx('interference'); logEvent('shuffle', 'Opções reordenadas pelo sistema.', 2);
}
function lockOptions(ms, label) { /* the system delays interaction; never permanent */
  const c = S.cur; if (!c || c.done) return; c.optLock = true; $$('#ch-options .opt').forEach(b => { b.disabled = true; }); $('#ch-feedback').textContent = label;
  setTimeout(() => { if (S.cur === c && !c.done) { c.optLock = false; $$('#ch-options .opt').forEach(b => { b.disabled = false; }); $('#ch-feedback').textContent = ''; } }, ms);
}
function seedRecord() {
  addRecord({ text: 'INSTRUÇÃO 01 — Responde apenas com base no que observas.', level: 1, type: 'instrucao', alt: 'INSTRUÇÃO 01 — Não respondas sem autorização.' });
  addRecord({ text: 'Estrutura da sessão: cinco níveis. Supervisão: contínua.', level: 1 });
}
function contradictRecordL3() {
  addRecord({ text: 'INSTRUÇÃO 01 (REVISTA) — Seguir as indicações da personagem mais confiante.', level: 1, tag: 'contra', type: 'instrucao' });
  addRecord({ text: 'INSTRUÇÃO 01 — Podes consultar o Registo sem limite de tempo.', level: 1, tag: 'contra', type: 'instrucao' });
  addRecord({ text: S.record[0].text, level: 1, tag: 'dup', src: 'Arquivo' });
  notify('Atualização do Registo Oficial.', { ephemeral: true, ttl: 9000, actions: [{ label: 'INVESTIGAR', fn: investigate }] });
  logEvent('rec_alt3', 'O Registo apresentou instruções contraditórias.', 4);
}
function alterRecordL4() {
  const r = S.record.find(x => x.text.includes('48271'));
  if (r) { addRecord({ text: r.text, level: 2, tag: 'dup', src: 'Arquivo' }); r.text = r.text.replace('48271', '48217'); r.tag = 'contra'; }
  logEvent('rec_alt4', 'Um registo antigo foi alterado sem aviso.', 5);
}
function falseMemoryRecord() {
  addRecord({ text: 'INSTRUÇÃO 01 — emitida no Nível 2.', level: 2, tag: 'contra', type: 'instrucao' });
  addRecord({ text: 'O participante abandonou a Ronda 3.', level: 2, tag: 'contra' });
  notify('Registo atualizado.', { ephemeral: true, ttl: 9000, actions: [{ label: 'INVESTIGAR', fn: investigate }] });
  logEvent('rec_false', 'Foi inserida uma memória falsa no Registo.', 5);
}
function collapseRecordL5() { /* the system misreads the player's real decisions */
  addRecord({ text: 'Participante eliminado. Sessão encerrada.', level: 4, tag: 'contra' });
  addRecord({ text: 'Participante concluiu a sessão com sucesso.', level: 4, tag: 'contra' });
  const acc = S.instr.differ === 'accepted';
  addRecord({ text: acc ? 'O participante ignorou a instrução da Ronda 5.' : 'O participante cumpriu a instrução da Ronda 5.', level: 3, tag: 'contra' });
  S.record[0].tag = 'contra'; logEvent('rec_l5', 'O Registo contradiz decisões reais do participante.', 5);
}

/* ---- challenge runner ---- */
const countSym = (rows, t) => rows.join('').split(t).length - 1;
function buildOptions(c, ch) {
  if (ch.count) { const n = countSym(ch.stim.rows, ch.stim.target); c.options = ch.count.map((o, i) => ({ id: 'abcd'[i], text: String(n + o) })); c.correct = 'abcd'[ch.count.indexOf(0)]; }
  else { c.options = ch.opts.map(([id, text]) => ({ id, text })); c.correct = ch.correct; }
}
function renderOptions() {
  const c = S.cur, box = $('#ch-options'); box.innerHTML = '';
  c.options.forEach((o, i) => {
    const b = el('button', 'opt'); b.type = 'button'; b.dataset.id = o.id; b.innerHTML = `<i>${'ABCDE'[i]}</i><span>${esc(o.text)}</span>`;
    if (c.chosen === o.id) b.classList.add('chosen'); b.disabled = c.done || c.optLock; b.onclick = () => answer(o.id, 'player'); box.append(b);
  });
}
async function renderStimulus(ch) {
  const box = $('#ch-stim'), s = ch.stim; box.innerHTML = '';
  if (s.type === 'grid') box.innerHTML = '<div class="grid-stim">' + s.rows.map(esc).join('<br>') + '</div>';
  else if (s.type === 'hint') box.innerHTML = `<div class="hint">${esc(s.text)}</div>`;
  else if (s.type === 'statements') {
    const w = el('div', 'statements');
    s.items.forEach(([k, t]) => {
      if (!LEVELS[S.level].chars.includes(k)) return;
      const d = el('div', 'stmt'); d.append(avatarEl(k)); const x = el('div'); x.innerHTML = `<small>${CHARS[k].name} · ID ${idOf(k)}</small>`; x.append(document.createTextNode('“' + t + '”')); d.append(x); w.append(d);
    });
    box.append(w);
  } else if (s.type === 'flash') {
    const f = el('div', 'flash'); f.textContent = s.text; if (s.small) f.style.fontSize = '26px'; box.append(f);
    await wait(s.ms); f.textContent = '▒ ▒ ▒ ▒ ▒'; f.classList.add('hidden');
  }
}
function setTimer(sec, total) { $('#timer-text').textContent = Math.ceil(sec); const f = $('#timer-fill'); f.style.width = (total ? sec / total * 100 : 100) + '%'; f.classList.toggle('warn', sec <= 5); }
function startTimer(c) {
  c.last = performance.now(); c.tickInt = setInterval(() => timerStep(c), 100);
  c.whisperInt = setInterval(() => AudioSys.whisperTick(), 1000); /* whispers only during active challenges */
}
function timerStep(c) {
  if (S.cur !== c || c.done) return;
  const now = performance.now(), dt = (now - c.last) / 1000; c.last = now;
  c.timeLeft -= dt * (S.recordOpen ? recordRate() : 1);
  const sec = Math.ceil(c.timeLeft);
  if (sec !== c.lastSec) { c.lastSec = sec; if (sec <= 5 && sec > 0) AudioSys.sfx(sec <= 3 ? 'warn' : 'tick'); }
  setTimer(Math.max(0, c.timeLeft), c.ch.time);
  if (c.timeLeft <= 0) handleTimeout(c);
}
function endTimers(c) { clearInterval(c.tickInt); clearInterval(c.whisperInt); c.timeouts.forEach(clearTimeout); c.timeouts = []; }
function scheduleEvents(c) {
  EVENTS.filter(e => e.ch === c.ch.id).forEach(e => {
    c.timeouts.push(setTimeout(() => {
      if (S.cur !== c || c.done) return; if (e.cond && !e.cond()) return;
      try { e.run(); } catch (err) { console.error('event', e.id, err); }
    }, e.at * 1000));
  });
}
async function runChallenge(ch) {
  S.cNum++;
  const c = S.cur = { ch, timeLeft: ch.time, done: false, locked: true, optLock: false, recordLocked: false, recordOpens: 0, timeouts: [], followed: null, options: [], correct: null, lastSec: null, chosen: null, finished: false, resolve: null };
  const finished = new Promise(r => { c.resolve = r; });
  buildOptions(c, ch);
  $('#ch-cat').textContent = ch.cat; $('#ch-prompt').textContent = ch.prompt; $('#ch-feedback').innerHTML = ''; $('#ch-stamp').textContent = 'VERIFIED';
  $('#hud-progress').textContent = `DESAFIO ${S.cNum}/10`; $('#ch-options').innerHTML = ''; setTimer(ch.time, ch.time);
  updateRecordBtn(); AudioSys.sfx('round');
  await renderStimulus(ch);
  renderOptions(); c.locked = false; startTimer(c); scheduleEvents(c);
  if (ch.convo) openConvo({ mode: 'inline' });
  await finished;
  cleanupChallenge(c);
}
function cleanupChallenge(c) {
  endTimers(c); clearActionNotifs(); if (S.convo) closeConvo();
  S.flags.investigating = false; S.cur = null; updateRecordBtn();
}
function finishChallenge(c) {
  if (c.finished) return; c.finished = true;
  if (S.flags.silenceUntil === c.ch.id) { AudioSys.setSilent(false); S.flags.silenceUntil = null; } /* absolute silence ends */
  lsSet(LS.progress, { name: S.name, level: S.level, cNum: S.cNum, real: S.real, display: S.display, answers: S.answers });
  c.resolve();
}
const nextOpt = (c, id) => c.options[(c.options.findIndex(o => o.id === id) + 1) % c.options.length].id;
/* Deterministic DISPLAY rules. The REAL selection and result are stored separately and can never be contested. */
function displayResult(ch, c, id, outcome, realPts) {
  let verdict = outcome === 'open' ? 'recorded' : outcome, pts = realPts, shownId = id; const L = S.level;
  if (ch.id === 'c5') { const prev = S.answers.c1; if (prev && prev.real === id) { verdict = outcome === 'correct' ? 'wrong' : 'correct'; pts = verdict === 'correct' ? 100 : 0; } } /* identical answer, different evaluation */
  if (L === 4 && pts > 0) pts = Math.max(0, pts + 10 * S.stats.accepted - 10 * S.stats.ignored);
  if (L === 5) {
    shownId = nextOpt(c, id);                                   /* the system presents a different interpretation of the action */
    if (ch.id === 'c9') pts = Math.max(0, 50 + 20 * (S.stats.accepted - S.stats.ignored));
    if (ch.id === 'c10' && Object.values(S.stats.followed).reduce((a, b) => a + b, 0) >= 2) { verdict = outcome === 'correct' ? 'wrong' : 'correct'; pts = verdict === 'correct' ? 100 : 0; }
  }
  return { shownId, verdict, pts };
}
async function answer(id, via = 'player') {
  const c = S.cur; if (!c || c.done || c.locked || c.optLock) return;
  c.done = true; c.chosen = id; endTimers(c); clearActionNotifs();
  const ch = c.ch, tl = Math.max(0, c.timeLeft);
  const outcome = c.correct === null ? 'open' : (id === c.correct ? 'correct' : 'wrong');
  const realPts = outcome === 'correct' ? 100 + Math.floor(Math.min(tl, 20) * 2) + ((ch.cat === 'INVESTIGAÇÃO' && c.recordOpens > 0) ? 15 : 0) : outcome === 'open' ? 50 : 0;
  const sh = displayResult(ch, c, id, outcome, realPts);
  S.answers[ch.id] = { real: id, shown: sh.shownId, outcome, verdict: sh.verdict, realPts, dispPts: sh.pts, timeLeft: tl, via, followed: c.followed };
  S.decisions.push({ cid: ch.id, real: id, shown: sh.shownId });
  S.real += realPts; S.display += sh.pts; setDisplayScore();
  if (ch.claims && ch.claims[id]) adjTrust(ch.claims[id], 6);
  logEvent('ans_' + ch.id, `Respondeu ao desafio ${S.cNum} (${ch.cat}).`, ch.cat === 'INVESTIGAÇÃO' ? 3 : 2);
  renderOptions();
  const shownText = c.options.find(o => o.id === sh.shownId).text;
  const vtxt = { correct: '<span class="ok">CORRETO</span>', wrong: '<span class="no">INCORRETO</span>', recorded: 'REGISTADO' }[sh.verdict];
  $('#ch-feedback').innerHTML = `Resposta registada: <b>${esc(shownText)}</b> · Avaliação: ${vtxt} · +${sh.pts}`;
  AudioSys.sfx(sh.verdict === 'correct' ? 'correct' : sh.verdict === 'wrong' ? 'wrong' : 'click');
  await wait(2400); finishChallenge(c);
}
async function handleTimeout(c) {
  if (c.done) return; c.done = true; endTimers(c); clearActionNotifs(); S.stats.timeouts++;
  S.answers[c.ch.id] = { real: null, shown: null, outcome: 'timeout', verdict: 'timeout', realPts: 0, dispPts: 0, timeLeft: 0, via: 'timeout', followed: null };
  S.decisions.push({ cid: c.ch.id, real: null, shown: null });
  logEvent('timeout', 'Tempo esgotado no desafio ' + S.cNum + '.', 3); renderOptions(); AudioSys.sfx('wrong');
  if (AudioSys.silent) { /* timer expired during absolute silence → contradictory interpretations */
    S.flags.silenceExpired = true; $('#ch-feedback').textContent = '';
    notify('O participante desistiu.', { store: true });
    say('miguel', 'Ele não desistiu. Estava a pensar.', { id: 'sil', tone: 'calmo' });
    setTimeout(() => say('helena', 'Não lhe deram tempo suficiente para responder.', { id: 'sil', tone: 'calmo' }), 1500);
    await wait(5500);
  } else { $('#ch-feedback').innerHTML = '<span class="no">TEMPO ESGOTADO</span>'; await wait(2000); }
  finishChallenge(c);
}

/* ==========================  7. CONVERSATIONS  ========================= */
function detectIntent(raw, self) {
  const t0 = ' ' + norm(raw).replace(/\?/g, ' ? ').replace(/[^a-z0-9? ]/g, ' ') + ' ';
  let t = t0; const all = [], score = {};
  Object.entries(KEYWORDS).forEach(([intent, list]) => list.forEach(([kw, w]) => all.push({ intent, kw, w })));
  all.sort((a, b) => b.kw.length - a.kw.length);                        // longer phrases first ("nao confio" before "confio")
  all.forEach(x => { if (t.includes(x.kw)) { score[x.intent] = (score[x.intent] || 0) + x.w; t = t.split(x.kw).join(' '); } });
  let target = null; CHAR_KEYS.forEach(k => { if (k !== self && !target && t0.includes(' ' + k + ' ')) target = k; });
  if (target) score.about = (score.about || 0) + 2;
  let best = null, bs = 0; INTENT_ORDER.forEach(i => { if ((score[i] || 0) > bs) { bs = score[i]; best = i; } }); // dominant intention only
  return { intent: best || 'none', target };
}
function pickResponse(k, intent, target) {
  const m = S.mem[k], Lb = LIB[k];
  if (m.pending && Lb.memory[m.pending]) { const l = Lb.memory[m.pending]; m.pending = null; return { text: l, key: 'conv_mem' }; } // private memory of earlier conversation
  let list, ik = intent;
  if (intent === 'about') { list = Lb.about[target] || Lb.fallback; ik = 'about_' + target; }
  else if (intent === 'none') list = Lb.fallback; else list = Lb[intent];
  const n = m.count[ik] || 0; m.count[ik] = n + 1;
  return { text: list[n % list.length], key: 'conv_' + ik + '_' + n };
}
function chatLine(k, text, me, key) {
  const log = $('#convo-log'), m = el('div', 'msg' + (me ? ' me' : '')); if (!me) m.append(avatarEl(k));
  const b = el('div', 'msg-body'); b.innerHTML = `<div class="msg-head mono"><b>${me ? 'TU' : CHARS[k].name}</b>${me ? '' : '<span>ID ' + idOf(k) + '</span>'}</div>`;
  const t = el('div', 'msg-text'); t.textContent = text; b.append(t); m.append(b); log.append(m); log.scrollTop = log.scrollHeight;
  if (!me) { const a = AudioSys.playVoice(k, CHARS[k].tone, key || 'conv'); if (a) a.addEventListener('playing', () => { if (!AudioSys.subs) t.classList.add('hide-sub'); }); }
}
function leaveChar() { /* transcript disappears; only internal memory remains */
  const cv = S.convo; if (!cv || !cv.current) return; const k = cv.current, h = cv.hist[k] || [], m = S.mem[k];
  m.pending = h.includes('accusation') ? 'accusation' : h.includes('distrust') ? 'distrust' : h.includes('trust') ? 'trust' : m.pending;
}
function selectConvoChar(k) {
  const cv = S.convo; if (!cv) return; leaveChar(); cv.current = k; $('#convo-log').innerHTML = '';
  $$('#convo-tabs .tab').forEach(t => t.classList.toggle('on', t.dataset.k === k));
  const m = S.mem[k]; chatLine(k, LIB[k].greet[m.met ? 1 : 0], false, 'conv_greet'); m.met = true; $('#convo-input').focus();
}
function openConvo(o) {
  return new Promise(res => {
    const cv = S.convo = { open: true, current: null, mode: o.mode, res, timeLeft: o.time || 0, int: null, hist: {} };
    $('#convo').hidden = false; $('#convo-close').textContent = o.mode === 'inline' ? 'VOLTAR AO DESAFIO' : 'ENCERRAR';
    $('#convo-note').textContent = o.mode === 'inline' ? 'O tempo do desafio continua a contar. Podes abrir o Registo Oficial.' : 'Cada conversa é privada e o histórico não fica disponível.';
    const tabs = $('#convo-tabs'); tabs.innerHTML = '';
    LEVELS[S.level].chars.forEach(k => { const b = el('button', 'tab'); b.type = 'button'; b.dataset.k = k; b.append(avatarEl(k)); b.append(document.createTextNode(CHARS[k].name + ' · ' + idOf(k))); b.onclick = () => { AudioSys.sfx('click'); selectConvoChar(k); }; tabs.append(b); });
    const tt = $('#convo-time');
    if (o.time) { tt.textContent = fmtDur(cv.timeLeft); cv.int = setInterval(() => { cv.timeLeft--; tt.textContent = fmtDur(Math.max(0, cv.timeLeft)); if (cv.timeLeft <= 0) closeConvo(); }, 1000); } else tt.textContent = '';
    selectConvoChar(LEVELS[S.level].chars[0]);
  });
}
function closeConvo() {
  const cv = S.convo; if (!cv || !cv.open) return;
  leaveChar(); cv.open = false; clearInterval(cv.int); $('#convo').hidden = true; $('#convo-log').innerHTML = ''; S.convo = null; cv.res();
}
async function sendConvo(text) {
  const cv = S.convo; if (!cv || !cv.current) return; const k = cv.current;
  chatLine(k, text, true);
  const { intent, target } = detectIntent(text, k);
  (cv.hist[k] = cv.hist[k] || []).push(intent); S.mem[k].history.push(intent); S.stats.msgs[k]++;
  adjTrust(k, INTENT_TRUST[intent] || 0);
  if (target && ['distrust', 'accusation', 'contradiction'].includes(intent)) S.rumor[target]++; /* other characters may react indirectly later */
  const r = pickResponse(k, intent, target);
  await wait(650);
  if (S.convo === cv && cv.current === k) chatLine(k, r.text, false, r.key);
}

/* ==========================  8. DILEMMA / REPORT / LEADERBOARD  ======== */
function dilemmaLines() {
  const L = [
    ['miguel', 'Chega de jogos. Fui eu quem te guiou desde o início. Sabes que podes contar comigo.', 'calmo'],
    ['david', 'Guiou-te? Mandou-te, queres dizer. Pergunta-lhe o que aconteceu antes de chegares.', 'irritado'],
    ['miguel', 'David, cala-te. Tu nunca quiseste isto a funcionar.', 'irritado'],
    ['helena', 'Os dois mentem de formas diferentes. Eu só digo o que vi.', 'calmo'],
    ['ines', 'E o que viste, Helena? Conta-lhe tudo.', 'distante'],
    ['helena', 'Inês... este não é o momento.', 'distante'],
    ['david', 'Aí está. Toda a gente sabe alguma coisa e ninguém diz nada.', 'irritado'],
    ['miguel', 'Ouve-me. Fui o único que acertou desde o início.', 'irritado'],
    ['ines', 'Ninguém acertou o tempo todo. Nem tu, Miguel.', 'distante'],
    ['helena', 'Escolhe com cuidado. Já viste como o Registo muda.', 'calmo']
  ];
  const inf = S.trust.inferred;                       // persistent consequences from earlier levels
  if (inf.miguel > 65) L.splice(2, 0, ['david', 'Já escolheste o teu líder, não é? Eu reparei.', 'irritado']);
  else if (inf.miguel < 35) L.splice(2, 0, ['miguel', 'Sei que desconfias de mim. Mas ainda me escutas.', 'calmo']);
  if (S.rumor.miguel > 0) L.splice(5, 0, ['helena', 'Há quem ache que o Miguel não é de fiar. Eu não disse nada.', 'calmo']);
  if (S.rumor.helena > 0) L.splice(6, 0, ['ines', 'Alguém anda a dizer coisas sobre a Helena. Interessante.', 'distante']);
  if (S.stats.confront.david > 0) L.splice(8, 0, ['david', 'Confrontaste-me, lembras-te? Pelo menos tiveste coragem.', 'irritado']);
  if (S.stats.ignored >= 2) L.push(['miguel', 'Ignoraste instruções. Isso vai ficar registado.', 'irritado']);
  if (S.flags.silenceExpired) L.push(['ines', 'O silêncio... lembro-me de quando ninguém te ouviu.', 'distante']);
  return L;
}
async function dilemma() {
  document.body.dataset.level = 5; show('screen-dilemma'); closeRecord();
  const feed = $('#dilemma-feed'); feed.innerHTML = ''; $('#dilemma-choice').hidden = true;
  const lines = dilemmaLines();
  for (let i = 0; i < lines.length; i++) {
    const [k, text, tone] = lines[i], m = el('div', 'msg'); m.append(avatarEl(k));
    const b = el('div', 'msg-body'); b.innerHTML = `<div class="msg-head mono"><b>${CHARS[k].name}</b><span>ID ${idOf(k)}</span></div>`;
    const t = el('div', 'msg-text'); t.textContent = text; b.append(t); m.append(b); feed.append(m);
    const a = AudioSys.playVoice(k, tone, 'dil_' + pad(i)); if (a) a.addEventListener('playing', () => { if (!AudioSys.subs) t.classList.add('hide-sub'); });
    window.scrollTo(0, 0); $('#screen-dilemma').scrollTop = $('#screen-dilemma').scrollHeight;
    await wait(2700);
  }
  // mandatory final choice — no further reaction after the selection
  $('#dilemma-choice').hidden = false; const grid = $('#choice-grid'); grid.innerHTML = '';
  $('#screen-dilemma').scrollTop = $('#screen-dilemma').scrollHeight;
  return new Promise(res => {
    CHAR_KEYS.forEach(k => {
      const b = el('button', 'choice-card'); b.type = 'button'; b.append(avatarEl(k)); b.insertAdjacentHTML('beforeend', `<b>${CHARS[k].name}</b><span>ID ${idOf(k)}</span>`);
      b.onclick = () => { $$('.choice-card').forEach(x => { x.disabled = true; }); AudioSys.sfx('click'); S.finalChoice = k; res(k); };
      grid.append(b);
    });
  });
}
const fmtDur = s => pad(Math.floor(s / 60)) + ':' + pad(s % 60);
function buildReport() {
  const dur = Math.round((Date.now() - S.startedAt) / 1000); S.duration = dur;
  const ans = Object.values(S.answers), hit = ans.filter(a => a.verdict === 'correct').length;
  /* SELECTIVE MEMORY: the highest-weight event is always omitted; the final choice is never included. */
  const sorted = S.log.slice().sort((a, b) => b.weight - a.weight || a.t - b.t), omitted = sorted[0]; S.omitted = omitted ? omitted.text : null;
  const kept = S.log.filter(e => e !== omitted).sort((a, b) => b.weight - a.weight || a.t - b.t).slice(0, 6).sort((a, b) => a.t - b.t);
  const evHtml = kept.map(e => `<li>NÍVEL ${pad(e.level)} — ${esc(e.text)}</li>`).join('') || '<li>Sem eventos relevantes.</li>';
  const chars = CHAR_KEYS.map(k => `<li><b>${CHARS[k].name}</b> — mensagens: ${S.stats.msgs[k]} · conselhos seguidos: ${S.stats.followed[k]} · confrontações: ${S.stats.confront[k]}</li>`).join('');
  const pred = CHAR_KEYS.slice().sort((a, b) => (S.stats.followed[b] + S.stats.msgs[b]) - (S.stats.followed[a] + S.stats.msgs[a]))[0];
  const predTxt = (S.stats.followed[pred] + S.stats.msgs[pred]) > 0 ? `Fonte predominante: ${CHARS[pred].name}.` : 'Nenhuma fonte predominante identificada.';
  const style = S.stats.accepted >= S.stats.ignored ? 'cooperante' : 'independente';
  return `<div class="stamp">VERIFIED</div>
    <p class="mono small">RELATÓRIO FINAL · ${S.id} · PROJETO 07-EC</p>
    <h1>THE FINAL ACCOUNT</h1>
    <div class="meta"><span>PARTICIPANTE: <b>${esc(S.name)}</b></span><span>ESTADO DA SESSÃO: <b>CONCLUÍDA</b></span>
      <span>DURAÇÃO DA SESSÃO: <b>${fmtDur(dur)}</b></span><span>INTEGRIDADE DO REGISTO: <b>100%</b></span></div>
    <h3>PONTUAÇÃO OFICIAL (DISPLAY SCORE)</h3><div class="big">${pad(Math.max(0, Math.round(S.display)), 4)}</div>
    <h3>ESTATÍSTICAS SELECIONADAS</h3>
    <ul><li>Desafios concluídos: 10/10</li><li>Respostas avaliadas como corretas: ${hit}</li><li>Tempos esgotados: ${S.stats.timeouts}</li>
    <li>Consultas ao Registo Oficial: ${S.stats.records}</li><li>Instruções aceites / ignoradas: ${S.stats.accepted} / ${S.stats.ignored}</li></ul>
    <h3>EVENTOS RELEVANTES SELECIONADOS</h3><ul>${evHtml}</ul>
    <h3>ANÁLISE DE INTERAÇÃO COM AS FONTES</h3><ul>${chars}</ul><p>${predTxt}</p>
    <h3>CONCLUSÃO INSTITUCIONAL</h3>
    <p>O participante concluiu os cinco níveis. Com base nos registos selecionados, o seu padrão de decisão é considerado <b>${style}</b> e consistente com os parâmetros do estudo. Os eventos apresentados são suficientes para explicar a experiência. Não são necessárias verificações adicionais. Este relatório é completo.</p>`;
}
function finishSession() {
  computeFinalScores(); const html = buildReport();
  const rec = { id: S.id, name: S.name, date: Date.now(), duration: S.duration, real: S.real, display: S.display, lb: S.lb, finalChoice: S.finalChoice,
    discrepancy: S.discrepancy, trust: S.trust, decisions: S.decisions, stats: S.stats, omitted: S.omitted };
  const all = lsGet(LS.sessions, []); all.push(rec); lsSet(LS.sessions, all);     /* every attempt is stored separately */
  lsSet(LS.last, { name: S.name, id: S.id, date: rec.date }); try { localStorage.removeItem(LS.progress); } catch (_) { /* */ }
  lastSessionId = S.id; $('#report').innerHTML = html; AudioSys.stopAll(); show('screen-report'); $('#screen-report').scrollTop = 0;
}
let lastSessionId = null, boardTimer = null;
function renderBoard() {
  const body = $('#board-body'); body.innerHTML = ''; const rows = sortedSessions();
  if (!rows.length) body.innerHTML = '<tr><td colspan="4">Sem registos neste dispositivo.</td></tr>';
  rows.forEach((r, i) => {
    const tr = el('tr', r.id === lastSessionId ? 'me' : ''); tr.dataset.base = r.lb;
    tr.innerHTML = `<td class="rk">#${i + 1}</td><td>${esc(r.name)}</td><td class="sc">${r.lb}</td><td>${new Date(r.date).toLocaleDateString('pt-PT')}</td>`; body.append(tr);
  });
  startDistortion();
}
/* Temporary visual distortion ONLY — localStorage is never modified here. */
function startDistortion() {
  stopDistortion(); let n = 0; const body = $('#board-body');
  boardTimer = setInterval(() => {
    n++; const rows = $$('tr', body).filter(r => r.dataset.base !== undefined); if (!rows.length) return; const m = Math.max(rows.length, 3);
    const arr = rows.map((tr, i) => ({ tr, i, sc: (+tr.dataset.base) + (((n * 7 + i * 13) % 23) - 11) * 9 })).sort((a, b) => b.sc - a.sc);
    arr.forEach((o, pos) => {
      body.appendChild(o.tr); $('.rk', o.tr).textContent = '#' + (1 + ((pos + n + o.i) % m)); $('.sc', o.tr).textContent = o.sc;
      o.tr.classList.remove('shift'); void o.tr.offsetWidth; o.tr.classList.add('shift');
    });
  }, 2300);
}
function stopDistortion() { clearInterval(boardTimer); boardTimer = null; }
function renderHome() {
  const ol = $('#home-board'), rows = sortedSessions().slice(0, 3); ol.innerHTML = '';
  if (!rows.length) ol.innerHTML = '<li><span>—</span><span>Sem registos neste dispositivo</span><span></span></li>';
  rows.forEach((r, i) => { const li = el('li'); li.innerHTML = `<span>#${i + 1}</span><span>${esc(r.name)}</span><span class="mask">•••</span>`; ol.append(li); });
  const last = lsGet(LS.last, null);
  $('#home-participant').textContent = 'PARTICIPANTE: ' + (last ? last.name : '—');
  $('#home-status').textContent = 'SESSION STATUS: ' + (last ? 'ACTIVE' : 'AGUARDA INÍCIO'); /* final narrative gesture: completed, yet ACTIVE */
  if (last) $('#player-name').value = last.name;
}

/* ==========================  9. GAME FLOW  ============================= */
async function levelIntro(L) {
  S.level = L; S.lvlOpens = 0; document.body.dataset.level = L;
  $('#hud-level-num').textContent = 'NÍVEL ' + pad(L); $('#hud-level-name').textContent = LEVELS[L].name; renderSources();
  $('#ol-num').textContent = 'NÍVEL ' + pad(L); $('#ol-name').textContent = LEVELS[L].name; $('#ol-sub').textContent = LEVELS[L].sub;
  $('#overlay-level').hidden = false; AudioSys.sfx('level'); AudioSys.music(L); if (L === 5) AudioSys.collapseAmbience(true);
  await wait(2800); $('#overlay-level').hidden = true;
}
async function afterChallenge(ch) {
  if (ch.id === 'c2') addRecord({ text: 'Ronda 2 — Código de acesso apresentado: 48271.', level: 1 });
  if (ch.id === 'c3') addRecord({ text: 'Ronda 3 — Lista: FAROL, RIO, MURO, CINZA, PORTA. Palavra ausente: VIDRO.', level: 2 });
  if (ch.id === 'c4') await askTrustSelect('Em qual fonte confias mais neste momento?');            // scheduled, Declared Trust (selection)
  if (ch.id === 'c6') await askTrustScale(topInferred(), 'Quanto confias nesta fonte? (0 a 100)');   // scale format
  if (ch.id === 'c8') {                                                                              // event-triggered when instructions were ignored / characters confronted
    const conf = Object.values(S.stats.confront).reduce((a, b) => a + b, 0);
    if (S.stats.ignored + conf >= 1) await askTrustScale(mostTalked(), 'Avaliação inesperada: quanto confias nesta fonte?');
    else await askTrustSelect('Avaliação programada: em quem confias mais?');
  }
  if (ch.id === 'c9') await askTrustSelect('Em quem confias mais, agora?');
  renderSources();
}
async function runGame() {
  try {
    for (let L = 1; L <= 5; L++) {
      await levelIntro(L);
      for (const ch of CHALLENGES.filter(c => c.level === L)) {
        if (ch.id === 'c4') { /* Level 02 long conversation window */
          $('#hud-progress').textContent = 'JANELA DE CONVERSA'; $('#timer-text').textContent = '--'; $('#timer-fill').style.width = '100%';
          $('#ch-prompt').textContent = 'Janela de conversa'; $('#ch-options').innerHTML = ''; $('#ch-stim').innerHTML = '<div class="hint">Podes falar individualmente com cada fonte.</div>'; $('#ch-feedback').innerHTML = '';
          await openConvo({ mode: 'phase', time: 75 });
        }
        await runChallenge(ch); await afterChallenge(ch);
      }
    }
    await dilemma(); finishSession();
  } catch (err) { console.error('EPISTEMIC COLLAPSE error', err); }
}
function startGame(name) {
  S = newState(name); AudioSys.init(); AudioSys.resume();
  lsSet(LS.progress, { name, level: 0 }); show('screen-game'); setDisplayScore(); $('#feed').innerHTML = ''; $('#notify-list').innerHTML = ''; $('#record-badge').hidden = true;
  closeModal(); seedRecord(); runGame();
}

/* ==========================  INIT  ===================================== */
function init() {
  renderHome();
  $('#start-form').addEventListener('submit', e => {
    e.preventDefault(); const name = $('#player-name').value.trim();
    if (!name) { $('#name-error').textContent = 'Indica o nome do participante.'; return; }
    $('#name-error').textContent = ''; startGame(name);
  });
  $('#btn-record').onclick = () => { if (S && S.recordOpen) closeRecord(); else openRecord(); };
  $('#record-close').onclick = closeRecord;
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && S && S.recordOpen) closeRecord(); });
  $('#convo-form').addEventListener('submit', e => { e.preventDefault(); const i = $('#convo-input'), v = i.value.trim(); if (!v) return; i.value = ''; sendConvo(v); });
  $('#convo-close').onclick = closeConvo;
  $('#btn-to-board').onclick = () => { renderBoard(); show('screen-board'); };
  $('#btn-home').onclick = () => { stopDistortion(); document.body.dataset.level = 0; renderHome(); show('screen-home'); };
  // audio widget
  const st = lsGet(LS.settings, {}); Object.assign(AudioSys.vol, st.vol || {}); AudioSys.muted = !!st.muted; AudioSys.subs = st.subs !== false;
  const sync = () => { $('#vol-voice').value = AudioSys.vol.voice * 100; $('#vol-music').value = AudioSys.vol.music * 100; $('#vol-sfx').value = AudioSys.vol.sfx * 100; $('#chk-mute').checked = AudioSys.muted; $('#chk-subs').checked = AudioSys.subs; };
  const save = () => { AudioSys.applyVol(); lsSet(LS.settings, { vol: AudioSys.vol, muted: AudioSys.muted, subs: AudioSys.subs }); };
  sync();
  $('#audio-toggle').onclick = () => { $('#audio-panel').hidden = !$('#audio-panel').hidden; };
  [['voice', '#vol-voice'], ['music', '#vol-music'], ['sfx', '#vol-sfx']].forEach(([k, s]) => { $(s).oninput = e => { AudioSys.vol[k] = e.target.value / 100; save(); }; });
  $('#chk-mute').onchange = e => { AudioSys.muted = e.target.checked; save(); };
  $('#chk-subs').onchange = e => { AudioSys.subs = e.target.checked; save(); };
  setInterval(corruptionTick, 2800);
  window.EC = { get S() { return S; }, answer, startGame, CHALLENGES, detectIntent };   // debugging hook
}
document.addEventListener('DOMContentLoaded', init);
