'use strict';
/* Training: sucht echte Stellungen, in denen eine bestimmte Technik weiterhilft, und lässt sie üben. */

// ================= Techniken erkennen =================
// Eine Stellung besteht aus g (gesetzte Zahlen) und c (Set der Notizen je Feld).
// Ein Treffer: { t: Technik, key: [Felder], d: [Zahlen], el: [[Feld, Zahl], …], unit?: Einheit }
const rowOf = (i) => Math.floor(i / 9), colOf = (i) => i % 9;
const boxOf = (i) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
const LINES = { row: UNITS.slice(0, 9), col: UNITS.slice(9, 18) }, BOXES = UNITS.slice(18);
const SEES = PEERS.map((p) => { const a = new Array(81).fill(false); p.forEach((j) => (a[j] = true)); return a; });
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9], CELLS = [...Array(81).keys()];

function combos(a, k) {
  if (!k) return [[]];
  const out = [];
  a.forEach((x, n) => combos(a.slice(n + 1), k - 1).forEach((r) => out.push([x, ...r])));
  return out;
}
const common = (c, a, b, d, not) => CELLS.filter((i) => SEES[i][a] && SEES[i][b] && c[i].has(d) && !not.includes(i)).map((i) => [i, d]);

function nakedSets(t, k) {
  return (c) => {
    const hits = [];
    for (const unit of UNITS) for (const key of combos(unit.filter((i) => c[i].size >= 2 && c[i].size <= k), k)) {
      const d = [...new Set(key.flatMap((i) => [...c[i]]))].sort();
      if (d.length !== k) continue;
      const el = unit.filter((i) => !key.includes(i)).flatMap((i) => d.filter((x) => c[i].has(x)).map((x) => [i, x]));
      if (el.length) hits.push({ t, key, d, el, unit });
    }
    return hits;
  };
}
function hiddenPairs(c) {
  const hits = [];
  for (const unit of UNITS) for (const d of combos(DIGITS.filter((x) => unit.filter((i) => c[i].has(x)).length === 2), 2)) {
    const key = unit.filter((i) => c[i].has(d[0]) || c[i].has(d[1]));
    if (key.length !== 2) continue;
    const el = key.flatMap((i) => [...c[i]].filter((x) => !d.includes(x)).map((x) => [i, x]));
    if (el.length) hits.push({ t: 'hiddenpair', key, d, el, unit });
  }
  return hits;
}
function pointing(c) {
  const hits = [];
  for (const box of BOXES) for (const x of DIGITS) {
    const key = box.filter((i) => c[i].has(x));
    if (key.length < 2) continue;
    for (const unit of [LINES.row[rowOf(key[0])], LINES.col[colOf(key[0])]]) if (key.every((i) => unit.includes(i))) {
      const el = unit.filter((i) => !box.includes(i) && c[i].has(x)).map((i) => [i, x]);
      if (el.length) hits.push({ t: 'pointing', key, d: [x], el, unit, box });
    }
  }
  return hits;
}
function claiming(c) {
  const hits = [];
  for (const unit of [...LINES.row, ...LINES.col]) for (const x of DIGITS) {
    const key = unit.filter((i) => c[i].has(x));
    if (key.length < 2 || !key.every((i) => boxOf(i) === boxOf(key[0]))) continue;
    const box = BOXES[boxOf(key[0])], el = box.filter((i) => !unit.includes(i) && c[i].has(x)).map((i) => [i, x]);
    if (el.length) hits.push({ t: 'claiming', key, d: [x], el, unit, box });
  }
  return hits;
}
// Zwei Linien, in denen die Zahl nur je zwei Plätze hat: X-Wing (beide Querlinien gleich) oder Hochhaus (eine gleich)
function twoLines(t) {
  return (c) => {
    const hits = [];
    for (const x of DIGITS) for (const line of ['row', 'col']) {
      const cross = line === 'row' ? colOf : rowOf, other = line === 'row' ? 'col' : 'row';
      const pairs = LINES[line].map((u) => u.filter((i) => c[i].has(x))).filter((w) => w.length === 2);
      for (const [a, b] of combos(pairs, 2)) {
        const same = [0, 1].map((n) => cross(a[n]) === cross(b[n]));
        if (t === 'xwing') {
          if (!same[0] || !same[1]) continue;
          const key = [...a, ...b];
          const el = a.flatMap((q) => LINES[other][cross(q)].filter((i) => !key.includes(i) && c[i].has(x)).map((i) => [i, x]));
          if (el.length) hits.push({ t, key, d: [x], el, line });
        } else {
          if (same[0] && same[1]) continue;
          for (const m of [0, 1]) for (const n of [0, 1]) if (cross(a[m]) === cross(b[n])) {
            const key = [a[m], b[n], a[1 - m], b[1 - n]]; // erst das gemeinsame Paar, dann die freien Enden
            const el = common(c, key[2], key[3], x, key);
            if (el.length) hits.push({ t, key, d: [x], el, line });
          }
        }
      }
    }
    return hits;
  };
}
function xyWings(c) {
  const hits = [], two = CELLS.filter((i) => c[i].size === 2);
  for (const a of two) for (const [b, e] of combos(two.filter((i) => SEES[a][i]), 2)) {
    const [x, y] = [...c[a]];
    const z = [...c[b]].find((v) => v !== x && v !== y);
    if (!z || !c[e].has(z)) continue;
    const vb = [...c[b]].find((v) => v !== z), ve = [...c[e]].find((v) => v !== z);
    if (vb === ve || !c[a].has(vb) || !c[a].has(ve)) continue;
    const el = common(c, b, e, z, [a, b, e]);
    if (el.length) hits.push({ t: 'xywing', key: [a, b, e], d: [vb, ve, z], el });
  }
  return hits;
}
// Kette über Zweier-Felder: Ist der Anfang nicht z, folgt Schritt für Schritt, dass das Ende z ist.
function xyChains(c) {
  const hits = [], two = CELLS.filter((i) => c[i].size === 2);
  const other = (i, x) => { for (const v of c[i]) if (v !== x) return v; };
  for (const s of two) for (const z of c[s]) {
    const first = { i: s, v: other(s, z), prev: null, n: 1 }, seen = new Set([s * 10 + first.v]), queue = [first];
    for (let q = 0; q < queue.length; q++) {
      const cur = queue[q];
      for (const j of two) {
        if (!SEES[cur.i][j] || !c[j].has(cur.v)) continue;
        const v = other(j, cur.v), id = j * 10 + v;
        if (seen.has(id)) continue;
        seen.add(id);
        const node = { i: j, v, prev: cur, n: cur.n + 1 };
        queue.push(node);
        if (v !== z || node.n < 4 || j === s) continue;
        const key = [], vals = [];
        for (let k = node; k; k = k.prev) { key.unshift(k.i); vals.unshift(k.v); }
        if (new Set(key).size !== key.length) continue; // Kette läuft über sich selbst: unübersichtlich
        const el = common(c, s, j, z, key);
        if (el.length) hits.push({ t: 'xychain', key, d: [z], vals, el });
      }
    }
  }
  return hits;
}

