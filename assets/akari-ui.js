/*
 * Daily Akari — 棋盘交互与进度。
 * 规则与生成由 akari.js 提供，这里只负责绘制、操作与保存。
 */

import {
  LAMP,
  EMPTY,
  UNKNOWN,
  isWhite,
  hintOf,
  buildIndex,
  solve,
  dailyPuzzle,
  DIFFICULTIES,
  todayString,
} from './akari.js';
import { createArchive } from './akari-archive.js';

// 玩家自己标记的“不放置”
const MARK = EMPTY;

// 手机上点按的含义，按按钮循环切换
const TAP_MODES = ['lamp', 'mark'];
const TAP_LABEL = { lamp: '点击：灯', mark: '点击：×' };

const LEVEL_LABEL = {
  easy: '简单 7×7',
  normal: '普通 9×9',
  hard: '困难 10×10',
};

const STORE_PREFIX = 'akari:v1:';

const el = {
  board: document.getElementById('board'),
  levels: document.getElementById('levels'),
  date: document.getElementById('date'),
  prevDay: document.getElementById('prev-day'),
  nextDay: document.getElementById('next-day'),
  today: document.getElementById('today'),
  archive: document.getElementById('archive'),
  archiveOpen: document.getElementById('archive-open'),
  lamps: document.getElementById('lamps'),
  timer: document.getElementById('timer'),
  state: document.getElementById('state'),
  mode: document.getElementById('mode'),
  hint: document.getElementById('hint'),
  check: document.getElementById('check'),
  reset: document.getElementById('reset'),
  reveal: document.getElementById('reveal'),
  overlay: document.getElementById('overlay'),
  overlayTitle: document.getElementById('overlay-title'),
  overlayBody: document.getElementById('overlay-body'),
  overlayClose: document.getElementById('overlay-close'),
  busy: document.getElementById('busy'),
  seedline: document.getElementById('seedline'),
};



/** 当前正在玩的题目，切题时整体替换。 */
let game = null;
/** 棋盘格子元素，只切 class 不重建。 */
let cellEls = [];
/** 提示给出的格子。 */
let givenCells = new Set();
/** 检查错误标红的格子，下次操作时清掉。 */
let wrongCells = new Set();
/** 当前的点击模式。 */
let tapMode = 'lamp';
/** 上次选择的难度。 */
let lastDifficulty = 'normal';

// ------------------------------------------------------------------ 日付

const TODAY = todayString();

function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return todayString(dt);
}

