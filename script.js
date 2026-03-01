const STORAGE_KEY = 'habitTrackerData';
const FREE_HABIT_LIMIT = 4;
const PREMIUM_CODE = 'PREMIUM2026RUS';

const todayISO = () => new Date().toISOString().slice(0, 10);
const formatDate = (date) =>
  new Date(date).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

const defaultState = {
  habits: [],
  history: {},
  isPremium: false,
  premiumDate: null,
  theme: 'light'
};

let state = loadState();
let editHabitId = null;

const els = {
  tabBtns: document.querySelectorAll('.tab-btn'),
  tabPanels: document.querySelectorAll('.tab-panel'),
  todayHabits: document.getElementById('today-habits'),
  habitsList: document.getElementById('habits-list'),
  streakValue: document.getElementById('streak-value'),
  markDayBtn: document.getElementById('mark-day-btn'),
  habitCounter: document.getElementById('habit-counter'),
  stats7: document.getElementById('stats-7'),
  stats30: document.getElementById('stats-30'),
  stats90: document.getElementById('stats-90'),
  stats365: document.getElementById('stats-365'),
  todayDate: document.getElementById('today-date'),
  themeToggle: document.getElementById('theme-toggle'),
  premiumTeaser: document.getElementById('premium-teaser'),
  premiumTools: document.getElementById('premium-tools'),
  adCard: document.getElementById('ad-card'),
  openAddHabit: document.getElementById('open-add-habit'),
  openPaywall: document.getElementById('open-paywall'),
  openActivation: document.getElementById('open-activation'),
  paywallActivationBtn: document.getElementById('paywall-activation-btn'),
  exportJson: document.getElementById('export-json'),
  exportCsv: document.getElementById('export-csv'),
  overlay: document.getElementById('modal-overlay'),
  addModal: document.getElementById('add-modal'),
  paywallModal: document.getElementById('paywall-modal'),
  activationModal: document.getElementById('activation-modal'),
  habitNameInput: document.getElementById('habit-name-input'),
  saveHabitBtn: document.getElementById('save-habit-btn'),
  activationInput: document.getElementById('activation-input'),
  activatePremiumBtn: document.getElementById('activate-premium-btn')
};

init();

function init() {
  applyTheme();
  bindEvents();
  els.todayDate.textContent = formatDate(new Date());
  renderAll();
}

function bindEvents() {
  els.tabBtns.forEach((button) => {
    button.addEventListener('click', () => switchTab(button.dataset.target));
  });

  els.themeToggle.addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    saveState();
    applyTheme();
  });

  els.markDayBtn.addEventListener('click', () => {
    const checkedIds = Array.from(
      els.todayHabits.querySelectorAll('input[type="checkbox"]:checked')
    ).map((input) => input.value);
    state.history[todayISO()] = checkedIds;
    saveState();
    renderAll();
    alert('День успешно отмечен!');
  });

  els.openAddHabit.addEventListener('click', () => {
    if (!state.isPremium && state.habits.length >= FREE_HABIT_LIMIT) {
      openModal('paywall');
      return;
    }
    editHabitId = null;
    els.habitNameInput.value = '';
    openModal('add');
  });

  els.saveHabitBtn.addEventListener('click', saveHabitFromModal);

  els.habitsList.addEventListener('click', (event) => {
    const actionBtn = event.target.closest('button[data-action]');
    if (!actionBtn) return;

    const habitId = actionBtn.dataset.id;
    const habit = state.habits.find((item) => item.id === habitId);

    if (actionBtn.dataset.action === 'edit' && habit) {
      editHabitId = habitId;
      els.habitNameInput.value = habit.name;
      openModal('add');
    }

    if (actionBtn.dataset.action === 'delete') {
      state.habits = state.habits.filter((item) => item.id !== habitId);
      Object.keys(state.history).forEach((day) => {
        state.history[day] = state.history[day].filter((id) => id !== habitId);
      });
      saveState();
      renderAll();
    }
  });

  els.openPaywall.addEventListener('click', () => openModal('paywall'));
  els.openActivation.addEventListener('click', () => openModal('activation'));
  els.paywallActivationBtn.addEventListener('click', () => openModal('activation'));

  els.activatePremiumBtn.addEventListener('click', activatePremium);

  els.exportJson.addEventListener('click', () => exportData('json'));
  els.exportCsv.addEventListener('click', () => exportData('csv'));

  els.overlay.addEventListener('click', (event) => {
    if (event.target === els.overlay || event.target.hasAttribute('data-close-modal')) {
      closeModals();
    }
  });
}

function switchTab(target) {
  els.tabBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.target === target));
  els.tabPanels.forEach((panel) => panel.classList.toggle('active', panel.dataset.tab === target));
}

function renderAll() {
  renderHabits();
  renderTodayChecklist();
  renderStats();
  renderPremiumUI();
  renderStreak();
}