// Reihenfolge = Schwierigkeit; nr = Nummer auf der Strategien-Seite
const TECHS = [
  { id: 'nakedpair',  nr: 5,  name: 'Zwillinge',               level: 'Schwer',  find: nakedSets('nakedpair', 2) },
  { id: 'pointing',   nr: 6,  name: 'Block zeigt auf Zeile',   level: 'Schwer',  find: pointing },
  { id: 'claiming',   nr: 8,  name: 'Zeile zeigt auf Block',   level: 'Schwer',  find: claiming },
  { id: 'hiddenpair', nr: 9,  name: 'Versteckte Zwillinge',    level: 'Schwer',  find: hiddenPairs },
  { id: 'triple',     nr: 10, name: 'Drillinge',               level: 'Schwer',  find: nakedSets('triple', 3) },
  { id: 'xwing',      nr: 7,  name: 'Das Rechteck (X‑Wing)',   level: 'Experte', find: twoLines('xwing') },
  { id: 'skyscraper', nr: 11, name: 'Das Hochhaus',            level: 'Experte', find: twoLines('skyscraper') },
  { id: 'xywing',     nr: 12, name: 'Drei Felder (XY‑Wing)',   level: 'Experte', find: xyWings },
  { id: 'xychain',    nr: 13, name: 'Die Kette (XY‑Kette)',    level: 'Experte', find: xyChains },
];
const techById = (id) => TECHS.find((t) => t.id === id);

