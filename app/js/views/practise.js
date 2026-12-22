import { C, topicName } from '../content.js';
import { h, mount, setTitle, rich, shuffle } from '../ui.js';
import { cites, mcq, note, fictionLabel } from '../components.js';
import { get, save, recordAnswer, recordTest, markDone } from '../store.js';
import { buildQueue, rate, dueCount, allCards, cardState } from '../srs.js';
import { evaluateAnswer } from '../evaluate.js';
import { setKeys } from '../keys.js';
import { weakest } from '../readiness.js';
import { blockItem } from './today.js';

// ---------------------------------------------------------------- Hub
export function hub() {
  setTitle('Practise');
  const due = dueCount();
  const item = (href, title, sub, meta) => h('a', { class: 'list-item', href }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, title), h('span', { class: 'li-sub' }, sub)), meta ? h('span', { class: 'li-meta' }, meta) : null);
  mount(
    h('h2', null, 'Practise'),
    h('div', { class: 'section-label' }, 'Law'),
    item('#/cards', 'Flashcards', 'Spaced repetition: Again, Hard, Good', due ? `${due} due` : `${allCards().length} cards`),
    item('#/drills', 'Clause drills', 'Name the section · true or false · find the error', `${C.drills.length}`),
    item('#/scenarios', 'Scenarios', 'Fictional client situations with model answers', `${C.scenarios.length}`),
    item('#/boardroom', 'Boardroom', 'Hard CXO questions, 60-second timer', `${C.boardroom.length}`),
    item('#/tests', 'Tests and quizzes', 'Diagnostic, daily quizzes, law mock, final test', `${C.tests.length}`),
    item('#/mistakes', 'Common mistakes', 'Including GDPR habits that mislead in India', `${C.mistakes.length}`),
    h('div', { class: 'section-label' }, 'Deliverables'),
    item('#/deliverables', 'Deliverable map and library', '18 standard deliverables', `${C.deliverables.length}`),
    item('#/labs', 'Review labs, consistency and build order', 'Mark up fictional drafts like an exacting Partner', `${C.labs.length} labs`),
    item('#/cards?part=B', 'Deliverable flashcards', 'Same review queue', `${C.cards.filter(c => c.part === 'B').length}`)
  );
}

// ---------------------------------------------------------------- Flashcards
function cardFilter(q) {
  return (c) => (!q.day || String(c.day) === String(q.day)) && (!q.topic || c.topic === q.topic) && (!q.part || (c.part || 'A') === q.part) &&
    (!q.deliverable || c.deliverable === q.deliverable) && (!q.days || q.days.split(',').includes(String(c.day)));
}

