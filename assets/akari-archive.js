/*
 * Akari 历史题目日历。
 * 只读本地进度来绘制月历，题目在打开某一天时才生成。
 */

import { todayString } from './akari.js';

/** 月历格子的状态。优先级从高到低。 */
const STATUS = {
  done: { mark: '✓', label: '已完成' },
  revealed: { mark: '答', label: '已看答案' },
  partial: { mark: '…', label: '进行中' },
  none: { mark: '', label: '未开始' },
};

/** “仅未完成”筛选状态的本地记忆键。 */
const UNSOLVED_KEY = 'archive:unsolved-only';

/** 是否已完成。未完成含进行中、已看答案、未开始。 */
const isCleared = (st) => st === 'done';

const pad = (n) => String(n).padStart(2, '0');
const monthOf = (dateStr) => dateStr.slice(0, 7);
const dayStr = (ym, d) => `${ym}-${pad(d)}`;

/** 把 `YYYY-MM` 往前或往后挪 n 个月。 */
function shiftMonth(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + n, 1);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}`;
}

function daysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

/** 该月第一天是星期几（0=周日）。 */
function firstWeekday(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).getDay();
}

/**
 * 创建月历。
 *
 * config:
 *   root        容器元素（`#archive`）
 *   storePrefix 本地存储键前缀
 *   levels      难度列表（`['easy','normal','hard']`）
 *   levelLabel  难度 → 显示名
 *   onPick      选中日期与难度时的回调
 */