// Setzt alle Felder, die sich mit den einfachen Techniken 1–3 ergeben.
function fillSingles(g, c) {
  const put = (i, d) => { g[i] = d; c[i].clear(); PEERS[i].forEach((j) => c[j].delete(d)); };
  for (let again = true; again;) {
    again = false;
    for (const i of CELLS) if (!g[i] && c[i].size === 1) { put(i, [...c[i]][0]); again = true; }
    for (const u of UNITS) for (const d of DIGITS) {
      const w = u.filter((i) => c[i].has(d));
      if (w.length === 1) { put(w[0], d); again = true; }
    }
  }
}

// Sucht eine Stellung, in der alles Leichtere ausgeschöpft ist und Technik id weiterhilft.
function findExercise(id, rnd) {
  const pos = TECHS.findIndex((t) => t.id === id), target = TECHS[pos];
  for (let n = 0; n < 500; n++) {
    const { puzzle, solution } = generate(n % 3 ? 'experte' : 'schwer', rnd);
    const g = puzzle.slice(), c = CELLS.map((i) => new Set(g[i] ? [] : DIGITS.filter((d) => cands(g, i) & (1 << d))));
    for (;;) {
      fillSingles(g, c);
      let hits = [];
      for (let k = 0; k < pos && !hits.length; k++) hits = TECHS[k].find(c);
      if (!hits.length) {
        hits = target.find(c);
        const main = hits.slice().sort((a, b) => a.key.length - b.key.length)[0];
        if (main && main.key.length <= 5) return { id, puzzle, solution, g, c, hits, main };
        for (let k = pos + 1; k < TECHS.length && !hits.length; k++) hits = TECHS[k].find(c);
      }
      if (!hits.length) break;
      hits[0].el.forEach(([i, d]) => c[i].delete(d));
    }
  }
  return null;
}

// ================= Erklärungen =================
const BOX_NAMES = ['links oben', 'oben in der Mitte', 'rechts oben', 'links in der Mitte', 'ganz in der Mitte', 'rechts in der Mitte', 'links unten', 'unten in der Mitte', 'rechts unten'];
function unitText(u) {
  const n = UNITS.indexOf(u);
  return n < 9 ? `in Zeile ${n + 1}` : n < 18 ? `in Spalte ${n - 8}` : `im Block ${BOX_NAMES[n - 18]}`;
}
const letter = (n) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[n];
function listDigits(d) { return d.length < 2 ? String(d[0]) : d.slice(0, -1).join(', ') + ' und ' + d[d.length - 1]; }

