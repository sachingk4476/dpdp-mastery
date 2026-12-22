// Progress store: localStorage, versioned, never erased by updates.
// Every content item has a permanent ID; progress is keyed by those IDs.

const KEY = 'dpdpm.progress';
export const SCHEMA = 1;

function blank() {
  return {
    schema: SCHEMA,
    created: new Date().toISOString(),
    updated: null,
    done: {},        // blockId -> ISO time completed
    answers: {},     // questionId -> { ok: bool, at, pick, n }  (latest attempt, quizzes/tests/drills)
    tests: {},       // testId -> [{ at, score, total, pct, wrong: [qid] }]
    cards: {},       // cardId -> { step, due (ms), reps, lapses, last }
    qcards: {},      // questionId -> true (wrong answers added to the card queue)
    scen: {},        // scenarioId -> { answer, checks: {k:bool}, at }
    board: {},       // boardroomId -> { answer, rating: 0|0.5|1, at }
    labs: {},        // labId -> { marks: {seg: sev}, result, comment, at }
    drills2: {},     // consistency / build-order results: id -> { score, total, at }
    stars: [],       // clause ids
    lessonPos: {},   // blockId -> screen index
    settings: { persistAsked: false }
  };
}

let state = null;
let storageOk = true;
let lastError = null;

export function storageStatus() { return { ok: storageOk, error: lastError }; }

function migrate(s) {
  if (!s || typeof s !== 'object') return blank();
  const b = blank();
  for (const k of Object.keys(b)) if (s[k] === undefined) s[k] = b[k];
  // Future schema upgrades go here; never drop unknown keys.
  s.schema = SCHEMA;
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    state = migrate(raw ? JSON.parse(raw) : null);
  } catch (e) {
    storageOk = false; lastError = String(e);
    state = state || blank();
  }
  return state;
}

export function get() { return state || load(); }

let saveTimer = null;
export function save() {
  if (!state) return;
  state.updated = new Date().toISOString();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 150);
}

export function flush() {
  clearTimeout(saveTimer);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    storageOk = true; lastError = null;
  } catch (e) {
    storageOk = false; lastError = String(e);
    console.warn('Progress could not be saved:', e);
  }
}

window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

// ---- Mutators
export function markDone(blockId) { get().done[blockId] = new Date().toISOString(); save(); }
export function isDone(blockId) { return !!get().done[blockId]; }
export function unmarkDone(blockId) { delete get().done[blockId]; save(); }

export function recordAnswer(qid, ok, pick) {
  const a = get().answers[qid] || { n: 0 };
  get().answers[qid] = { ok, pick, at: new Date().toISOString(), n: (a.n || 0) + 1, everWrong: a.everWrong || !ok };
  if (!ok) get().qcards[qid] = true;
  save();
}

export function recordTest(testId, result) {
  const t = get().tests[testId] || [];
  t.push({ ...result, at: new Date().toISOString() });
  get().tests[testId] = t;
  save();
}

export function toggleStar(id) {
  const s = get().stars;
  const i = s.indexOf(id);
  if (i >= 0) s.splice(i, 1); else s.push(id);
  save();
  return i < 0;
}

// ---- Backup / restore (ordinary progress only; private notes are excluded by design)
export function exportBackup() {
  flush();
  const data = JSON.stringify({ app: 'dpdp-mastery', kind: 'progress-backup', schema: SCHEMA, exported: new Date().toISOString(), progress: get() }, null, 1);
  const blob = new Blob([data], { type: 'application/json' });
  const a = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  a.href = URL.createObjectURL(blob);
  a.download = `dpdp-mastery-progress-${stamp}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importBackup(file) {
  const text = await file.text();
  let obj;
  try { obj = JSON.parse(text); } catch { throw new Error('This file is not a valid backup (not JSON).'); }
  if (!obj || obj.app !== 'dpdp-mastery' || obj.kind !== 'progress-backup' || typeof obj.progress !== 'object') {
    throw new Error('This file is not a DPDP Mastery progress backup.');
  }
  if ((obj.schema || 0) > SCHEMA) throw new Error('This backup comes from a newer version of the app. Update the app first.');
  state = migrate(obj.progress);
  flush();
  if (!storageOk) throw new Error('The backup was read but could not be saved on this device: ' + lastError);
  return state;
}

export function resetAll() {
  state = blank();
  flush();
}
