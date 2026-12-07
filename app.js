/**
 * FocusBoard — Таск-менеджер / Канбан-дошка з вбудованим Pomodoro-таймером
 * Clean modular Vanilla JavaScript (ES6+), zero external dependencies.
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'focusboard_workspace_v1';
  const DEFAULT_TITLE = 'FocusBoard — Канбан-дошка та Pomodoro-таймер';
  const RING_RADIUS = 90;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  const COLUMNS = ['todo', 'in-progress', 'review', 'done'];
  const COLUMN_LABELS = {
    'todo': 'До виконання',
    'in-progress': 'У роботі',
    'review': 'Перевірка',
    'done': 'Готово'
  };

  const PRIORITY_LABELS = {
    'high': 'Високий',
    'medium': 'Середній',
    'low': 'Низький'
  };

  const MODE_LABELS = {
    'focus': 'Фокус',
    'shortBreak': 'Коротка перерва',
    'longBreak': 'Довга перерва'
  };

  /* ========================================================================
     Utilities & Date Helpers
     ======================================================================== */

  function generateId(prefix = 'task') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function getTodayIso() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function getRelativeDateIso(offsetDays) {
    const date = new Date();
    date.setDate(date.getDate() + offsetDays);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatUkrainianShortDate(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
    const months = [
      'січ.', 'лют.', 'бер.', 'квіт.', 'трав.', 'черв.',
      'лип.', 'серп.', 'вер.', 'жовт.', 'лист.', 'груд.'
    ];
    const [, month, day] = parts;
    return `${day} ${months[month - 1] || ''}`.trim();
  }

  function isTaskOverdue(task) {
    if (!task.dueDate || task.column === 'done') return false;
    return task.dueDate < getTodayIso();
  }

  function formatSeconds(totalSeconds) {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  /* ========================================================================
     Starter Demo Tasks (Ukrainian Onboarding Data)
     ======================================================================== */

  function createDemoTasks() {
    return [
      {
        id: generateId('task'),
        title: 'Спроєктувати архітектуру компонентів інтерфейсу',
        description: 'Визначити сітку Канбан-колонок, картки задач і панель Pomodoro для десктопу та мобільних пристроїв.',
        column: 'done',
        priority: 'high',
        tags: ['архітектура', 'дизайн'],
        dueDate: getRelativeDateIso(-2),
        pomodoros: 3,
        subtasks: [
          { id: generateId('sub'), text: 'Узгодити кольорову палітру Nordic Workspace', done: true },
          { id: generateId('sub'), text: 'Налаштувати типографіку DM Sans + Space Mono', done: true },
          { id: generateId('sub'), text: 'Перевірити контрастність темної теми', done: true }
        ],
        createdAt: Date.now() - 86400000 * 3
      },
      {
        id: generateId('task'),
        title: 'Реалізувати інтерактивний Pomodoro-таймер зі звуком',
        description: 'Додати прив’язку активної задачі, SVG-кільце прогресу та синтез м’якого дзвіночка через Web Audio API.',
        column: 'in-progress',
        priority: 'high',
        tags: ['фокус', 'аудіо', 'таймер'],
        dueDate: getRelativeDateIso(0),
        pomodoros: 2,
        subtasks: [
          { id: generateId('sub'), text: 'Режими Фокус / Коротка / Довга перерва', done: true },
          { id: generateId('sub'), text: 'Живий відлік часу у заголовку вкладки', done: true },
          { id: generateId('sub'), text: 'Автоматичне нарахування 🍅 активній задачі', done: false },
          { id: generateId('sub'), text: 'Збереження денної статистики у localStorage', done: false }
        ],
        createdAt: Date.now() - 86400000 * 2
      },
      {
        id: generateId('task'),
        title: 'Перевірити доступність з клавіатури та мобільну верстку',
        description: 'Усі картки мають підтримувати швидке переміщення між колонками кнопками ← та → без миші.',
        column: 'review',
        priority: 'medium',
        tags: ['a11y', 'тестування'],
        dueDate: getRelativeDateIso(1),
        pomodoros: 1,
        subtasks: [
          { id: generateId('sub'), text: 'Перевірити гарячу клавішу N для нової задачі', done: true },
          { id: generateId('sub'), text: 'Протестувати фокус та закриття модалки по Esc', done: true },
          { id: generateId('sub'), text: 'Перевірити адаптивність на екрані 375px', done: false }
        ],
        createdAt: Date.now() - 86400000
      },
      {
        id: generateId('task'),
        title: 'Оновити щотижневий план спринту команди',
        description: 'Уточнити пріоритети задач перед п’ятничним демо та закрити прострочені пункти.',
        column: 'todo',
        priority: 'high',
        tags: ['планування', 'команда'],
        dueDate: getRelativeDateIso(-1),
        pomodoros: 0,
        subtasks: [
          { id: generateId('sub'), text: 'Зібрати нотатки по поточних блокерах', done: true },
          { id: generateId('sub'), text: 'Розподілити оцінки в Pomodoro-сесіях', done: false }
        ],
        createdAt: Date.now() - 43200000
      },
      {
        id: generateId('task'),
        title: 'Підготувати документацію та сценарій експорту JSON',
        description: 'Описати локальний запуск, резервне копіювання дошки у файл та публікацію на GitHub Pages.',
        column: 'todo',
        priority: 'low',
        tags: ['документація', 'реліз'],
        dueDate: getRelativeDateIso(4),
        pomodoros: 0,
        subtasks: [
          { id: generateId('sub'), text: 'Написати README українською з English overview', done: false },
          { id: generateId('sub'), text: 'Додати таблицю клавіатурних скорочень', done: false }
        ],
        createdAt: Date.now() - 21600000
      }
    ];
  }

  function createDefaultState() {
    const demoTasks = createDemoTasks();
    const firstInProgress = demoTasks.find(t => t.column === 'in-progress');
    return {
      theme: 'light',
      tasks: demoTasks,
      pomodoro: {
        durations: {
          focus: 25,
          shortBreak: 5,
          longBreak: 15
        },
        muted: false,
        cycleCount: 0,
        activeTaskId: firstInProgress ? firstInProgress.id : ''
      },
      stats: {
        date: getTodayIso(),
        sessions: 2,
        minutes: 50
      }
    };
  }

  /* ========================================================================
     Web Audio API Bell Chime Synthesizer (No external MP3 needed)
     ======================================================================== */

  let audioCtx = null;

  function playCompletionChime(isBreakFinished = false) {
    if (state.pomodoro.muted) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) {
        audioCtx = new AudioContextClass();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const now = audioCtx.currentTime;
      // Calm pentatonic chime intervals (C5 -> G5 -> E6 for Focus; G5 -> E5 for Break)
      const notes = isBreakFinished ? [659.25, 523.25] : [523.25, 783.99, 1046.5];

      notes.forEach((freq, index) => {
        const start = now + index * 0.18;
        const osc = audioCtx.createOscillator();
        const overtone = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const overtoneGain = audioCtx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);

        overtoneGain.gain.setValueAtTime(0.0001, start);
        overtoneGain.gain.exponentialRampToValueAtTime(0.035, start + 0.02);
        overtoneGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        overtone.connect(overtoneGain);
        overtoneGain.connect(audioCtx.destination);

        osc.start(start);
        osc.stop(start + 1.4);
        overtone.start(start);
        overtone.stop(start + 0.7);
      });
    } catch (_) {
      // Ignore audio errors if browser autoplay policy blocks sound
    }
  }

  /* ========================================================================
     DOM Element References
     ======================================================================== */

  const dom = {
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    priorityFilter: document.getElementById('priority-filter'),
    newTaskBtn: document.getElementById('new-task-btn'),
    boardMenuBtn: document.getElementById('board-menu-btn'),
    boardMenuDropdown: document.getElementById('board-menu-dropdown'),
    exportJsonBtn: document.getElementById('export-json-btn'),
    importJsonBtn: document.getElementById('import-json-btn'),
    resetDemoBtn: document.getElementById('reset-demo-btn'),
    importFileInput: document.getElementById('import-file-input'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIconSun: document.getElementById('theme-icon-sun'),
    themeIconMoon: document.getElementById('theme-icon-moon'),

    activeFilterBanner: document.getElementById('active-filter-banner'),
    activeFilterText: document.getElementById('active-filter-text'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    kanbanGrid: document.getElementById('kanban-grid'),

    counts: {
      'todo': document.getElementById('count-todo'),
      'in-progress': document.getElementById('count-in-progress'),
      'review': document.getElementById('count-review'),
      'done': document.getElementById('count-done')
    },
    quickAddBtns: {
      'todo': document.getElementById('quick-add-todo'),
      'in-progress': document.getElementById('quick-add-in-progress'),
      'review': document.getElementById('quick-add-review'),
      'done': document.getElementById('quick-add-done')
    },
    lists: {
      'todo': document.getElementById('list-todo'),
      'in-progress': document.getElementById('list-in-progress'),
      'review': document.getElementById('list-review'),
      'done': document.getElementById('list-done')
    },

    pomodoroDock: document.getElementById('pomodoro-dock'),
    pomodoroCycleLabel: document.getElementById('pomodoro-cycle-label'),
    pomodoroMuteBtn: document.getElementById('pomodoro-mute-btn'),
    soundOnIcon: document.getElementById('sound-on-icon'),
    soundOffIcon: document.getElementById('sound-off-icon'),
    pomodoroSettingsToggleBtn: document.getElementById('pomodoro-settings-toggle-btn'),
    modeFocusBtn: document.getElementById('mode-focus-btn'),
    modeShortBtn: document.getElementById('mode-short-btn'),
    modeLongBtn: document.getElementById('mode-long-btn'),
    timerRingProgress: document.getElementById('timer-ring-progress'),
    timerDisplay: document.getElementById('timer-display'),
    timerStatusText: document.getElementById('timer-status-text'),
    timerResetBtn: document.getElementById('timer-reset-btn'),
    timerStartBtn: document.getElementById('timer-start-btn'),
    timerSkipBtn: document.getElementById('timer-skip-btn'),

    pomodoroSettingsPanel: document.getElementById('pomodoro-settings-panel'),
    settingFocusMin: document.getElementById('setting-focus-min'),
    settingShortMin: document.getElementById('setting-short-min'),
    settingLongMin: document.getElementById('setting-long-min'),
    cancelTimerSettingsBtn: document.getElementById('cancel-timer-settings-btn'),
    saveTimerSettingsBtn: document.getElementById('save-timer-settings-btn'),

    activeTaskSelect: document.getElementById('active-task-select'),
    activeTaskMeta: document.getElementById('active-task-meta'),
    todaySessionsCount: document.getElementById('today-sessions-count'),
    todayMinutesCount: document.getElementById('today-minutes-count'),

    taskModalBackdrop: document.getElementById('task-modal-backdrop'),
    taskModal: document.getElementById('task-modal'),
    taskModalTitle: document.getElementById('task-modal-title'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    taskForm: document.getElementById('task-form'),
    taskIdInput: document.getElementById('task-id-input'),
    taskTitleInput: document.getElementById('task-title-input'),
    taskDescInput: document.getElementById('task-desc-input'),
    taskColumnSelect: document.getElementById('task-column-select'),
    taskPrioritySelect: document.getElementById('task-priority-select'),
    taskDueInput: document.getElementById('task-due-input'),
    taskPomodorosInput: document.getElementById('task-pomodoros-input'),
    taskTagsInput: document.getElementById('task-tags-input'),
    modalSubtasksProgress: document.getElementById('modal-subtasks-progress'),
    newSubtaskInput: document.getElementById('new-subtask-input'),
    addSubtaskBtn: document.getElementById('add-subtask-btn'),
    modalSubtasksList: document.getElementById('modal-subtasks-list'),
    deleteTaskBtn: document.getElementById('delete-task-btn'),
    cancelModalBtn: document.getElementById('cancel-modal-btn'),
    saveTaskBtn: document.getElementById('save-task-btn'),

    toastContainer: document.getElementById('toast-container')
  };

  /* ========================================================================
     Application & Runtime State
     ======================================================================== */

  let state = loadState();

  const filters = {
    query: '',
    priority: 'all'
  };

  const timerRuntime = {
    mode: 'focus',
    totalSeconds: state.pomodoro.durations.focus * 60,
    remainingSeconds: state.pomodoro.durations.focus * 60,
    isRunning: false,
    endTimestamp: null,
    intervalId: null
  };

  // Draft subtasks while editing inside the modal
  let modalDraftSubtasks = [];
  let expandedCardChecklists = new Set();
  let draggedTaskId = null;

  /* ========================================================================
     Persistence (localStorage + Validation)
     ======================================================================== */

  function sanitizeTask(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const title = String(raw.title || '').trim();
    if (!title) return null;

    const column = COLUMNS.includes(raw.column) ? raw.column : 'todo';
    const priority = ['high', 'medium', 'low'].includes(raw.priority) ? raw.priority : 'medium';
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map(t => String(t).trim()).filter(Boolean).slice(0, 10)
      : [];
    const subtasks = Array.isArray(raw.subtasks)
      ? raw.subtasks
          .filter(s => s && String(s.text || '').trim())
          .map(s => ({
            id: String(s.id || generateId('sub')),
            text: String(s.text).trim(),
            done: Boolean(s.done)
          }))
      : [];

    return {
      id: String(raw.id || generateId('task')),
      title,
      description: String(raw.description || '').trim(),
      column,
      priority,
      tags,
      dueDate: typeof raw.dueDate === 'string' ? raw.dueDate : '',
      pomodoros: Math.max(0, parseInt(raw.pomodoros, 10) || 0),
      subtasks,
      createdAt: Number(raw.createdAt) || Date.now()
    };
  }

  function normalizeLoadedState(parsed) {
    const fallback = createDefaultState();
    if (!parsed || typeof parsed !== 'object') return fallback;

    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.map(sanitizeTask).filter(Boolean)
      : fallback.tasks;

    const rawDurations = (parsed.pomodoro && parsed.pomodoro.durations) || {};
    const durations = {
      focus: Math.min(120, Math.max(1, parseInt(rawDurations.focus, 10) || 25)),
      shortBreak: Math.min(45, Math.max(1, parseInt(rawDurations.shortBreak, 10) || 5)),
      longBreak: Math.min(90, Math.max(1, parseInt(rawDurations.longBreak, 10) || 15))
    };

    const today = getTodayIso();
    const rawStats = parsed.stats || {};
    const stats = rawStats.date === today
      ? {
          date: today,
          sessions: Math.max(0, parseInt(rawStats.sessions, 10) || 0),
          minutes: Math.max(0, parseInt(rawStats.minutes, 10) || 0)
        }
      : { date: today, sessions: 0, minutes: 0 };

    const activeTaskId = parsed.pomodoro && typeof parsed.pomodoro.activeTaskId === 'string'
      ? parsed.pomodoro.activeTaskId
      : '';

    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      tasks,
      pomodoro: {
        durations,
        muted: Boolean(parsed.pomodoro && parsed.pomodoro.muted),
        cycleCount: Math.max(0, parseInt(parsed.pomodoro && parsed.pomodoro.cycleCount, 10) || 0),
        activeTaskId: tasks.some(t => t.id === activeTaskId) ? activeTaskId : ''
      },
      stats
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = createDefaultState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      return normalizeLoadedState(JSON.parse(raw));
    } catch (_) {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      // Ensure stats roll over cleanly if date changed
      const today = getTodayIso();
      if (state.stats.date !== today) {
        state.stats = { date: today, sessions: 0, minutes: 0 };
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage quota issues
    }
  }

  /* ========================================================================
     Toast Notification Helper
     ======================================================================== */

  function showToast(message, variant = 'forest') {
    const el = document.createElement('div');
    el.className = `toast-message${variant === 'terracotta' ? ' is-terracotta' : ''}`;
    el.textContent = message;
    dom.toastContainer.appendChild(el);

    setTimeout(() => {
      el.remove();
    }, 3600);
  }

  /* ========================================================================
     Theme Management
     ======================================================================== */

  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);

    const isDark = state.theme === 'dark';
    dom.themeIconSun.hidden = !isDark;
    dom.themeIconMoon.hidden = isDark;

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#1d1a18' : '#f7f5f0');
    }
  }

  /* ========================================================================
     Kanban Board Rendering & Filtering
     ======================================================================== */

  function matchesFilters(task) {
    if (filters.priority !== 'all' && task.priority !== filters.priority) {
      return false;
    }
    if (filters.query) {
      const q = filters.query.toLowerCase();
      const inTitle = task.title.toLowerCase().includes(q);
      const inDesc = task.description.toLowerCase().includes(q);
      const inTags = task.tags.some(tag => tag.toLowerCase().includes(q));
      if (!inTitle && !inDesc && !inTags) return false;
    }
    return true;
  }

  function renderFilterBanner(visibleCount, totalCount) {
    const hasFilter = Boolean(filters.query) || filters.priority !== 'all';
    dom.clearSearchBtn.hidden = !filters.query;
    dom.activeFilterBanner.hidden = !hasFilter;

    if (hasFilter) {
      const parts = [];
      if (filters.query) parts.push(`запит «${filters.query}»`);
      if (filters.priority !== 'all') parts.push(`пріоритет: ${PRIORITY_LABELS[filters.priority]}`);
      dom.activeFilterText.textContent = `Показано ${visibleCount} із ${totalCount} задач (${parts.join(', ')})`;
    }
  }

  function createCardElement(task) {
    const card = document.createElement('article');
    card.className = 'task-card';
    card.setAttribute('role', 'listitem');
    card.setAttribute('draggable', 'true');
    card.dataset.taskId = task.id;

    const isFocused = state.pomodoro.activeTaskId === task.id;
    if (isFocused) card.classList.add('is-active-focus');
    if (task.column === 'done') card.classList.add('is-done-card');

    const colIndex = COLUMNS.indexOf(task.column);
    const canMoveLeft = colIndex > 0;
    const canMoveRight = colIndex < COLUMNS.length - 1;

    const overdue = isTaskOverdue(task);
    const totalSubs = task.subtasks.length;
    const doneSubs = task.subtasks.filter(s => s.done).length;
    const subPercent = totalSubs > 0 ? Math.round((doneSubs / totalSubs) * 100) : 0;
    const isChecklistExpanded = expandedCardChecklists.has(task.id);

    const tagsMarkup = task.tags.length > 0
      ? `<div class="card-tags">${task.tags.map(t => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}</div>`
      : '';

    const descMarkup = task.description
      ? `<p class="task-card-desc">${escapeHtml(task.description)}</p>`
      : '';

    let subtasksMarkup = '';
    if (totalSubs > 0) {
      const inlineItems = isChecklistExpanded
        ? `<ul class="card-inline-checklist">
            ${task.subtasks.map(sub => `
              <li>
                <input
                  type="checkbox"
                  data-action="toggle-subtask"
                  data-subtask-id="${escapeHtml(sub.id)}"
                  aria-label="${escapeHtml(sub.text)}"
                  ${sub.done ? 'checked' : ''}
                >
                <span class="${sub.done ? 'is-checked' : ''}">${escapeHtml(sub.text)}</span>
              </li>
            `).join('')}
          </ul>`
        : '';

      subtasksMarkup = `
        <div class="card-subtasks">
          <div class="card-subtasks-row">
            <button
              type="button"
              class="link-btn"
              data-action="expand-checklist"
              aria-expanded="${isChecklistExpanded ? 'true' : 'false'}"
            >
              ${isChecklistExpanded ? 'Згорнути кроки' : 'Чекліст'}
            </button>
            <span class="subtask-count-text">${doneSubs}/${totalSubs} виконано</span>
          </div>
          <div class="subtask-bar-track" aria-hidden="true">
            <div class="subtask-bar-fill" style="width: ${subPercent}%"></div>
          </div>
          ${inlineItems}
        </div>
      `;
    }

    let dueMarkup = '';
    if (task.dueDate) {
      const dateText = formatUkrainianShortDate(task.dueDate);
      dueMarkup = `
        <span class="due-badge${overdue ? ' is-overdue' : ''}" title="${overdue ? 'Дедлайн прострочено' : 'Дедлайн задачі'}">
          ${overdue ? 'Прострочено · ' : 'До '}${escapeHtml(dateText)}
        </span>
      `;
    }

    const pomoMarkup = `
      <span class="pomo-badge" title="Завершено Pomodoro-сесій: ${task.pomodoros}">
        🍅 x${task.pomodoros}
      </span>
    `;

    card.innerHTML = `
      <div class="card-top-row">
        <span class="priority-badge priority-${task.priority}">${PRIORITY_LABELS[task.priority]}</span>
        <div class="card-quick-actions">
          <button
            type="button"
            class="card-action-btn${isFocused ? ' is-focused-task' : ''}"
            data-action="focus-task"
            title="${isFocused ? 'Активна задача у Pomodoro-таймері' : 'Прив’язати задачу до Pomodoro-таймера'}"
            aria-label="Обрати задачу для фокусу"
          >
            ${isFocused ? '🍅 Активна' : '▶ Фокус'}
          </button>
          <button
            type="button"
            class="card-action-btn"
            data-action="edit-task"
            title="Редагувати задачу"
            aria-label="Редагувати задачу"
          >
            ✎
          </button>
        </div>
      </div>

      <h3 class="task-card-title">
        <button type="button" class="task-card-title-btn" data-action="edit-task">
          ${escapeHtml(task.title)}
        </button>
      </h3>

      ${descMarkup}
      ${tagsMarkup}
      ${subtasksMarkup}

      <div class="card-footer">
        <div class="card-meta-badges">
          ${pomoMarkup}
          ${dueMarkup}
        </div>
        <div class="card-move-controls" role="group" aria-label="Переміщення задачі між колонками">
          <button
            type="button"
            class="move-btn"
            data-action="move-left"
            title="${canMoveLeft ? `Перемістити в «${COLUMN_LABELS[COLUMNS[colIndex - 1]]}»` : 'Перша колонка'}"
            aria-label="Перемістити задачу ліворуч"
            ${canMoveLeft ? '' : 'disabled'}
          >←</button>
          <button
            type="button"
            class="move-btn"
            data-action="move-right"
            title="${canMoveRight ? `Перемістити в «${COLUMN_LABELS[COLUMNS[colIndex + 1]]}»` : 'Остання колонка'}"
            aria-label="Перемістити задачу праворуч"
            ${canMoveRight ? '' : 'disabled'}
          >→</button>
        </div>
      </div>
    `;

    // Drag events on card
    card.addEventListener('dragstart', (e) => {
      draggedTaskId = task.id;
      card.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', task.id);
      }
    });

    card.addEventListener('dragend', () => {
      draggedTaskId = null;
      card.classList.remove('is-dragging');
      clearAllDragIndicators();
    });

    return card;
  }

  function renderBoard() {
    let visibleTotal = 0;

    COLUMNS.forEach((col) => {
      const listEl = dom.lists[col];
      listEl.innerHTML = '';

      const colTasks = state.tasks.filter(t => t.column === col && matchesFilters(t));
      visibleTotal += colTasks.length;
      dom.counts[col].textContent = String(colTasks.length);

      if (colTasks.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-column-state';
        empty.textContent = (filters.query || filters.priority !== 'all')
          ? 'Немає збігів за фільтром'
          : 'Перетягніть задачу сюди або натисніть +';
        listEl.appendChild(empty);
      } else {
        colTasks.forEach((task) => {
          listEl.appendChild(createCardElement(task));
        });
      }
    });

    renderFilterBanner(visibleTotal, state.tasks.length);
    renderActiveTaskSelector();
  }

  /* ========================================================================
     HTML5 Drag-and-Drop Reordering & Column Transfer
     ======================================================================== */

  function clearAllDragIndicators() {
    document.querySelectorAll('.drop-indicator').forEach(el => el.remove());
    document.querySelectorAll('.is-column-drag-over').forEach(el => el.classList.remove('is-column-drag-over'));
  }

  function getDragAfterCard(container, mouseY) {
    const cards = [...container.querySelectorAll('.task-card:not(.is-dragging)')];
    return cards.reduce((closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = mouseY - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;
  }

  function setupDragAndDrop() {
    COLUMNS.forEach((col) => {
      const listEl = dom.lists[col];
      const sectionEl = listEl.closest('.kanban-column');

      listEl.addEventListener('dragover', (e) => {
        if (!draggedTaskId) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';

        document.querySelectorAll('.is-column-drag-over').forEach(el => {
          if (el !== sectionEl) el.classList.remove('is-column-drag-over');
        });
        sectionEl.classList.add('is-column-drag-over');

        document.querySelectorAll('.drop-indicator').forEach(el => el.remove());
        const indicator = document.createElement('div');
        indicator.className = 'drop-indicator';

        const afterElement = getDragAfterCard(listEl, e.clientY);
        if (afterElement == null) {
          listEl.appendChild(indicator);
        } else {
          listEl.insertBefore(indicator, afterElement);
        }
      });

      listEl.addEventListener('dragleave', (e) => {
        if (!listEl.contains(e.relatedTarget)) {
          sectionEl.classList.remove('is-column-drag-over');
          listEl.querySelectorAll('.drop-indicator').forEach(el => el.remove());
        }
      });

      listEl.addEventListener('drop', (e) => {
        e.preventDefault();
        const taskId = draggedTaskId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        const afterElement = getDragAfterCard(listEl, e.clientY);
        const beforeTaskId = afterElement ? afterElement.dataset.taskId : null;

        clearAllDragIndicators();
        if (!taskId) return;

        moveAndReorderTask(taskId, col, beforeTaskId);
      });
    });
  }

  function moveAndReorderTask(taskId, targetColumn, beforeTaskId = null) {
    const idx = state.tasks.findIndex(t => t.id === taskId);
    if (idx === -1) return;

    const [movedTask] = state.tasks.splice(idx, 1);
    movedTask.column = targetColumn;

    if (beforeTaskId) {
      const targetIdx = state.tasks.findIndex(t => t.id === beforeTaskId);
      if (targetIdx !== -1) {
        state.tasks.splice(targetIdx, 0, movedTask);
      } else {
        state.tasks.push(movedTask);
      }
    } else {
      // Insert after last task of targetColumn, or at end
      let lastColIdx = -1;
      state.tasks.forEach((t, i) => {
        if (t.column === targetColumn) lastColIdx = i;
      });
      if (lastColIdx !== -1) {
        state.tasks.splice(lastColIdx + 1, 0, movedTask);
      } else {
        state.tasks.push(movedTask);
      }
    }

    saveState();
    renderBoard();
  }

  function stepTaskColumn(taskId, direction) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    const currentIdx = COLUMNS.indexOf(task.column);
    const nextIdx = currentIdx + direction;
    if (nextIdx < 0 || nextIdx >= COLUMNS.length) return;

    const nextColumn = COLUMNS[nextIdx];
    moveAndReorderTask(taskId, nextColumn, null);
    showToast(`Задачу переміщено в «${COLUMN_LABELS[nextColumn]}»`);
  }

  /* ========================================================================
     Task Modal (Create / Edit / Subtask Checklist)
     ======================================================================== */

  function renderModalSubtasks() {
    dom.modalSubtasksList.innerHTML = '';
    const total = modalDraftSubtasks.length;
    const done = modalDraftSubtasks.filter(s => s.done).length;
    dom.modalSubtasksProgress.textContent = `${done}/${total} виконано`;

    modalDraftSubtasks.forEach((sub) => {
      const li = document.createElement('li');
      li.className = 'modal-subtask-item';
      li.innerHTML = `
        <label class="modal-subtask-label">
          <input type="checkbox" data-sub-id="${escapeHtml(sub.id)}" ${sub.done ? 'checked' : ''}>
          <span class="${sub.done ? 'is-done' : ''}">${escapeHtml(sub.text)}</span>
        </label>
        <button type="button" class="remove-subtask-btn" data-remove-sub-id="${escapeHtml(sub.id)}" aria-label="Видалити підзадачу" title="Видалити">
          ✕
        </button>
      `;
      dom.modalSubtasksList.appendChild(li);
    });
  }

  function openNewTaskModal(defaultColumn = 'todo') {
    dom.taskModalTitle.textContent = 'Нова задача';
    dom.taskIdInput.value = '';
    dom.taskTitleInput.value = '';
    dom.taskDescInput.value = '';
    dom.taskColumnSelect.value = COLUMNS.includes(defaultColumn) ? defaultColumn : 'todo';
    dom.taskPrioritySelect.value = 'medium';
    dom.taskDueInput.value = '';
    dom.taskPomodorosInput.value = '0';
    dom.taskTagsInput.value = '';
    dom.newSubtaskInput.value = '';
    dom.deleteTaskBtn.hidden = true;

    modalDraftSubtasks = [];
    renderModalSubtasks();

    dom.taskModalBackdrop.hidden = false;
    setTimeout(() => dom.taskTitleInput.focus(), 20);
  }

  function openEditTaskModal(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    dom.taskModalTitle.textContent = 'Редагувати задачу';
    dom.taskIdInput.value = task.id;
    dom.taskTitleInput.value = task.title;
    dom.taskDescInput.value = task.description;
    dom.taskColumnSelect.value = task.column;
    dom.taskPrioritySelect.value = task.priority;
    dom.taskDueInput.value = task.dueDate || '';
    dom.taskPomodorosInput.value = String(task.pomodoros);
    dom.taskTagsInput.value = task.tags.join(', ');
    dom.newSubtaskInput.value = '';
    dom.deleteTaskBtn.hidden = false;

    modalDraftSubtasks = task.subtasks.map(s => ({ ...s }));
    renderModalSubtasks();

    dom.taskModalBackdrop.hidden = false;
    setTimeout(() => dom.taskTitleInput.focus(), 20);
  }

  function closeTaskModal() {
    dom.taskModalBackdrop.hidden = true;
  }

  function addDraftSubtask() {
    const text = dom.newSubtaskInput.value.trim();
    if (!text) return;
    modalDraftSubtasks.push({
      id: generateId('sub'),
      text,
      done: false
    });
    dom.newSubtaskInput.value = '';
    renderModalSubtasks();
    dom.newSubtaskInput.focus();
  }

  function handleSaveTask(e) {
    e.preventDefault();
    const title = dom.taskTitleInput.value.trim();
    if (!title) {
      dom.taskTitleInput.focus();
      return;
    }

    // If user typed a subtask in the input box without clicking "Додати", include it cleanly
    const pendingSubtask = dom.newSubtaskInput.value.trim();
    if (pendingSubtask) {
      modalDraftSubtasks.push({
        id: generateId('sub'),
        text: pendingSubtask,
        done: false
      });
    }

    const tags = dom.taskTagsInput.value
      .split(',')
      .map(t => t.trim().replace(/^#+/, ''))
      .filter(Boolean)
      .slice(0, 10);

    const payload = {
      title,
      description: dom.taskDescInput.value.trim(),
      column: COLUMNS.includes(dom.taskColumnSelect.value) ? dom.taskColumnSelect.value : 'todo',
      priority: ['high', 'medium', 'low'].includes(dom.taskPrioritySelect.value)
        ? dom.taskPrioritySelect.value
        : 'medium',
      dueDate: dom.taskDueInput.value || '',
      pomodoros: Math.max(0, parseInt(dom.taskPomodorosInput.value, 10) || 0),
      tags,
      subtasks: modalDraftSubtasks.map(s => ({ ...s }))
    };

    const existingId = dom.taskIdInput.value;
    if (existingId) {
      const idx = state.tasks.findIndex(t => t.id === existingId);
      if (idx !== -1) {
        state.tasks[idx] = { ...state.tasks[idx], ...payload };
        showToast('Зміни збережено');
      }
    } else {
      const newTask = {
        id: generateId('task'),
        ...payload,
        createdAt: Date.now()
      };
      state.tasks.unshift(newTask);
      showToast('Задачу додано на дошку');
    }

    saveState();
    closeTaskModal();
    renderBoard();
    renderTimerUI();
  }

  function handleDeleteCurrentTask() {
    const taskId = dom.taskIdInput.value;
    if (!taskId) return;
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    const confirmed = window.confirm(`Видалити задачу «${task.title}»?`);
    if (!confirmed) return;

    state.tasks = state.tasks.filter(t => t.id !== taskId);
    if (state.pomodoro.activeTaskId === taskId) {
      state.pomodoro.activeTaskId = '';
    }
    expandedCardChecklists.delete(taskId);

    saveState();
    closeTaskModal();
    renderBoard();
    renderTimerUI();
    showToast('Задачу видалено', 'terracotta');
  }

  /* ========================================================================
     Pomodoro Timer Engine & Linked Active Task
     ======================================================================== */

  function getModeDurationSeconds(mode) {
    const mins = state.pomodoro.durations[mode] || 25;
    return mins * 60;
  }

  function renderActiveTaskSelector() {
    const currentId = state.pomodoro.activeTaskId;
    dom.activeTaskSelect.innerHTML = '<option value="">— Без прив’язки до задачі —</option>';

    // Group active tasks first, done tasks last
    const orderedTasks = [
      ...state.tasks.filter(t => t.column !== 'done'),
      ...state.tasks.filter(t => t.column === 'done')
    ];

    orderedTasks.forEach((task) => {
      const opt = document.createElement('option');
      opt.value = task.id;
      const prefix = task.column === 'done' ? '✓ ' : '';
      opt.textContent = `${prefix}${task.title} (🍅 x${task.pomodoros})`;
      if (task.id === currentId) {
        opt.selected = true;
      }
      dom.activeTaskSelect.appendChild(opt);
    });

    const linkedTask = state.tasks.find(t => t.id === currentId);
    if (linkedTask) {
      dom.activeTaskMeta.textContent = `Колонка: ${COLUMN_LABELS[linkedTask.column]} · Виконано: 🍅 x${linkedTask.pomodoros}`;
    } else {
      dom.activeTaskMeta.textContent = 'Оберіть задачу, щоб рахувати її Pomodoro 🍅';
    }
  }

  function renderDailyStats() {
    const today = getTodayIso();
    if (state.stats.date !== today) {
      state.stats = { date: today, sessions: 0, minutes: 0 };
      saveState();
    }
    dom.todaySessionsCount.textContent = String(state.stats.sessions);
    dom.todayMinutesCount.textContent = `${state.stats.minutes} хв`;
  }

  function updateDocumentTitle() {
    if (timerRuntime.isRunning) {
      const formatted = formatSeconds(timerRuntime.remainingSeconds);
      document.title = `${formatted} · ${MODE_LABELS[timerRuntime.mode]} — FocusBoard`;
    } else {
      document.title = DEFAULT_TITLE;
    }
  }

  function renderTimerUI() {
    dom.pomodoroDock.dataset.timerMode = timerRuntime.mode;

    // Mode tabs active state
    const tabMap = {
      focus: dom.modeFocusBtn,
      shortBreak: dom.modeShortBtn,
      longBreak: dom.modeLongBtn
    };
    Object.entries(tabMap).forEach(([modeKey, btn]) => {
      const active = timerRuntime.mode === modeKey;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    // Cycle label (1..4)
    const cycleDisplay = (state.pomodoro.cycleCount % 4) + 1;
    dom.pomodoroCycleLabel.textContent = `Цикл ${cycleDisplay} із 4`;

    // Mute icon
    dom.pomodoroMuteBtn.setAttribute('aria-pressed', state.pomodoro.muted ? 'true' : 'false');
    dom.soundOnIcon.hidden = state.pomodoro.muted;
    dom.soundOffIcon.hidden = !state.pomodoro.muted;

    // Digits & status caption
    dom.timerDisplay.textContent = formatSeconds(timerRuntime.remainingSeconds);

    if (timerRuntime.isRunning) {
      dom.timerStartBtn.textContent = 'Пауза';
      dom.timerStatusText.textContent = timerRuntime.mode === 'focus'
        ? 'Триває глибокий фокус…'
        : 'Час відновити сили…';
    } else {
      const isStarted = timerRuntime.remainingSeconds < timerRuntime.totalSeconds;
      dom.timerStartBtn.textContent = isStarted ? 'Продовжити' : 'Старт';
      dom.timerStatusText.textContent = isStarted
        ? 'На паузі'
        : (timerRuntime.mode === 'focus' ? 'Готовий до фокусу' : 'Готовий до перерви');
    }

    // SVG circular progress ring
    const ratio = timerRuntime.totalSeconds > 0
      ? timerRuntime.remainingSeconds / timerRuntime.totalSeconds
      : 1;
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, ratio)));
    dom.timerRingProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    dom.timerRingProgress.style.strokeDashoffset = `${offset}`;

    updateDocumentTitle();
    renderDailyStats();
  }

  function pauseTimer() {
    if (!timerRuntime.isRunning) return;
    if (timerRuntime.intervalId) {
      clearInterval(timerRuntime.intervalId);
      timerRuntime.intervalId = null;
    }
    if (timerRuntime.endTimestamp) {
      timerRuntime.remainingSeconds = Math.max(
        0,
        Math.round((timerRuntime.endTimestamp - Date.now()) / 1000)
      );
    }
    timerRuntime.isRunning = false;
    timerRuntime.endTimestamp = null;
    renderTimerUI();
  }

  function switchTimerMode(newMode, autoStart = false) {
    if (timerRuntime.intervalId) {
      clearInterval(timerRuntime.intervalId);
      timerRuntime.intervalId = null;
    }
    timerRuntime.isRunning = false;
    timerRuntime.endTimestamp = null;
    timerRuntime.mode = newMode;
    timerRuntime.totalSeconds = getModeDurationSeconds(newMode);
    timerRuntime.remainingSeconds = timerRuntime.totalSeconds;
    renderTimerUI();

    if (autoStart) {
      startTimer();
    }
  }

  function handleTimerCompleted() {
    if (timerRuntime.intervalId) {
      clearInterval(timerRuntime.intervalId);
      timerRuntime.intervalId = null;
    }
    timerRuntime.isRunning = false;
    timerRuntime.endTimestamp = null;
    timerRuntime.remainingSeconds = 0;

    if (timerRuntime.mode === 'focus') {
      const earnedMinutes = state.pomodoro.durations.focus;
      const today = getTodayIso();
      if (state.stats.date !== today) {
        state.stats = { date: today, sessions: 0, minutes: 0 };
      }
      state.stats.sessions += 1;
      state.stats.minutes += earnedMinutes;
      state.pomodoro.cycleCount += 1;

      const linkedTask = state.tasks.find(t => t.id === state.pomodoro.activeTaskId);
      if (linkedTask) {
        linkedTask.pomodoros += 1;
        showToast(`Фокус завершено! +1 🍅 для «${linkedTask.title}»`);
      } else {
        showToast(`Фокус-сесію (${earnedMinutes} хв) завершено!`);
      }

      playCompletionChime(false);
      saveState();
      renderBoard();

      const nextBreak = state.pomodoro.cycleCount % 4 === 0 ? 'longBreak' : 'shortBreak';
      switchTimerMode(nextBreak, false);
    } else {
      playCompletionChime(true);
      showToast('Перерву завершено — час повернутися до фокусу!');
      switchTimerMode('focus', false);
    }
  }

  function startTimer() {
    if (timerRuntime.isRunning) return;

    // Warm up AudioContext on user gesture
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass && !audioCtx) {
        audioCtx = new AudioContextClass();
      }
    } catch (_) {
      // Ignore
    }

    if (timerRuntime.remainingSeconds <= 0) {
      timerRuntime.remainingSeconds = timerRuntime.totalSeconds;
    }

    timerRuntime.isRunning = true;
    timerRuntime.endTimestamp = Date.now() + timerRuntime.remainingSeconds * 1000;
    renderTimerUI();

    timerRuntime.intervalId = setInterval(() => {
      const secsLeft = Math.max(0, Math.round((timerRuntime.endTimestamp - Date.now()) / 1000));
      timerRuntime.remainingSeconds = secsLeft;

      if (secsLeft <= 0) {
        handleTimerCompleted();
      } else {
        renderTimerUI();
      }
    }, 250);
  }

  function resetTimer() {
    pauseTimer();
    timerRuntime.totalSeconds = getModeDurationSeconds(timerRuntime.mode);
    timerRuntime.remainingSeconds = timerRuntime.totalSeconds;
    renderTimerUI();
  }

  function skipTimerStage() {
    pauseTimer();
    if (timerRuntime.mode === 'focus') {
      const nextBreak = (state.pomodoro.cycleCount + 1) % 4 === 0 ? 'longBreak' : 'shortBreak';
      switchTimerMode(nextBreak, false);
    } else {
      switchTimerMode('focus', false);
    }
  }

  function selectActiveFocusTask(taskId, shouldScrollOnMobile = false) {
    state.pomodoro.activeTaskId = taskId || '';
    saveState();
    renderBoard();
    renderTimerUI();

    const task = state.tasks.find(t => t.id === taskId);
    if (task) {
      showToast(`Активна задача: «${task.title}»`);
      if (shouldScrollOnMobile && window.innerWidth <= 980) {
        dom.pomodoroDock.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  /* ========================================================================
     JSON Export / Import & Restore Demo Board
     ======================================================================== */

  function closeBoardDropdown() {
    dom.boardMenuDropdown.hidden = true;
    dom.boardMenuBtn.setAttribute('aria-expanded', 'false');
  }

  function exportBoardJson() {
    closeBoardDropdown();
    const exportPayload = {
      app: 'FocusBoard',
      exportedAt: new Date().toISOString(),
      version: 1,
      data: state
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focusboard-backup-${getTodayIso()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Резервну копію JSON завантажено');
  }

  function handleImportJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const candidate = parsed && parsed.data && Array.isArray(parsed.data.tasks)
          ? parsed.data
          : parsed;

        if (!candidate || !Array.isArray(candidate.tasks)) {
          throw new Error('Невірна структура JSON');
        }

        pauseTimer();
        state = normalizeLoadedState(candidate);
        applyTheme(state.theme);
        timerRuntime.totalSeconds = getModeDurationSeconds(timerRuntime.mode);
        timerRuntime.remainingSeconds = timerRuntime.totalSeconds;

        saveState();
        renderBoard();
        renderTimerUI();
        showToast(`Імпортовано задач: ${state.tasks.length}`);
      } catch (_) {
        showToast('Не вдалося прочитати файл JSON. Перевірте формат.', 'terracotta');
      } finally {
        dom.importFileInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  function resetDemoBoard() {
    closeBoardDropdown();
    const confirmed = window.confirm(
      'Відновити початкову демо-дошку? Поточні задачі буде замінено стартовим набором.'
    );
    if (!confirmed) return;

    pauseTimer();
    const currentTheme = state.theme;
    state = createDefaultState();
    state.theme = currentTheme;
    expandedCardChecklists.clear();

    timerRuntime.mode = 'focus';
    timerRuntime.totalSeconds = getModeDurationSeconds('focus');
    timerRuntime.remainingSeconds = timerRuntime.totalSeconds;

    saveState();
    renderBoard();
    renderTimerUI();
    showToast('Демо-дошку відновлено');
  }

  /* ========================================================================
     Event Listeners Wiring
     ======================================================================== */

  function bindEvents() {
    // Search & priority filter
    dom.searchInput.addEventListener('input', () => {
      filters.query = dom.searchInput.value.trim();
      renderBoard();
    });

    dom.clearSearchBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      filters.query = '';
      renderBoard();
      dom.searchInput.focus();
    });

    dom.priorityFilter.addEventListener('change', () => {
      filters.priority = dom.priorityFilter.value;
      renderBoard();
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      filters.query = '';
      filters.priority = 'all';
      dom.searchInput.value = '';
      dom.priorityFilter.value = 'all';
      renderBoard();
    });

    // New Task buttons (Toolbar + Column quick-add)
    dom.newTaskBtn.addEventListener('click', () => openNewTaskModal('todo'));

    Object.entries(dom.quickAddBtns).forEach(([col, btn]) => {
      btn.addEventListener('click', () => openNewTaskModal(col));
    });

    // Data Dropdown Menu
    dom.boardMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willOpen = dom.boardMenuDropdown.hidden;
      dom.boardMenuDropdown.hidden = !willOpen;
      dom.boardMenuBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!dom.boardMenuDropdown.hidden && !e.target.closest('.data-menu-wrapper')) {
        closeBoardDropdown();
      }
    });

    dom.exportJsonBtn.addEventListener('click', exportBoardJson);
    dom.importJsonBtn.addEventListener('click', () => {
      closeBoardDropdown();
      dom.importFileInput.click();
    });
    dom.importFileInput.addEventListener('change', () => {
      const file = dom.importFileInput.files && dom.importFileInput.files[0];
      handleImportJsonFile(file);
    });
    dom.resetDemoBtn.addEventListener('click', resetDemoBoard);

    // Theme toggle
    dom.themeToggleBtn.addEventListener('click', () => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      saveState();
    });

    // Delegated Task Card Actions
    dom.kanbanGrid.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const cardEl = actionEl.closest('.task-card');
      if (!cardEl) return;
      const taskId = cardEl.dataset.taskId;
      const action = actionEl.dataset.action;

      if (action === 'edit-task') {
        openEditTaskModal(taskId);
      } else if (action === 'focus-task') {
        selectActiveFocusTask(taskId, true);
      } else if (action === 'move-left') {
        stepTaskColumn(taskId, -1);
      } else if (action === 'move-right') {
        stepTaskColumn(taskId, 1);
      } else if (action === 'expand-checklist') {
        if (expandedCardChecklists.has(taskId)) {
          expandedCardChecklists.delete(taskId);
        } else {
          expandedCardChecklists.add(taskId);
        }
        renderBoard();
      } else if (action === 'toggle-subtask') {
        const subId = actionEl.dataset.subtaskId;
        const task = state.tasks.find(t => t.id === taskId);
        if (task) {
          const sub = task.subtasks.find(s => s.id === subId);
          if (sub) {
            sub.done = actionEl.checked;
            saveState();
            renderBoard();
          }
        }
      }
    });

    // Modal events
    dom.closeModalBtn.addEventListener('click', closeTaskModal);
    dom.cancelModalBtn.addEventListener('click', closeTaskModal);
    dom.taskModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.taskModalBackdrop) {
        closeTaskModal();
      }
    });

    dom.addSubtaskBtn.addEventListener('click', addDraftSubtask);
    dom.newSubtaskInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addDraftSubtask();
      }
    });

    dom.modalSubtasksList.addEventListener('change', (e) => {
      const subId = e.target.dataset.subId;
      if (!subId) return;
      const item = modalDraftSubtasks.find(s => s.id === subId);
      if (item) {
        item.done = e.target.checked;
        renderModalSubtasks();
      }
    });

    dom.modalSubtasksList.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('[data-remove-sub-id]');
      if (!removeBtn) return;
      const subId = removeBtn.dataset.removeSubId;
      modalDraftSubtasks = modalDraftSubtasks.filter(s => s.id !== subId);
      renderModalSubtasks();
    });

    dom.taskForm.addEventListener('submit', handleSaveTask);
    dom.deleteTaskBtn.addEventListener('click', handleDeleteCurrentTask);

    // Pomodoro Controls
    dom.modeFocusBtn.addEventListener('click', () => switchTimerMode('focus', false));
    dom.modeShortBtn.addEventListener('click', () => switchTimerMode('shortBreak', false));
    dom.modeLongBtn.addEventListener('click', () => switchTimerMode('longBreak', false));

    dom.timerStartBtn.addEventListener('click', () => {
      if (timerRuntime.isRunning) {
        pauseTimer();
      } else {
        startTimer();
      }
    });

    dom.timerResetBtn.addEventListener('click', resetTimer);
    dom.timerSkipBtn.addEventListener('click', skipTimerStage);

    dom.pomodoroMuteBtn.addEventListener('click', () => {
      state.pomodoro.muted = !state.pomodoro.muted;
      saveState();
      renderTimerUI();
      showToast(state.pomodoro.muted ? 'Звук таймера вимкнено' : 'Звук таймера увімкнено');
    });

    dom.activeTaskSelect.addEventListener('change', () => {
      selectActiveFocusTask(dom.activeTaskSelect.value, false);
    });

    // Pomodoro Settings Form
    dom.pomodoroSettingsToggleBtn.addEventListener('click', () => {
      const willOpen = dom.pomodoroSettingsPanel.hidden;
      if (willOpen) {
        dom.settingFocusMin.value = String(state.pomodoro.durations.focus);
        dom.settingShortMin.value = String(state.pomodoro.durations.shortBreak);
        dom.settingLongMin.value = String(state.pomodoro.durations.longBreak);
      }
      dom.pomodoroSettingsPanel.hidden = !willOpen;
      dom.pomodoroSettingsToggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    dom.cancelTimerSettingsBtn.addEventListener('click', () => {
      dom.pomodoroSettingsPanel.hidden = true;
      dom.pomodoroSettingsToggleBtn.setAttribute('aria-expanded', 'false');
    });

    dom.pomodoroSettingsPanel.addEventListener('submit', (e) => {
      e.preventDefault();
      const focusMin = Math.min(120, Math.max(1, parseInt(dom.settingFocusMin.value, 10) || 25));
      const shortMin = Math.min(45, Math.max(1, parseInt(dom.settingShortMin.value, 10) || 5));
      const longMin = Math.min(90, Math.max(1, parseInt(dom.settingLongMin.value, 10) || 15));

      state.pomodoro.durations = {
        focus: focusMin,
        shortBreak: shortMin,
        longBreak: longMin
      };
      saveState();

      dom.pomodoroSettingsPanel.hidden = true;
      dom.pomodoroSettingsToggleBtn.setAttribute('aria-expanded', 'false');

      if (!timerRuntime.isRunning) {
        timerRuntime.totalSeconds = getModeDurationSeconds(timerRuntime.mode);
        timerRuntime.remainingSeconds = timerRuntime.totalSeconds;
      }
      renderTimerUI();
      showToast('Тривалість таймера оновлено');
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.taskModalBackdrop.hidden) {
          closeTaskModal();
          return;
        }
        if (!dom.boardMenuDropdown.hidden) {
          closeBoardDropdown();
          return;
        }
        if (!dom.pomodoroSettingsPanel.hidden) {
          dom.pomodoroSettingsPanel.hidden = true;
          dom.pomodoroSettingsToggleBtn.setAttribute('aria-expanded', 'false');
        }
        return;
      }

      const tag = document.activeElement ? document.activeElement.tagName : '';
      const isTypingField = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) ||
        (document.activeElement && document.activeElement.isContentEditable);

      if (isTypingField || !dom.taskModalBackdrop.hidden) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'KeyN' || e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openNewTaskModal('todo');
      } else if (e.key === '/') {
        e.preventDefault();
        dom.searchInput.focus();
      }
    });
  }

  /* ========================================================================
     Initialization
     ======================================================================== */

  function init() {
    applyTheme(state.theme);
    setupDragAndDrop();
    bindEvents();
    renderBoard();
    renderTimerUI();
  }

  init();
})();