function hintText(h) {
  switch (h.t) {
    case 'nakedpair': case 'hiddenpair': return `Suchen Sie ${unitText(h.unit)}.`;
    case 'triple': return `Suchen Sie ${unitText(h.unit)}.`;
    case 'pointing': case 'claiming': return `Achten Sie auf die ${h.d[0]} ${unitText(h.box)}.`;
    case 'xwing': case 'skyscraper': return `Achten Sie auf die ${h.d[0]} und suchen Sie zwei ${h.line === 'row' ? 'Zeilen' : 'Spalten'}, in denen sie nur je zwei Plätze hat.`;
    case 'xywing': return `Feld A liegt ${unitText(LINES.row[rowOf(h.key[0])])} und enthält ${listDigits([...h.d.slice(0, 2)].sort())}.`;
    default: return `Die Kette hat ${h.key.length} Felder und beginnt ${unitText(LINES.row[rowOf(h.key[0])])}. Gestrichen wird eine ${h.d[0]}.`;
  }
}
function explain(h) {
  const x = h.d[0], where = h.unit && unitText(h.unit);
  const gone = 'Die roten Notizen fallen weg.';
  switch (h.t) {
    case 'nakedpair': return `Die beiden grünen Felder ${where} enthalten nur ${listDigits(h.d)}. Diese Zahlen sind damit dort vergeben. ${gone}`;
    case 'triple': return `Die drei grünen Felder ${where} enthalten zusammen nur ${listDigits(h.d)}. Diese Zahlen sind damit dort vergeben. ${gone}`;
    case 'hiddenpair': return `Die Zahlen ${listDigits(h.d)} passen ${where} nur in die beiden grünen Felder. Für andere Zahlen ist dort kein Platz mehr. ${gone}`;
    case 'pointing': return `Die ${x} passt ${unitText(h.box)} nur in die grünen Felder, und die liegen alle ${where}. Außerhalb des Blocks kann dort also keine ${x} mehr stehen. ${gone}`;
    case 'claiming': return `Die ${x} passt ${where} nur in die grünen Felder, und die liegen alle ${unitText(h.box)}. In den übrigen Feldern des Blocks kann also keine ${x} stehen. ${gone}`;
    case 'xwing': {
      const [a, b] = h.line === 'row' ? ['Zeilen', 'Spalten'] : ['Spalten', 'Zeilen'];
      return `Die ${x} hat in zwei ${a} nur je zwei Plätze (grün), und die liegen in denselben zwei ${b}. Damit ist die ${x} in beiden ${b} vergeben. ${gone}`;
    }
    case 'skyscraper': {
      const [a, b] = h.line === 'row' ? ['Zeilen', 'Spalte'] : ['Spalten', 'Zeile'];
      return `Die ${x} hat in zwei ${a} nur je zwei Plätze (grün). A und B liegen in derselben ${b}, dort kann nur eine ${x} stehen. Also ist mindestens C oder D eine ${x}. Wo beide hinwirken, fällt sie weg.`;
    }
    case 'xywing': return `Ist A eine ${h.d[0]}, wird B zur ${h.d[2]}. Ist A eine ${h.d[1]}, wird C zur ${h.d[2]}. Eine ${h.d[2]} steht also sicher in B oder C. Wo beide hinwirken, fällt sie weg.`;
    default: {
      const steps = h.key.map((_, n) => `${letter(n)} = ${h.vals[n]}`).join(', also ');
      return `Ist A keine ${x}, dann ist ${steps}. Die ${x} steht also sicher am Anfang (A) oder am Ende (${letter(h.key.length - 1)}). Wo beide hinwirken, fällt sie weg.`;
    }
  }
}

// ================= Oberfläche =================
let X = null, trCells = [], trNums = []; // X = laufende Übung

function renderTraining() {
  const list = $('#techList'); list.innerHTML = '';
  TECHS.slice().sort((a, b) => a.nr - b.nr).forEach((t) => {
    const s = (D.training || {})[t.id];
    const b = el('button', 'btn help-link'), txt = el('span');
    txt.append(el('b', null, `${t.nr}. ${t.name}`), el('small', null, s ? `${t.level} · ${s.n}-mal gelöst, davon ${s.solo} ohne Tipp` : t.level));
    b.append(el('span', 'hl-icon', s && s.solo ? '✅' : '⬜'), txt);
    b.addEventListener('click', () => startExercise(t.id));
    list.appendChild(b);
  });
}