export function cards(q = {}, ctx = null) {
  setTitle(ctx ? ctx.block.title : 'Flashcards', true);
  const limit = +q.limit || 20;
  let queue = buildQueue({ filter: cardFilter(q), newLimit: limit, dueOnly: q.due === '1' }).slice(0, q.due === '1' ? +q.limit || 200 : limit + 40);
  const total = queue.length;
  let seen = 0, flipped = false, cur = null;
  const box = h('div');
  const header = h('div', { class: 'muted small' });
  const finish = () => {
    setKeys(null);
    if (ctx) ctx.onComplete();
    box.replaceChildren(h('div', { class: 'card' }, h('h3', null, 'Session complete'), h('p', null, `${seen} reviews. Cards you marked Again or Hard will come back later today; Good cards return in 1, 2, then 4 days.`)),
      ctx ? ctx.finish() : h('div', { class: 'btnrow' }, h('a', { class: 'btn primary', href: '#/today' }, 'Back to Today'), h('a', { class: 'btn', href: '#/practise' }, 'Practise')));
  };
  const show = () => {
    if (!queue.length) return finish();
    cur = queue[0]; flipped = false;
    header.textContent = `${queue.length} left · ${seen} reviewed${cur.topic ? ' · ' + topicName(cur.topic) : ''}${cur.auto ? ' · from a wrong answer' : ''}`;
    const card = h('div', { class: 'flash', role: 'button', tabindex: '0', 'aria-label': 'Flashcard. Tap or press space to show the answer.' },
      h('div', { class: 'front' }, rich(cur.front)));
    const flip = () => {
      if (flipped) return; flipped = true;
      card.append(h('div', { class: 'back' }, rich(cur.back), cites(cur.cite, cur.tag || (cur.cite?.length ? null : 'Practice'))));
      rateRow.classList.remove('hidden');
    };
    card.addEventListener('click', (e) => { if (!e.target.closest('.cite')) flip(); });
    const doRate = (r) => {
      if (!flipped) return;
      rate(cur.id, r); seen++;
      queue.shift();
      if (r === 'again') queue.push(cur);
      else if (r === 'hard') queue.splice(Math.min(queue.length, 3), 0, cur);
      show();
    };
    const rateRow = h('div', { class: 'rate hidden' },
      h('button', { class: 'btn', onclick: () => doRate('again') }, 'Again ', h('span', { class: 'kbd' }, '1')),
      h('button', { class: 'btn', onclick: () => doRate('hard') }, 'Hard ', h('span', { class: 'kbd' }, '2')),
      h('button', { class: 'btn primary', onclick: () => doRate('good') }, 'Good ', h('span', { class: 'kbd' }, '3')));
    box.replaceChildren(card, rateRow, h('p', { class: 'muted small' }, 'Laptop: space flips, 1–3 rate.'));
    setKeys((e) => {
      if (e.key === ' ' || e.key === 'Enter') { flip(); return true; }
      if (['1', '2', '3'].includes(e.key)) { doRate(['again', 'hard', 'good'][+e.key - 1]); return true; }
      return false;
    });
  };
  if (!total) {
    mount(h('h2', null, ctx ? ctx.block.title : 'Flashcards'), h('div', { class: 'card' }, h('p', null, 'No cards are due in this deck right now.')), ctx ? ctx.finish() : h('a', { class: 'btn', href: '#/cards' }, 'All cards'));
    if (ctx) ctx.onComplete();
    return;
  }
  mount(h('h2', null, ctx ? ctx.block.title : 'Flashcards'), header, box);
  show();
}

// ---------------------------------------------------------------- Drills
function drillAsMcq(d) {
  if (d.kind === 'tf') return { ...d, q: `True or false? ${d.q}`, options: [{ t: 'True', why: d.answer === true ? d.explain : '' }, { t: 'False', why: d.answer === false ? d.explain : '' }], answer: d.answer ? 0 : 1, noShuffle: true };
  return d;
}

export function drills(q = {}, ctx = null) {
  setTitle(ctx ? ctx.block.title : 'Clause drills', true);
  let pool = C.drills.filter(d => (!q.day || String(d.day) === String(q.day)) && (!q.topic || d.topic === q.topic) && (!q.kind || d.kind === q.kind) && (!q.days || q.days.split(',').includes(String(d.day))));
  if (!q.ordered) {
    const s = get().answers;
    pool = shuffle(pool).sort((a, b) => (s[a.id]?.ok ? 1 : 0) - (s[b.id]?.ok ? 1 : 0));
  }
  const limit = +q.limit || pool.length;
  pool = pool.slice(0, limit);
  if (!ctx && !q.day && !q.topic && !q.kind && !q.start) return drillMenu();
  runQuestions(pool.map(drillAsMcq), { title: ctx ? ctx.block.title : 'Clause drills', ctx, kindLabel: true });
}