export function createArchive(config) {
  const { root, storePrefix, levels, levelLabel, onPick } = config;
  const today = todayString();

  let month = monthOf(today);
  let level = levels[0];
  let open = false;
  let unsolvedOnly = readUnsolvedOnly();

  // --- 筛选状态的记忆

  function readUnsolvedOnly() {
    try {
      return localStorage.getItem(`${storePrefix}${UNSOLVED_KEY}`) === '1';
    } catch {
      return false;
    }
  }

  function writeUnsolvedOnly() {
    try {
      localStorage.setItem(`${storePrefix}${UNSOLVED_KEY}`, unsolvedOnly ? '1' : '0');
    } catch {
      /* 无痕模式等场景下只在本次生效 */
    }
  }

  // --- 组装面板容器

  const card = document.createElement('div');
  card.className = 'archive-card';

  const top = document.createElement('div');
  top.className = 'archive-top';
  const prev = chip('◀', '上个月');
  const title = document.createElement('span');
  title.className = 'archive-month';
  const next = chip('▶', '下个月');
  const close = chip('关闭');
  close.classList.add('archive-close');
  top.append(prev, title, next, close);

  const levelRow = document.createElement('div');
  levelRow.className = 'archive-levels';
  const levelButtons = new Map();
  for (const key of levels) {
    const b = chip(levelLabel[key] || key);
    b.addEventListener('click', () => {
      level = key;
      render();
    });
    levelButtons.set(key, b);
    levelRow.appendChild(b);
  }

  // “仅未完成”筛选，隐藏已完成日期
  const filterRow = document.createElement('div');
  filterRow.className = 'archive-filter';
  const unsolvedBtn = chip('仅未完成', '隐藏已完成的日期');
  unsolvedBtn.classList.add('archive-unsolved');
  unsolvedBtn.addEventListener('click', () => {
    unsolvedOnly = !unsolvedOnly;
    writeUnsolvedOnly();
    render();
  });
  filterRow.append(unsolvedBtn);

  const head = document.createElement('div');
  head.className = 'archive-week';
  for (const w of ['日', '一', '二', '三', '四', '五', '六']) {
    const c = document.createElement('span');
    c.textContent = w;
    head.appendChild(c);
  }

  const grid = document.createElement('div');
  grid.className = 'archive-grid';

  const sum = document.createElement('p');
  sum.className = 'archive-sum';

  const findBtn = document.createElement('button');
  findBtn.type = 'button';
  findBtn.className = 'btn archive-find';
  findBtn.textContent = '跳到还未完成的日期';

  const note = document.createElement('p');
  note.className = 'archive-note';
  note.textContent =
    '题目按日期在本地生成，可以一直往回看到以前的日期（不需要联网）。';

  const foot = document.createElement('div');
  foot.className = 'archive-foot';
  foot.append(findBtn);

  card.append(top, levelRow, filterRow, head, grid, sum, foot, note);
  root.appendChild(card);

  function chip(text, title2 = '') {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = text;
    if (title2) b.title = title2;
    return b;
  }

  // --- 读取本地进度（不生成题目）

  function statusOf(date, lv) {
    let raw = null;
    try {
      raw = localStorage.getItem(`${storePrefix}${date}:${lv}`);
    } catch {
      return 'none'; // 无痕模式等场景下仅跳过记录
    }
    if (!raw) return 'none';
    try {
      const d = JSON.parse(raw);
      if (d.done) return 'done';
      if (d.revealed) return 'revealed';
      if ((d.ms && d.ms > 0) || (typeof d.s === 'string' && /[^0]/.test(d.s))) return 'partial';
      return 'none';
    } catch {
      return 'none';
    }
  }

  // --- 绘制

  function render() {
    const [y, m] = month.split('-').map(Number);
    title.textContent = `${y}年${m}月`;
    next.disabled = month >= monthOf(today);
    for (const [key, b] of levelButtons) b.classList.toggle('on', key === level);

    unsolvedBtn.classList.toggle('on', unsolvedOnly);
    unsolvedBtn.setAttribute('aria-pressed', unsolvedOnly ? 'true' : 'false');
    // 筛选时未完成的日期（含进行中）也算作可选目标。
    findBtn.textContent = unsolvedOnly ? '跳到未完成的日期' : '跳到还未完成的日期';

    grid.replaceChildren();
    for (let i = 0; i < firstWeekday(month); i++) {
      const blank = document.createElement('span');
      blank.className = 'archive-day blank';
      grid.appendChild(blank);
    }

    let done = 0;
    let playable = 0;
    const last = daysInMonth(month);
    for (let d = 1; d <= last; d++) {
      const date = dayStr(month, d);
      const future = date > today;
      const st = future ? 'none' : statusOf(date, level);
      if (!future) playable++;
      if (st === 'done') done++;

      // 筛选时已完成的日子只保留占位格子，避免月历错位。
      
      const away = unsolvedOnly && isCleared(st);

      const b = document.createElement('button');
      b.type = 'button';
      b.className = away ? 'archive-day filtered' : `archive-day ${st}`;
      b.disabled = future || away;
      b.dataset.date = date;
      if (date === today) b.classList.add('is-today');

      const num = document.createElement('span');
      num.className = 'archive-num';
      num.textContent = String(d);
      const mark = document.createElement('span');
      mark.className = 'archive-mark';
      mark.textContent = away ? '' : STATUS[st].mark;
      b.append(num, mark);
      b.setAttribute(
        'aria-label',
        away
          ? `${m}月${d}日 已完成（已被筛选隐藏）`
          : `${m}月${d}日 ${levelLabel[level] || level} ${STATUS[st].label}`,
      );

      if (!future && !away) b.addEventListener('click', () => pick(date));
      grid.appendChild(b);
    }

    if (!unsolvedOnly) {
      sum.textContent = `本月：已完成 ${done} / ${playable} 天`;
    } else if (playable - done === 0) {
      sum.textContent = `本月 ${playable} 天全部已完成`;
    } else {
      sum.textContent = `本月：未完成 ${playable - done} 天（已隐藏 ${done} 天已完成）`;
    }
  }

  function pick(date) {
    hide();
    onPick(date, level);
  }

  /**
   * 从今天往过去找第一个可以玩的日期，最多回溯两年。
   */
  function findUnplayed() {
    const wanted = (st) => (unsolvedOnly ? !isCleared(st) : st === 'none');
    const [y, m, d] = today.split('-').map(Number);
    for (let i = 0; i < 730; i++) {
      const dt = new Date(y, m - 1, d - i);
      const date = todayString(dt);
      if (wanted(statusOf(date, level))) return date;
    }
    return null;
  }

  findBtn.addEventListener('click', () => {
    const date = findUnplayed();
    if (!date) {
      sum.textContent = unsolvedOnly
        ? '这个难度两年内已全部完成。'
        : '这个难度两年内的日期都已开始。';
      return;
    }
    month = monthOf(date);
    pick(date);
  });

  prev.addEventListener('click', () => {
    month = shiftMonth(month, -1);
    render();
  });
  next.addEventListener('click', () => {
    if (month >= monthOf(today)) return;
    month = shiftMonth(month, 1);
    render();
  });
  close.addEventListener('click', hide);

  // 点击遮罩关闭，卡片内部不关闭。
  root.addEventListener('click', (ev) => {
    if (ev.target === root) hide();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && open) hide();
  });

  function show(fromDate, fromLevel) {
    if (levels.includes(fromLevel)) level = fromLevel;
    month = monthOf(fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) ? fromDate : today);
    open = true;
    root.classList.remove('hidden');
    render();
    close.focus();
  }

  function hide() {
    open = false;
    root.classList.add('hidden');
  }

  return {
    show,
    hide,
    isOpen: () => open,
    /** 供外部重新绘制月历。 */
    refresh: render,
  };
}