/** 读取 #日期/难度，损坏时回到今天的普通难度。 */
/** 读取 URL 中的 #日期/难度，损坏时回落到今天的普通难度。 */
function readHash() {
  const raw = decodeURIComponent(location.hash.replace(/^#/, ''));
  const [date, level] = raw.split('/');
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(date || '') ? date : TODAY;
  const okLevel = DIFFICULTIES[level] ? level : 'normal';
  return { kind: 'daily', date: okDate > TODAY ? TODAY : okDate, difficulty: okLevel };
}

function writeHash(next) {
  if (location.hash !== next) history.replaceState(null, '', next);
  return next;
}

const dailyHash = (date, difficulty) => `#${date}/${difficulty}`;

// ------------------------------------------------------------------ 保存

const storeKey = (id) => `${STORE_PREFIX}${id}`;

function saveProgress() {
  if (!game) return;
  try {
    localStorage.setItem(
      storeKey(game.id),
      JSON.stringify({
        s: Array.from(game.state).join(''),
        ms: elapsedMs(),
        done: game.done,
        revealed: game.revealed,
        hints: game.hintsUsed,
        moves: game.moves || 0,
        given: Array.from(givenCells),
      }),
    );
  } catch {
    // 容量不足或隐私模式下忽略，不影响游玩
  }
}

function loadProgress(id, size) {
  try {
    const raw = localStorage.getItem(storeKey(id));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (typeof data.s !== 'string' || data.s.length !== size) return null;
    return data;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ 時間

function elapsedMs() {
  if (!game) return 0;
  return game.accumMs + (game.runningSince ? Date.now() - game.runningSince : 0);
}

function startTimer() {
  if (!game || game.done || game.revealed || game.runningSince) return;
  game.runningSince = Date.now();
}

function stopTimer() {
  if (!game || !game.runningSince) return;
  game.accumMs += Date.now() - game.runningSince;
  game.runningSince = null;
}

function formatTime(ms) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

setInterval(() => {
  if (game) el.timer.textContent = formatTime(elapsedMs());
}, 500);

// 切到后台时暂停计时
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopTimer();
    saveProgress();
  } else if (game && !game.done && !game.revealed && game.touched) {
    startTimer();
  }
});

// ------------------------------------------------------------------ 判定

/**
 * 计算每个格子被几盏灯照到。超过 1 盏说明灯互相照到了。
 */
function computeLit() {
  const { ix, state } = game;
  const lit = new Uint8Array(ix.w * ix.h);
  for (const i of ix.whites) {
    if (state[i] !== LAMP) continue;
    for (const j of ix.beams[i]) lit[j]++;
  }
  return { lit };
}

/** 当前盘面的完成度与状态信息。 */
function inspect(lit) {
  const { ix, state } = game;
  let lamps = 0;
  let unlit = 0;
  let clash = 0;
  for (const i of ix.whites) {
    if (state[i] === LAMP) {
      lamps++;
      if (lit[i] > 1) clash++;
    }
    if (lit[i] === 0) unlit++;
  }
  // 数字还没凑够不算错，只有超出才是错。
  let badHints = 0;
  let overHints = 0;
  for (const nb of ix.numbered) {
    let n = 0;
    for (const j of nb.adj) if (state[j] === LAMP) n++;
    if (n !== nb.hint) badHints++;
    if (n > nb.hint) overHints++;
  }
  return {
    lamps,
    unlit,
    clash,
    badHints,
    overHints,
    complete: unlit === 0 && clash === 0 && badHints === 0,
  };
}

// ------------------------------------------------------------------ 描画

function buildBoard() {
  const { puzzle } = game;
  el.board.style.gridTemplateColumns = `repeat(${puzzle.w}, var(--cell))`;
  el.board.replaceChildren();
  cellEls = new Array(puzzle.w * puzzle.h);

  for (let i = 0; i < puzzle.w * puzzle.h; i++) {
    const c = puzzle.cells[i];
    if (isWhite(c)) {
      const b = document.createElement('button');
      b.className = 'cell white';
      b.type = 'button';
      b.dataset.i = String(i);
      b.setAttribute('aria-label', `${(i % puzzle.w) + 1}列 ${Math.floor(i / puzzle.w) + 1}行`);
      cellEls[i] = b;
      el.board.appendChild(b);
    } else {
      const d = document.createElement('div');
      d.className = 'cell black';
      const hint = hintOf(c);
      if (hint !== null) d.textContent = String(hint);
      cellEls[i] = d;
      el.board.appendChild(d);
    }
  }
}

function paint() {
  const { ix, state } = game;
  const { lit } = computeLit();

  for (const i of ix.whites) {
    const node = cellEls[i];
    node.classList.toggle('lamp', state[i] === LAMP);
    node.classList.toggle('mark', state[i] === MARK);
    node.classList.toggle('lit', lit[i] > 0);
    node.classList.toggle('clash', state[i] === LAMP && lit[i] > 1);
    node.classList.toggle('given', givenCells.has(i));
    node.classList.toggle('wrong', wrongCells.has(i));
  }

  for (const nb of ix.numbered) {
    let n = 0;
    for (const j of nb.adj) if (state[j] === LAMP) n++;
    const node = cellEls[nb.index];
    node.classList.toggle('sat', n === nb.hint);
    node.classList.toggle('over', n > nb.hint);
  }

  const info = inspect(lit);
  el.lamps.textContent = `灯 ${info.lamps}`;
  el.timer.textContent = formatTime(elapsedMs());

  el.state.classList.remove('ok', 'ng');
  if (game.revealed) {
    el.state.textContent = '已看答案';
  } else if (game.done) {
    el.state.textContent = '已完成';
    el.state.classList.add('ok');
  } else if (info.clash > 0 || info.overHints > 0) {
    const parts = [];
    if (info.clash > 0) parts.push(`灯互相照到 ${info.clash}`);
    if (info.overHints > 0) parts.push(`数字超出 ${info.overHints}`);
    el.state.textContent = parts.join(' / ');
    el.state.classList.add('ng');
  } else {
    el.state.textContent = `未点亮 ${info.unlit}`;
  }

  el.board.classList.toggle('done', game.done || game.revealed);
  el.seedline.textContent = `${game.label} · 提示 ${game.hintsUsed}`;

  return info;
}

function showOverlay(title, body) {
  el.overlayTitle.textContent = title;
  el.overlayBody.textContent = body;
  el.overlay.classList.remove('hidden');
}

// ------------------------------------------------------------------ 操作

function afterEdit() {
  if (wrongCells.size) wrongCells.clear();
  game.touched = true;
  startTimer();
  const info = paint();
  if (info.complete && !game.done && !game.revealed) {
    game.done = true;
    stopTimer();
    paint();
    const hintNote = game.hintsUsed > 0 ? `\n提示 ${game.hintsUsed} 次` : '\n无提示';
    showOverlay('完成！', `${formatTime(elapsedMs())}${hintNote}`);
    reportProgress();
  }
  saveProgress();
}

function setCell(i, next) {
  if (!game || game.done || game.revealed) return;
  game.state[i] = next;
  game.moves = (game.moves || 0) + 1;
  givenCells.delete(i);
  afterEdit();
}

function toggleLamp(i) {
  setCell(i, game.state[i] === LAMP ? UNKNOWN : LAMP);
}

function toggleMark(i) {
  setCell(i, game.state[i] === MARK ? UNKNOWN : MARK);
}

/** 按一次（点击）：按当前点击模式处理 */
function tap(i) {
  if (tapMode === 'mark') toggleMark(i);
  else toggleLamp(i);
}

// 长按刚结束时的 click 丢弃，避免同一操作反应两次
let swallowClick = false;

// 点击（鼠标左键或键盘 Enter、空格）
el.board.addEventListener('click', (ev) => {
  const node = ev.target.closest('.cell.white');
  if (!node) return;
  if (swallowClick) {
    swallowClick = false;
    return;
  }
  const i = Number(node.dataset.i);
  tap(i);
});

// 右键打 ×，不弹出浏览器菜单
el.board.addEventListener('contextmenu', (ev) => {
  const node = ev.target.closest('.cell.white');
  if (!node) return;
  ev.preventDefault();
  toggleMark(Number(node.dataset.i));
});

// 手机长按也打 ×，长按后的 click 要丢弃
let pressTimer = null;
el.board.addEventListener('pointerdown', (ev) => {
  const node = ev.target.closest('.cell.white');
  if (!node || ev.pointerType === 'mouse') return;
  swallowClick = false;
  const i = Number(node.dataset.i);
  pressTimer = setTimeout(() => {
    pressTimer = null;
    swallowClick = true;
    // 长按打 ×；当前模式是 × 时长按改为放灯
    if (tapMode === 'mark') toggleLamp(i);
    else toggleMark(i);
  }, 450);
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
  el.board.addEventListener(type, () => {
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
    }
  });
}

// 键盘：方向键移动焦点，x 打 ×
el.board.addEventListener('keydown', (ev) => {
  const node = ev.target.closest('.cell.white');
  if (!node) return;
  const i = Number(node.dataset.i);
  if (ev.key === 'x' || ev.key === 'X') {
    ev.preventDefault();
    toggleMark(i);
    return;
  }
  const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[ev.key];
  if (!step) return;
  ev.preventDefault();
  const { w, h } = game.puzzle;
  let x = i % w;
  let y = Math.floor(i / w);
  for (let n = 0; n < Math.max(w, h); n++) {
    x += step[0];
    y += step[1];
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const node2 = cellEls[y * w + x];
    if (node2 && node2.classList.contains('white')) {
      node2.focus();
      return;
    }
  }
});

// ------------------------------------------------------------------ 道具

el.mode.addEventListener('click', () => {
  tapMode = TAP_MODES[(TAP_MODES.indexOf(tapMode) + 1) % TAP_MODES.length];
  el.mode.textContent = TAP_LABEL[tapMode];
  el.mode.dataset.mode = tapMode;
  el.mode.setAttribute('aria-pressed', String(tapMode !== 'lamp'));
});

function sayOk(text) {
  el.state.textContent = text;
  el.state.classList.remove('ng');
  el.state.classList.add('ok');
}

el.reset.addEventListener('click', () => {
  if (!game) return;
  game.state = new Int8Array(game.puzzle.w * game.puzzle.h);
  game.done = false;
  game.revealed = false;
  game.hintsUsed = 0;
  game.accumMs = 0;
  game.runningSince = null;
  game.touched = false;
  givenCells.clear();
  wrongCells.clear();
  el.overlay.classList.add('hidden');
  paint();
  saveProgress();
});

// 标出放错位置的灯，解唯一，答案之外的灯就是错的
el.check.addEventListener('click', () => {
  if (!game) return;
  wrongCells.clear();
  for (const i of game.ix.whites) {
    if (game.state[i] === LAMP && game.solution[i] !== LAMP) wrongCells.add(i);
  }
  paint();
  if (wrongCells.size === 0) {
    el.state.textContent = '到这里为止都正确';
    el.state.classList.remove('ng');
    el.state.classList.add('ok');
  }
});

// 提示：有放错的灯就灭掉一盏，否则点亮一盏正确的
el.hint.addEventListener('click', () => {
  if (!game || game.done || game.revealed) return;
  const wrong = game.ix.whites.filter((i) => game.state[i] === LAMP && game.solution[i] !== LAMP);
  if (wrong.length > 0) {
    const i = wrong[Math.floor(Math.random() * wrong.length)];
    game.state[i] = UNKNOWN;
    game.hintsUsed++;
    afterEdit();
    el.state.textContent = '已熄灭一盏放错的灯';
    el.state.classList.add('ng');
    return;
  }
  const missing = game.ix.whites.filter((i) => game.solution[i] === LAMP && game.state[i] !== LAMP);
  if (missing.length === 0) return;
  const i = missing[Math.floor(Math.random() * missing.length)];
  game.state[i] = LAMP;
  game.hintsUsed++;
  afterEdit();
  givenCells.add(i);
  paint();
  saveProgress();
});

el.reveal.addEventListener('click', () => {
  if (!game || game.revealed) return;
  if (!game.done && !confirm('将显示答案，本题不会记录为完成。')) return;
  stopTimer();
  game.revealed = true;
  game.state = Int8Array.from(game.solution);
  givenCells.clear();
  wrongCells.clear();
  paint();
  saveProgress();
  showOverlay('答案', '可以换日期选择其他题目。');
});

el.overlayClose.addEventListener('click', () => el.overlay.classList.add('hidden'));

// ------------------------------------------------------------------ 切换题目

function buildLevels() {
  el.levels.replaceChildren();
  for (const key of Object.keys(DIFFICULTIES)) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.dataset.level = key;
    b.textContent = LEVEL_LABEL[key] || key;
    // 切难度时保留当前日期
    b.addEventListener('click', () => load(game && game.date ? game.date : TODAY, key));
    el.levels.appendChild(b);
  }
}