function drillMenu() {
  const kinds = [['name', 'Name the section', 'A duty is described; pick the section or rule'], ['tf', 'True or false with reason', 'Statement, verdict, reason'], ['error', 'Find the error', 'A stated position contains one error']];
  mount(h('h2', null, 'Clause drills'), h('p', { class: 'muted' }, `${C.drills.length} questions. Wrong answers return as flashcards.`),
    ...kinds.map(([k, t, s]) => h('a', { class: 'list-item', href: `#/drills?kind=${k}&limit=10` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, t), h('span', { class: 'li-sub' }, s)), h('span', { class: 'li-meta' }, `${C.drills.filter(d => d.kind === k).length}`))),
    h('a', { class: 'list-item', href: '#/drills?start=1&limit=10' }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, 'Mixed set of 10'), h('span', { class: 'li-sub' }, 'Weakest first'))),
    h('div', { class: 'section-label' }, 'By day'),
    ...Array.from({ length: 7 }, (_, i) => i + 1).map(d => h('a', { class: 'list-item', href: `#/drills?day=${d}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, `Day ${d}`)), h('span', { class: 'li-meta' }, `${C.drills.filter(x => x.day === d).length}`))));
}

// Generic sequential runner for drills and revision.
function runQuestions(list, { title, ctx, kindLabel, onEnd }) {
  let i = 0, right = 0;
  const box = h('div');
  const step = () => {
    if (i >= list.length) {
      if (ctx) ctx.onComplete();
      if (onEnd) onEnd(right, list.length);
      box.replaceChildren(h('div', { class: 'card' }, h('h3', null, `${right} of ${list.length} correct`), h('p', { class: 'muted' }, 'Wrong answers have been added to your flashcard queue.')),
        ctx ? ctx.finish() : h('div', { class: 'btnrow' }, h('a', { class: 'btn primary', href: '#/practise' }, 'Practise'), h('a', { class: 'btn', href: location.hash, onclick: () => setTimeout(() => location.reload(), 0) }, 'Another set')));
      setKeys(null);
      return;
    }
    const d = list[i];
    const label = kindLabel ? ({ name: 'Name the section', tf: 'True or false', error: 'Find the error' })[d.kind] || '' : '';
    const nextBtn = h('button', { class: 'btn primary hidden', onclick: () => { i++; step(); window.scrollTo(0, 0); } }, i + 1 < list.length ? 'Next ›' : 'Finish');
    const widget = mcq(d, (ok) => { if (ok) right++; recordAnswer(d.id, ok); nextBtn.classList.remove('hidden'); }, { number: `${i + 1} of ${list.length}${label ? ' · ' + label : ''}${d.topic ? ' · ' + topicName(d.topic) : ''}` });
    box.replaceChildren(widget, h('div', { class: 'btnrow' }, nextBtn));
    setKeys((e) => { if (e.key === 'ArrowRight' && !nextBtn.classList.contains('hidden')) { nextBtn.click(); return true; } return false; });
  };
  mount(h('h2', null, title), box);
  step();
}

// ---------------------------------------------------------------- Scenarios
export function scenarioList(q = {}) {
  setTitle('Scenarios', true);
  const s = get().scen;
  const days = [...new Set(C.scenarios.map(x => x.day))].sort((a, b) => a - b);
  const nodes = [h('h2', null, 'Scenarios'), h('p', { class: 'muted' }, 'All scenarios are fictional. Type or dictate your answer, then compare with the model answer and mark yourself.')];
  for (const d of days) {
    nodes.push(h('div', { class: 'section-label' }, `Day ${d}`));
    for (const sc of C.scenarios.filter(x => x.day === d)) nodes.push(h('a', { class: `list-item${s[sc.id] ? ' done' : ''}`, href: `#/scenario/${sc.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, sc.title), h('span', { class: 'li-sub' }, sc.sector)), h('span', { class: 'li-meta' }, `${sc.minutes || 12} min`)));
  }
  mount(...nodes);
}

export function scenario(id, ctx = null) {
  const sc = C.scenarios.find(x => x.id === id);
  setTitle(ctx ? ctx.block.title : 'Scenario', true);
  if (!sc) { mount(h('p', null, 'Scenario not found.')); return; }
  const prev = get().scen[id];
  const ta = h('textarea', { 'aria-label': 'Your answer', placeholder: 'Type or dictate your answer. Aim for what you would say to the client.', autocapitalize: 'sentences', spellcheck: 'true', autocomplete: 'off' });
  if (prev?.answer) ta.value = prev.answer;
  const out = h('div');
  const reveal = () => {
    const ev = evaluateAnswer(sc, ta.value);
    const rec = get().scen[id] || { checks: {} };
    rec.answer = ta.value; rec.at = new Date().toISOString();
    get().scen[id] = rec; save();
    const checks = h('div', null, ...ev.checklist.map(c => {
      const cb = h('input', { type: 'checkbox' });
      cb.checked = !!rec.checks[c.k];
      cb.addEventListener('change', () => { rec.checks[c.k] = cb.checked; save(); });
      return h('label', { class: 'check' }, cb, h('span', null, h('strong', null, c.label), c.hint ? h('span', { class: 'why' }, c.hint) : null));
    }));
    out.replaceChildren(
      h('h3', null, 'Model answer'), h('div', { class: 'card' }, rich(sc.model)), cites(sc.cite, sc.tag),
      sc.notes ? sc.notes.map(note) : null,
      h('h3', null, 'Mark yourself'), h('p', { class: 'muted small' }, `Your answer: ${ev.answerLength} words. Tick each point your answer covered.`), checks,
      ctx ? ctx.finish() : h('div', { class: 'btnrow' }, h('a', { class: 'btn primary', href: '#/scenarios' }, 'All scenarios')));
    if (ctx) ctx.onComplete();
  };
  mount(h('h2', null, sc.title), h('div', null, fictionLabel(), h('span', { class: 'chip' }, sc.sector), h('span', { class: 'chip' }, `${sc.minutes || 12} min`)),
    h('div', { class: 'card' }, rich(sc.situation)), h('p', { class: 'q' }, sc.ask), ta,
    h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', onclick: reveal }, 'Show model answer')), out);
  if (prev) reveal();
}

// ---------------------------------------------------------------- Boardroom
const ROLES = ['CEO', 'CFO', 'CISO', 'General Counsel', 'CMO', 'DPO', 'Independent Director'];
export function boardroomList(q = {}) {
  if (q.random) {
    const b = get().board;
    const pool = C.boardroom.filter(x => !b[x.id] || b[x.id].rating < 1);
    const pick = (pool.length ? pool : C.boardroom)[Math.floor(Math.random() * (pool.length || C.boardroom.length))];
    return boardroom(pick.id);
  }
  setTitle('Boardroom', true);
  const b = get().board;
  const nodes = [h('h2', null, 'Boardroom'), h('p', { class: 'muted' }, 'Answer aloud in 60 seconds. Reveal the model answer and the likely follow-up, then rate yourself.')];
  for (const r of ROLES) {
    const qs = C.boardroom.filter(x => x.role === r);
    if (!qs.length) continue;
    nodes.push(h('div', { class: 'section-label' }, `${r} · ${qs.length}`));
    qs.forEach(x => nodes.push(h('a', { class: `list-item${b[x.id] ? ' done' : ''}`, href: `#/boardroom/${x.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, x.q)), h('span', { class: 'li-meta' }, b[x.id] ? ['Missed', 'Partly', 'Nailed'][b[x.id].rating * 2] : '1 min'))));
  }
  mount(...nodes);
}

function boardroomCard(x, onRated) {
  const prev = get().board[x.id];
  let left = 60, timerId = null;
  const timer = h('div', { class: 'timer', 'aria-live': 'off' }, '1:00');
  const ta = h('textarea', { 'aria-label': 'Your answer (optional)', placeholder: 'Optional: dictate or type your answer.', autocapitalize: 'sentences', spellcheck: 'true' });
  if (prev?.answer) ta.value = prev.answer;
  const hidden = h('div', { class: 'hidden' });
  const startBtn = h('button', { class: 'btn primary', onclick: () => {
    if (timerId) return;
    startBtn.disabled = true;
    timerId = setInterval(() => {
      left--; timer.textContent = `0:${String(Math.max(0, left)).padStart(2, '0')}`;
      if (left <= 10) timer.classList.add('low');
      if (left <= 0) { clearInterval(timerId); timer.textContent = 'Time'; }
    }, 1000);
  } }, 'Start 60 seconds');
  const revealBtn = h('button', { class: 'btn', onclick: () => {
    clearInterval(timerId);
    hidden.classList.remove('hidden'); revealBtn.disabled = true;
  } }, 'Reveal model answer');
  const rateBtn = (label, val) => h('button', { class: 'btn', onclick: (e) => {
    get().board[x.id] = { answer: ta.value, rating: val, at: new Date().toISOString() }; save();
    [...e.target.parentNode.children].forEach(b => b.classList.remove('primary')); e.target.classList.add('primary');
    onRated && onRated(val);
  } }, label);
  hidden.append(h('h3', null, 'Model answer'), h('div', { class: 'card' }, rich(x.model)), cites(x.cite, x.tag),
    h('h3', null, 'Likely follow-up'), h('div', { class: 'card' }, h('p', null, h('strong', null, x.followup.q)), rich(x.followup.a)),
    h('h3', null, 'Rate yourself'), h('div', { class: 'btnrow' }, rateBtn('Missed', 0), rateBtn('Partly', 0.5), rateBtn('Nailed it', 1)));
  return h('div', null, h('div', null, h('span', { class: 'chip' }, x.role), x.fictional ? fictionLabel() : null), h('p', { class: 'q' }, x.q), timer,
    h('div', { class: 'btnrow' }, startBtn, revealBtn), ta, hidden);
}

export function boardroom(id) {
  const x = C.boardroom.find(b => b.id === id);
  setTitle('Boardroom', true);
  if (!x) { mount(h('p', null, 'Question not found.')); return; }
  const i = C.boardroom.indexOf(x);
  const next = C.boardroom[i + 1];
  mount(boardroomCard(x), h('div', { class: 'btnrow' }, h('a', { class: 'btn', href: '#/boardroom' }, 'All questions'), next ? h('a', { class: 'btn primary', href: `#/boardroom/${next.id}` }, 'Next question ›') : null));
}

export function boardroomSession(refs, ctx) {
  setTitle(ctx.block.title, true);
  let i = 0;
  const box = h('div');
  const step = () => {
    if (i >= refs.length) { ctx.onComplete(); box.replaceChildren(h('div', { class: 'card' }, h('h3', null, 'Boardroom set complete')), ctx.finish()); return; }
    const x = C.boardroom.find(b => b.id === refs[i]);
    const nextBtn = h('button', { class: 'btn primary', onclick: () => { i++; step(); window.scrollTo(0, 0); } }, i + 1 < refs.length ? 'Next question ›' : 'Finish');
    box.replaceChildren(h('div', { class: 'muted small' }, `Question ${i + 1} of ${refs.length}`), boardroomCard(x), h('div', { class: 'btnrow' }, nextBtn));
  };
  mount(h('h2', null, ctx.block.title), box);
  step();
}

// ---------------------------------------------------------------- Tests
export function testList() {
  setTitle('Tests and quizzes', true);
  const t = get().tests;
  mount(h('h2', null, 'Tests and quizzes'), h('p', { class: 'muted' }, 'Pass mark 80%. Wrong answers go into the flashcard queue.'),
    ...C.tests.map(x => {
      const last = t[x.id]?.[t[x.id].length - 1];
      return h('a', { class: `list-item${last && last.pct >= 0.8 ? ' done' : ''}`, href: `#/test/${x.id}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, x.title), h('span', { class: 'li-sub' }, `${x.count || questionsOf(x).length} questions${x.labs ? ' + 2 drafts' : ''} · ${x.minutes} min`)), h('span', { class: 'li-meta' }, last ? `${Math.round(last.pct * 100)}%` : ''));
    }));
}

function questionsOf(t) { const sets = t.sets || [t.set]; return C.questions.filter(q => sets.includes(q.set)); }

export function test(id, ctx = null) {
  const t = C.tests.find(x => x.id === id);
  setTitle(t ? t.title : 'Test', true);
  if (!t) { mount(h('p', null, 'Test not found.')); return; }
  const qs = shuffle(questionsOf(t));
  const intro = h('div', null, h('h2', null, t.title), h('p', { class: 'muted' }, `${qs.length} questions · about ${t.minutes} min · pass mark 80%`), t.intro ? h('div', { class: 'prose' }, rich(t.intro)) : null);
  if (t.labs) {
    const labsBox = h('div', { class: 'card' }, h('h3', null, 'Part 1: mark up two new fictional drafts'), h('p', null, 'Complete both review labs, then return here for Part 2.'),
      ...t.labs.map(lid => { const l = C.labs.find(x => x.id === lid); const r = get().labs[lid]; return h('a', { class: `list-item${r ? ' done' : ''}`, href: `#/lab/${lid}` }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, l ? l.title : lid)), h('span', { class: 'li-meta' }, r ? `${Math.round((r.best || 0) * 100)}%` : '')); }));
    intro.append(labsBox, h('h3', null, 'Part 2: 20 questions'));
  }
  const startBtn = h('button', { class: 'btn primary big', onclick: () => run() }, 'Start');
  mount(intro, startBtn);

  function run() {
    let i = 0; const results = [];
    const box = h('div');
    const step = () => {
      if (i >= qs.length) return end();
      const q = qs[i];
      const nextBtn = h('button', { class: 'btn primary hidden', onclick: () => { i++; step(); window.scrollTo(0, 0); } }, i + 1 < qs.length ? 'Next ›' : 'See result');
      box.replaceChildren(h('div', { class: 'progressbar' }, bar((i) / qs.length)), mcq(q, (ok, pick) => { results.push({ q, ok, pick }); recordAnswer(q.id, ok, pick); nextBtn.classList.remove('hidden'); }, { number: `Question ${i + 1} of ${qs.length}${q.topic ? ' · ' + topicName(q.topic) : ''}` }), h('div', { class: 'btnrow' }, nextBtn));
      setKeys((e) => { if (e.key === 'ArrowRight' && !nextBtn.classList.contains('hidden')) { nextBtn.click(); return true; } return false; });
    };
    const end = () => {
      setKeys(null);
      const right = results.filter(r => r.ok).length;
      const pct = right / results.length;
      recordTest(t.id, { score: right, total: results.length, pct, wrong: results.filter(r => !r.ok).map(r => r.q.id) });
      if (ctx) ctx.onComplete();
      const wrong = results.filter(r => !r.ok);
      let labLine = null;
      if (t.labs) {
        const labScores = t.labs.map(l => get().labs[l]?.best ?? 0);
        const labAvg = labScores.reduce((a, b) => a + b, 0) / labScores.length;
        const overall = 0.5 * labAvg + 0.5 * pct;
        labLine = h('p', null, `Drafts: ${Math.round(labAvg * 100)}% · Questions: ${Math.round(pct * 100)}% · Overall: `, h('strong', null, `${Math.round(overall * 100)}% — ${overall >= 0.8 ? 'pass' : 'below the 80% pass mark'}`));
      }
      box.replaceChildren(
        h('div', { class: `card` }, h('div', { class: 'score' }, `${right} / ${results.length} · ${Math.round(pct * 100)}%`), h('p', null, pct >= 0.8 ? 'Pass (80% or more).' : 'Below the 80% pass mark. Review the explanations below; the wrong answers are now in your flashcard queue.'), labLine),
        wrong.length ? h('h3', null, 'Review your wrong answers') : null,
        ...wrong.map(r => h('div', { class: 'card' }, h('p', { class: 'q' }, rich(r.q.q)), h('p', null, h('strong', null, 'Your answer: '), r.q.options[r.pick].t, h('span', { class: 'why' }, r.q.options[r.pick].why || '')), h('p', null, h('strong', null, 'Correct: '), r.q.options[r.q.answer].t, h('span', { class: 'why' }, r.q.options[r.q.answer].why || '')), cites(r.q.cite, r.q.tag))),
        ctx ? ctx.finish() : h('div', { class: 'btnrow' }, h('a', { class: 'btn primary', href: '#/tests' }, 'All tests'), h('a', { class: 'btn', href: '#/readiness' }, 'Readiness')));
    };
    mount(h('h2', null, t.title), box);
    step();
  }
}

function bar(f) { const s = h('span'); s.style.width = `${Math.round(f * 100)}%`; return s; }

// ---------------------------------------------------------------- Topic and revision
export function topic(id) {
  const t = C.topics.find(x => x.id === id);
  setTitle(t ? t.name : 'Topic', true);
  if (!t) { mount(h('p', null, 'Topic not found.')); return; }
  const lessons = Object.values(C.blocks).filter(b => b.topic === id);
  const item = (href, title, meta) => h('a', { class: 'list-item', href }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, title)), meta !== undefined ? h('span', { class: 'li-meta' }, String(meta)) : null);
  mount(h('h2', null, t.name),
    item(`#/revision?topic=${id}`, 'Five questions on this topic', C.questions.filter(q => q.topic === id).length),
    item(`#/drills?topic=${id}`, 'Clause drills', C.drills.filter(d => d.topic === id).length),
    item(`#/cards?topic=${id}`, 'Flashcards', allCards().filter(c => c.topic === id).length),
    t.part === 'A' ? item(`#/clauses?topic=${id}`, 'Clauses for this topic') : C.deliverables.some(d => d.id === id) ? item(`#/deliverable/${id}`, 'Deliverable lesson') : item('#/deliverables', 'Deliverable map'),
    lessons.length ? h('div', { class: 'section-label' }, 'Lessons') : null, ...lessons.map(blockItem));
}

export function revision(q = {}, ctx = null) {
  setTitle(ctx ? ctx.block.title : 'Revision', true);
  const s = get().answers;
  let topics = q.topic ? [q.topic] : weakest('A', 5).map(t => t.id);
  const limit = q.topic ? 5 : (+q.limit || 6);
  let pool = [...C.questions.filter(x => (q.topic || (x.part || 'A') === 'A') && x.set !== 'diag'), ...C.drills.map(drillAsMcq)].filter(x => topics.includes(x.topic));
  pool = shuffle(pool).sort((a, b) => (s[a.id]?.ok ? 1 : 0) - (s[b.id]?.ok ? 1 : 0)).slice(0, limit);
  if (!pool.length && !q.topic) pool = shuffle(C.questions.filter(x => (x.part || 'A') === 'A')).slice(0, limit);
  runQuestions(pool, { title: ctx ? ctx.block.title : `Revision: ${q.topic ? topicName(q.topic) : 'weakest law topics'}`, ctx, kindLabel: false });
}

// ---------------------------------------------------------------- Common mistakes
export function mistakes(ctx = null) {
  setTitle('Common mistakes', true);
  mount(h('h2', null, 'Common mistakes'), h('p', { class: 'muted' }, `${C.mistakes.length} positions people get wrong, including GDPR habits that mislead in India.`),
    ...C.mistakes.map((m, i) => h('div', { class: 'card' },
      h('div', { class: 'muted small' }, `${i + 1}${m.gdpr ? ' · GDPR habit' : ''}`),
      h('p', null, h('strong', null, 'Wrong: '), m.wrong),
      h('p', null, h('strong', null, 'Correct: '), rich(m.right)),
      cites(m.cite, m.tag))),
    ctx ? ctx.finish() : null);
  if (ctx) ctx.onComplete();
}