function startExercise(id) {
  const mixed = id === 'mixed';
  const real = mixed ? TECHS[Math.floor(Math.random() * TECHS.length)].id : id;
  const ex = findExercise(real, mulberry32((Math.random() * 2 ** 32) >>> 0));
  if (!ex) { flashMsg('Keine Übung gefunden, bitte noch einmal versuchen'); return; }
  // Im gemischten Modus zählt jede Technik, die hier funktioniert.
  if (mixed) ex.hits = TECHS.flatMap((t) => t.find(ex.c));
  X = { ...ex, mixed, digit: 0, twos: false, help: 0, done: null, wrong: -1 };
  buildTrainBoard();
  trMessage(mixed ? 'Welche Technik hilft hier weiter? Finden Sie eine Notiz, die gestrichen werden kann.' : 'Finden Sie eine Notiz, die sich mit dieser Technik streichen lässt.');
  show('exercise');
  renderExercise();
}

function buildTrainBoard() {
  const board = $('#trainBoard'), pad = $('#trainPad');
  board.innerHTML = ''; pad.innerHTML = ''; trCells = []; trNums = [];
  CELLS.forEach((i) => {
    const c = el('div', 'cell'); c.setAttribute('role', 'gridcell');
    c.addEventListener('click', () => strike(i));
    board.appendChild(c); trCells.push(c);
  });
  DIGITS.forEach((d) => {
    const b = el('button', 'btn num'); b.append(el('span', null, String(d)));
    b.addEventListener('click', () => { if (X.done) return; X.digit = X.digit === d ? 0 : d; X.wrong = -1; renderExercise(); });
    pad.appendChild(b); trNums[d] = b;
  });
}

function trMessage(text, cls) { const m = $('#trainMsg'); m.textContent = text; m.className = 'train-msg' + (cls ? ' ' + cls : ''); }

function renderExercise() {
  const h = X.done || (X.help >= 2 ? X.main : null);
  const lettered = h && ['skyscraper', 'xywing', 'xychain'].includes(h.t);
  const out = new Set(X.done ? X.done.el.map(([i, d]) => i * 10 + d) : []);
  $('#trainTitle').textContent = X.mixed ? 'Gemischt' : techById(X.id).name;
  CELLS.forEach((i) => {
    const c = trCells[i], v = X.g[i];
    c.className = 'cell'; c.textContent = '';
    if (v) {
      c.textContent = v; c.classList.add('given');
      if (X.digit === v) c.classList.add('peer');
      return;
    }
    if (X.digit && X.c[i].has(X.digit)) c.classList.add('same');
    if (X.twos && X.c[i].size === 2) c.classList.add('two');
    if (i === X.wrong) c.classList.add('error');
    if (h && h.key.includes(i)) c.classList.add('key');
    if (X.done && X.done.el.some(([j]) => j === i)) c.classList.add(h.key.includes(i) ? 'key' : 'out');
    const n = el('div', 'notes');
    DIGITS.forEach((d) => {
      const has = X.c[i].has(d);
      n.appendChild(el('span', !has ? null : out.has(i * 10 + d) ? 'del' : d === X.digit ? 'hit' : null, has ? String(d) : ''));
    });
    c.appendChild(n);
    if (lettered && h.key.includes(i)) c.appendChild(el('span', 'step', letter(h.key.indexOf(i))));
  });
  DIGITS.forEach((d) => trNums[d].classList.toggle('on', X.digit === d));
  $('#btnTwos').classList.toggle('on', X.twos);
  $('#trainHintLabel').textContent = ['Tipp', 'Noch ein Tipp', 'Auflösen'][Math.min(X.help, 2)];
  $('#trainWork').classList.toggle('hidden', !!X.done);
  $('#trainDone').classList.toggle('hidden', !X.done);
}