function syncControls(date, difficulty) {
  // 日期最多选到今天
  el.date.value = date || TODAY;
  el.date.max = TODAY;
  el.nextDay.disabled = !date || date >= TODAY;
  el.prevDay.disabled = !date;
  el.today.disabled = date === TODAY;
  for (const b of el.levels.children) b.classList.toggle('on', b.dataset.level === difficulty);
}

/** 先画出界面再执行重活。rAF 不可靠时用定时器兜底。 */
function afterPaint(fn) {
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    fn();
  };
  requestAnimationFrame(() => requestAnimationFrame(run));
  setTimeout(run, 50);
}

/**
 * 把生成好的题目放到画面上。
 * meta: { date, difficulty, id, label, hash }
 */
function install(made, meta) {
  const size = made.puzzle.w * made.puzzle.h;
  game = {
    date: meta.date,
    difficulty: meta.difficulty,
    id: meta.id,
    label: meta.label,
    hash: meta.hash,
    puzzle: made.puzzle,
    solution: made.solution,
    ix: buildIndex(made.puzzle),
    state: new Int8Array(size),
    accumMs: 0,
    runningSince: null,
    touched: false,
    done: false,
    revealed: false,
    hintsUsed: 0,
    moves: 0,
  };
  givenCells = new Set();
  wrongCells = new Set();

  const saved = loadProgress(meta.id, size);
  if (saved) {
    for (let i = 0; i < size; i++) game.state[i] = Number(saved.s[i]) || 0;
    game.accumMs = Number(saved.ms) || 0;
    game.done = !!saved.done;
    game.revealed = !!saved.revealed;
    game.hintsUsed = Number(saved.hints) || 0;
    game.moves = Number(saved.moves) || 0;
    game.touched = game.accumMs > 0;
    if (Array.isArray(saved.given)) givenCells = new Set(saved.given);
  }

  buildBoard();
  paint();
  el.busy.classList.add('hidden');
  if (game.done && !game.revealed) reportProgress(true);
}