function renderHabits() {
  els.habitCounter.textContent = state.isPremium
    ? `${state.habits.length} / ∞`
    : `${state.habits.length} / ${FREE_HABIT_LIMIT}`;

  if (!state.habits.length) {
    els.habitsList.innerHTML = '<li class="empty">Пока нет привычек. Добавьте первую!</li>';
    return;
  }

  els.habitsList.innerHTML = state.habits
    .map(
      (habit) => `
      <li class="habit-item">
        <div class="habit-left">
          <span>🎯</span>
          <span class="habit-title">${escapeHtml(habit.name)}</span>
        </div>
        <div class="actions">
          <button class="icon-btn" data-action="edit" data-id="${habit.id}">✏️</button>
          <button class="icon-btn btn-danger" data-action="delete" data-id="${habit.id}">🗑</button>
        </div>
      </li>`
    )
    .join('');
}

function renderTodayChecklist() {
  if (!state.habits.length) {
    els.todayHabits.innerHTML = '<li class="empty">Добавьте привычки на вкладке «Привычки».</li>';
    return;
  }

  const doneToday = new Set(state.history[todayISO()] || []);

  els.todayHabits.innerHTML = state.habits
    .map(
      (habit) => `
      <li class="habit-item">
        <label class="habit-left">
          <input type="checkbox" value="${habit.id}" ${doneToday.has(habit.id) ? 'checked' : ''} />
          <span class="habit-title">${escapeHtml(habit.name)}</span>
        </label>
      </li>`
    )
    .join('');
}

function renderStats() {
  els.stats7.textContent = `${calcCompletion(7)}%`;
  els.stats30.textContent = `${calcCompletion(30)}%`;

  if (state.isPremium) {
    els.stats90.textContent = `${calcCompletion(90)}%`;
    els.stats365.textContent = `${calcCompletion(365)}%`;
  }
}

function renderPremiumUI() {
  els.premiumTeaser.hidden = state.isPremium;
  els.premiumTools.hidden = !state.isPremium;
  els.adCard.hidden = state.isPremium;

  if (!state.isPremium) {
    renderYandexAd();
  }
}

function renderStreak() {
  let streak = 0;
  const cursor = new Date();
  const totalHabits = state.habits.length;

  if (!totalHabits) {
    els.streakValue.textContent = '0';
    return;
  }

  while (true) {
    const dateKey = cursor.toISOString().slice(0, 10);
    const done = (state.history[dateKey] || []).length;
    if (done === totalHabits) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  els.streakValue.textContent = String(streak);
}

function saveHabitFromModal() {
  const name = els.habitNameInput.value.trim();
  if (!name) {
    alert('Введите название привычки.');
    return;
  }

  if (!editHabitId && !state.isPremium && state.habits.length >= FREE_HABIT_LIMIT) {
    closeModals();
    openModal('paywall');
    return;
  }

  if (editHabitId) {
    const habit = state.habits.find((item) => item.id === editHabitId);
    if (habit) habit.name = name;
  } else {
    state.habits.push({
      id: crypto.randomUUID(),
      name,
      createdAt: new Date().toISOString()
    });
  }

  saveState();
  closeModals();
  renderAll();
}

function activatePremium() {
  const enteredCode = els.activationInput.value.trim().toUpperCase();
  if (enteredCode !== PREMIUM_CODE) {
    alert('Неверный код активации.');
    return;
  }

  state.isPremium = true;
  state.premiumDate = new Date().toISOString();
  saveState();
  closeModals();
  renderAll();
  alert('Премиум успешно активирован!');
}

function calcCompletion(days) {
  if (!state.habits.length) return 0;

  let checked = 0;
  let possible = 0;

  for (let i = 0; i < days; i += 1) {
    const day = new Date();
    day.setDate(day.getDate() - i);
    const key = day.toISOString().slice(0, 10);
    checked += (state.history[key] || []).length;
    possible += state.habits.length;
  }

  if (!possible) return 0;
  return Math.round((checked / possible) * 100);
}

function exportData(format) {
  if (!state.isPremium) {
    openModal('paywall');
    return;
  }

  if (format === 'json') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    triggerDownload(blob, 'habit-tracker-export.json');
    return;
  }

  const rows = ['date,habit_id,habit_name,done'];
  Object.keys(state.history)
    .sort()
    .forEach((date) => {
      state.habits.forEach((habit) => {
        const done = state.history[date].includes(habit.id) ? '1' : '0';
        rows.push(`${date},${habit.id},"${habit.name.replaceAll('"', '""')}",${done}`);
      });
    });

  const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'habit-tracker-export.csv');
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function openModal(type) {
  closeModals();
  els.overlay.hidden = false;
  const map = {
    add: els.addModal,
    paywall: els.paywallModal,
    activation: els.activationModal
  };
  map[type].hidden = false;
}

function closeModals() {
  els.overlay.hidden = true;
  els.addModal.hidden = true;
  els.paywallModal.hidden = true;
  els.activationModal.hidden = true;
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  els.themeToggle.textContent = state.theme === 'light' ? '🌙' : '☀️';
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {}
    };
  } catch (error) {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function renderYandexAd() {
  window.yaContextCb = window.yaContextCb || [];
  if (window.__yandexRendered) return;

  window.yaContextCb.push(() => {
    if (window.Ya && window.Ya.Context && window.Ya.Context.AdvManager) {
      window.Ya.Context.AdvManager.render({
        renderTo: 'yandex_rtb',
        blockId: 'R-A-XXXXXX-XX'
      });
      window.__yandexRendered = true;
    }
  });
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}