function strike(i) {
  if (X.done || X.g[i]) return;
  if (!X.digit) { trMessage('Wählen Sie zuerst unten die Zahl, die Sie streichen möchten.'); return; }
  if (!X.c[i].has(X.digit)) { trMessage(`In diesem Feld gibt es keine Notiz ${X.digit}.`); return; }
  const d = X.digit;
  const found = X.hits.filter((h) => h.el.some(([j, x]) => j === i && x === d)).sort((a, b) => a.key.length - b.key.length);
  if (!found.length) {
    X.wrong = i; tone([220], 0.18); renderExercise();
    trMessage(X.mixed ? `Diese ${d} lässt sich mit den Übungstechniken nicht streichen. Versuchen Sie es weiter – Fehler kosten hier nichts.`
      : `Diese ${d} lässt sich mit dieser Technik nicht streichen. Versuchen Sie es weiter – Fehler kosten hier nichts.`, 'bad');
    return;
  }
  const h = found[0], solo = X.help === 0;
  D.training = D.training || {};
  const s = (D.training[h.t] = D.training[h.t] || { n: 0, solo: 0 });
  s.n++; if (solo) s.solo++;
  save();
  tone([523, 659, 784], 0.15, 0.08);
  finishExercise(h, `Richtig! ${X.mixed ? `Das ist „${techById(h.t).name}“. ` : ''}`);
}

function finishExercise(h, lead) {
  X.done = h; X.digit = 0; X.twos = false; X.wrong = -1;
  renderExercise();
  trMessage(lead + explain(h), 'good');
}

function trainHint() {
  if (X.done) return;
  const h = X.main;
  X.help++;
  if (X.help === 1) trMessage((X.mixed ? `Technik: „${techById(h.t).name}“. ` : '') + hintText(h));
  else if (X.help === 2) trMessage('Die entscheidenden Felder sind jetzt grün. Welche Notiz fällt dadurch weg?');
  else { finishExercise(h, 'Auflösung: '); return; }
  renderExercise();
}

const stratSection = (nr) => [...document.querySelectorAll('.strat')].find((s) => s.querySelector('h3').textContent.startsWith(nr + '.'));
function explainTechnique() {
  if (X.mixed && !X.done && !X.help) { trMessage('Im gemischten Modus verrät erst der Tipp, um welche Technik es geht.'); return; }
  const copy = stratSection(techById((X.done || X.main).t).nr).cloneNode(true);
  copy.querySelectorAll('button').forEach((b) => b.remove());
  modal(`<div class="strat-copy">${copy.innerHTML}</div>`, [{ t: 'Weiter üben', primary: true }]);
}

function initTraining() {
  history.scrollRestoration = 'manual'; // sonst überschreibt der Browser den Sprung zur gelesenen Technik
  $('#btnTraining').addEventListener('click', () => { renderTraining(); show('training'); });
  $('#btnMixed').addEventListener('click', () => startExercise('mixed'));
  $('#btnTwos').addEventListener('click', () => { X.twos = !X.twos; renderExercise(); });
  $('#btnTrainHint').addEventListener('click', trainHint);
  document.querySelectorAll('[data-explain]').forEach((b) => b.addEventListener('click', explainTechnique));
  $('#btnTrainNext').addEventListener('click', () => startExercise(X.mixed ? 'mixed' : X.id));
  // Zurück aus der Übung: Liste mit neuem Stand zeigen bzw. wieder zur gelesenen Technik springen
  window.addEventListener('popstate', () => {
    if ($('#training').classList.contains('active')) renderTraining();
    else if (X && !X.mixed && $('#strategies').classList.contains('active')) stratSection(techById(X.id).nr).scrollIntoView();
  });
  TECHS.forEach((t) => {
    const b = el('button', 'btn practice', '🎓 Diese Technik üben');
    b.addEventListener('click', () => startExercise(t.id));
    stratSection(t.nr).appendChild(b);
  });
}
initTraining();