function beginLoad(busyText) {
  el.overlay.classList.add('hidden');
  el.busy.textContent = busyText;
  el.busy.classList.remove('hidden');
}

/** 生成题目并显示，先给出提示再执行。 */
function load(date, difficulty) {
  lastDifficulty = difficulty;
  syncControls(date, difficulty);
  const hash = writeHash(dailyHash(date, difficulty));
  beginLoad('正在生成题目…');

  // 先让提示文字渲染出来
  afterPaint(() => {
    let made;
    try {
      made = dailyPuzzle(date, difficulty);
    } catch (err) {
      el.busy.textContent = `题目生成失败：${err.message}`;
      return;
    }
    install(made, {
      date,
      difficulty,
      id: `${date}:${difficulty}`,
      label: `${date} / ${difficulty}`,
      hash,
    });
  });
}

/** 根据 # 内容切换题目。 */
function apply(want) {
  load(want.date, want.difficulty);
}

el.prevDay.addEventListener('click', () => {
  if (game && game.date) load(shiftDate(game.date, -1), game.difficulty);
});
el.nextDay.addEventListener('click', () => {
  if (!game || !game.date) return;
  const next = shiftDate(game.date, 1);
  if (next <= TODAY) load(next, game.difficulty);
});
el.today.addEventListener('click', () => load(TODAY, lastDifficulty));
el.date.addEventListener('change', () => {
  const v = el.date.value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v <= TODAY) load(v, lastDifficulty);
  else syncControls(game ? game.date : TODAY, game ? game.difficulty : lastDifficulty);
});

window.addEventListener('hashchange', () => {
  // 自己写入的 # 不重复生成
  if (game && location.hash === game.hash) return;
  apply(readHash());
});

window.addEventListener('pagehide', () => {
  stopTimer();
  saveProgress();
});


// -------------------------------------------------------------- 进度上报

/** 把已完成的题目同步到站内进度接口，失败不影响游戏。 */
let reported = new Set();

function reportProgress(force = false) {
  if (!game || !game.date || !game.done || game.revealed) return;
  const key = `${game.date}:${game.difficulty}`;
  if (!force && reported.has(key)) return;
  const payload = {
    date: game.date,
    difficulty: game.difficulty,
    completed: true,
    elapsedMs: Math.round(elapsedMs()),
    moves: game.moves || 0,
  };
  reported.add(key);
  fetch('/api/akari/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
    // 接口不可用或未登录时忽略，进度仍保存在本地
  });
}

// ---------------------------------------------------------------- 历史题目

/** 历史题目：月历只读本地进度，选日期后才生成题目。 */
const archive = el.archive
  ? createArchive({
      root: el.archive,
      storePrefix: STORE_PREFIX,
      levels: Object.keys(DIFFICULTIES),
      levelLabel: LEVEL_LABEL,
      onPick: (date, difficulty) => load(date, difficulty),
    })
  : null;

if (el.archiveOpen && archive) {
  el.archiveOpen.addEventListener('click', () => {
    if (archive.isOpen()) archive.hide();

    else archive.show(game && game.date ? game.date : TODAY, game && game.difficulty ? game.difficulty : lastDifficulty);
  });
}

// -------------------------------------------------------------- 启动

buildLevels();
apply(readHash());
