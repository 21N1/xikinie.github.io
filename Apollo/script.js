const STORAGE_KEY = "waiting-for-the-stars:v1";
const DEFAULT_STAT_LABELS = ["魅力", "智慧", "勇气", "灵性", "技艺", "生命"];
const DIFFICULTIES = {
  low: { label: "低难度", points: 1 },
  medium: { label: "中难度", points: 2 },
  high: { label: "高难度", points: 5 },
  extreme: { label: "超高难度", points: 20 },
};

const fallbackPortrait =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
    <defs>
      <radialGradient id="g" cx="50%" cy="34%" r="70%">
        <stop offset="0" stop-color="#f5ead2"/>
        <stop offset=".45" stop-color="#d5ad5b"/>
        <stop offset="1" stop-color="#641f2b"/>
      </radialGradient>
    </defs>
    <rect width="240" height="240" rx="28" fill="#101923"/>
    <circle cx="120" cy="86" r="44" fill="url(#g)" opacity=".88"/>
    <path d="M48 220c12-58 45-86 72-86s60 28 72 86" fill="#566b42"/>
    <path d="M54 36h132M36 54v132M204 54v132M70 204h100" stroke="#d5ad5b" stroke-width="5" opacity=".7"/>
  </svg>`);

let state = loadState();
let selectedCharacterId = state.characters[0]?.id;
let selectedChartId = state.characters[0]?.charts[0]?.id;
let previousValues = DEFAULT_STAT_LABELS.map(() => 0);

const els = {
  characterList: document.querySelector("#characterList"),
  addCharacterBtn: document.querySelector("#addCharacterBtn"),
  deleteCharacterBtn: document.querySelector("#deleteCharacterBtn"),
  portraitPreview: document.querySelector("#portraitPreview"),
  avatarInput: document.querySelector("#avatarInput"),
  characterName: document.querySelector("#characterName"),
  characterNote: document.querySelector("#characterNote"),
  chartTabs: document.querySelector("#chartTabs"),
  addChartBtn: document.querySelector("#addChartBtn"),
  deleteChartBtn: document.querySelector("#deleteChartBtn"),
  radarCanvas: document.querySelector("#radarCanvas"),
  statsEditor: document.querySelector("#statsEditor"),
  todoForm: document.querySelector("#todoForm"),
  todoTitle: document.querySelector("#todoTitle"),
  todoCharacter: document.querySelector("#todoCharacter"),
  todoChart: document.querySelector("#todoChart"),
  todoStat: document.querySelector("#todoStat"),
  todoDifficulty: document.querySelector("#todoDifficulty"),
  todoList: document.querySelector("#todoList"),
};

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createChart(name, values = [0, 0, 0, 0, 0, 0]) {
  return {
    id: makeId("chart"),
    name,
    dimensions: DEFAULT_STAT_LABELS.map((label, index) => ({
      id: `stat-${index}`,
      label,
      value: values[index] ?? 0,
    })),
  };
}

function defaultState() {
  const firstChart = createChart("星图 I", [42, 64, 38, 78, 54, 46]);
  const secondChart = createChart("圣像花园", [58, 44, 62, 55, 71, 49]);
  const character = {
    id: makeId("person"),
    name: "Asteria",
    note: "在金色马具与夜蓝花冠之间，等待群星给出答案。",
    avatar: fallbackPortrait,
    charts: [firstChart, secondChart],
  };

  return {
    characters: [character],
    todos: [
      {
        id: makeId("todo"),
        title: "整理星象手帐的第一页",
        characterId: character.id,
        chartId: firstChart.id,
        statId: "stat-1",
        difficulty: "medium",
        done: false,
        completedAt: null,
      },
      {
        id: makeId("todo"),
        title: "为花园圣坛补上一枝月桂",
        characterId: character.id,
        chartId: secondChart.id,
        statId: "stat-3",
        difficulty: "high",
        done: false,
        completedAt: null,
      },
    ],
  };
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return defaultState();
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed.characters) || parsed.characters.length === 0) return defaultState();
    return migrateState(parsed);
  } catch {
    return defaultState();
  }
}

function migrateState(nextState) {
  nextState.characters.forEach((character) => {
    character.charts = Array.isArray(character.charts) ? character.charts : [];
    character.charts.forEach((chart) => normalizeChart(chart));
  });

  nextState.todos = Array.isArray(nextState.todos) ? nextState.todos : [];
  nextState.todos.forEach((todo) => {
    if (!todo.statId && todo.stat) {
      const character = nextState.characters.find((item) => item.id === todo.characterId);
      const chart = character?.charts.find((item) => item.id === todo.chartId);
      const matched = chartDimensions(chart).find((dimension) => dimension.label === todo.stat);
      todo.statId = matched?.id ?? "stat-0";
    }
    delete todo.stat;
  });

  return nextState;
}

function normalizeChart(chart) {
  if (Array.isArray(chart.dimensions) && chart.dimensions.length === 6) {
    chart.dimensions = chart.dimensions.map((dimension, index) => ({
      id: dimension.id || `stat-${index}`,
      label: String(dimension.label || DEFAULT_STAT_LABELS[index]).slice(0, 16),
      value: Math.max(0, Number(dimension.value) || 0),
    }));
    delete chart.values;
    return chart;
  }

  const oldValues = chart.values || {};
  chart.dimensions = DEFAULT_STAT_LABELS.map((label, index) => ({
    id: `stat-${index}`,
    label,
    value: Math.max(0, Number(oldValues[label] ?? 0) || 0),
  }));
  delete chart.values;
  return chart;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function currentCharacter() {
  return state.characters.find((character) => character.id === selectedCharacterId) ?? state.characters[0];
}

function currentChart() {
  const character = currentCharacter();
  return character.charts.find((chart) => chart.id === selectedChartId) ?? character.charts[0];
}

function ensureSelection() {
  if (state.characters.length === 0) {
    const fresh = defaultState();
    state.characters = fresh.characters;
  }

  const character = currentCharacter();
  selectedCharacterId = character.id;

  if (!character.charts.length) {
    character.charts.push(createChart("星图 I"));
  }

  character.charts.forEach((chart) => normalizeChart(chart));

  if (!character.charts.some((chart) => chart.id === selectedChartId)) {
    selectedChartId = character.charts[0].id;
  }
}

function render() {
  syncDimensionLabelsFromEditor();
  ensureSelection();
  renderCharacters();
  renderProfile();
  renderChartTabs();
  renderStatsEditor();
  renderTodoSelectors();
  renderTodos();
  drawRadar();
  saveState();
}

function renderCharacters() {
  els.characterList.innerHTML = "";
  state.characters.forEach((character) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `character-card${character.id === selectedCharacterId ? " active" : ""}`;
    button.innerHTML = `
      <img class="tiny-avatar" src="${character.avatar || fallbackPortrait}" alt="" />
      <span><strong>${escapeHtml(character.name)}</strong><span>${character.charts.length} 张星图</span></span>
    `;
    button.addEventListener("click", () => {
      selectedCharacterId = character.id;
      selectedChartId = character.charts[0]?.id;
      previousValues = DEFAULT_STAT_LABELS.map(() => 0);
      render();
    });
    els.characterList.append(button);
  });
}

function renderProfile() {
  const character = currentCharacter();
  els.portraitPreview.src = character.avatar || fallbackPortrait;
  els.characterName.value = character.name;
  els.characterNote.value = character.note || "";
}

function renderChartTabs() {
  const character = currentCharacter();
  els.chartTabs.innerHTML = "";
  character.charts.forEach((chart) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `chart-tab${chart.id === selectedChartId ? " active" : ""}`;
    button.textContent = chart.name;
    button.addEventListener("click", () => {
      selectedChartId = chart.id;
      previousValues = chartDimensions(chart).map((dimension) => dimension.value || 0);
      render();
    });
    els.chartTabs.append(button);
  });
}

function renderStatsEditor() {
  const chart = currentChart();
  els.statsEditor.innerHTML = "";

  const chartName = document.createElement("input");
  chartName.className = "text-input";
  chartName.type = "text";
  chartName.maxLength = 24;
  chartName.value = chart.name;
  chartName.setAttribute("aria-label", "星图名称");
  chartName.addEventListener("input", () => {
    chart.name = chartName.value.trim() || "未命名星图";
    saveState();
    renderChartTabs();
    renderTodoSelectors();
  });
  els.statsEditor.append(chartName);

  chartDimensions(chart).forEach((dimension) => {
    const row = document.createElement("label");
    row.className = "stat-row";
    row.innerHTML = `
      <input class="text-input stat-name-input" data-stat-id="${dimension.id}" type="text" maxlength="16" value="${escapeHtml(dimension.label)}" aria-label="维度名称" />
      <input type="range" min="0" max="160" value="${dimension.value || 0}" aria-label="${escapeHtml(dimension.label)}" />
      <input class="text-input" type="number" min="0" max="999" value="${dimension.value || 0}" aria-label="${escapeHtml(dimension.label)}数值" />
    `;

    const name = row.querySelector(".stat-name-input");
    const range = row.querySelector("input[type='range']");
    const number = row.querySelector("input[type='number']");
    const updateName = () => {
      dimension.label = name.value.trim() || "未命名";
      saveState();
      renderTodoSelectors();
      drawRadar();
    };
    name.addEventListener("input", updateName);
    name.addEventListener("change", updateName);

    const update = (value) => {
      const clean = Math.max(0, Number(value) || 0);
      dimension.value = clean;
      range.value = Math.min(clean, 160);
      number.value = clean;
      saveState();
      drawRadar();
    };
    range.addEventListener("input", () => update(range.value));
    number.addEventListener("input", () => update(number.value));
    els.statsEditor.append(row);
  });
}

function renderTodoSelectors() {
  els.todoCharacter.innerHTML = "";
  state.characters.forEach((character) => {
    els.todoCharacter.add(new Option(character.name, character.id, false, character.id === selectedCharacterId));
  });

  fillChartSelector(els.todoCharacter.value || selectedCharacterId);
  fillStatSelector(els.todoCharacter.value || selectedCharacterId, els.todoChart.value);
}

function fillChartSelector(characterId) {
  const character = state.characters.find((item) => item.id === characterId) ?? currentCharacter();
  els.todoChart.innerHTML = "";
  character.charts.forEach((chart) => {
    els.todoChart.add(new Option(chart.name, chart.id, false, chart.id === selectedChartId));
  });
  fillStatSelector(character.id, els.todoChart.value);
}

function fillStatSelector(characterId, chartId) {
  const character = state.characters.find((item) => item.id === characterId) ?? currentCharacter();
  const chart = character.charts.find((item) => item.id === chartId) ?? character.charts[0];
  els.todoStat.innerHTML = "";
  chartDimensions(chart).forEach((dimension) => {
    els.todoStat.add(new Option(dimension.label, dimension.id));
  });
}

function renderTodos() {
  els.todoList.innerHTML = "";
  const sortedTodos = [...state.todos].sort((a, b) => Number(a.done) - Number(b.done));

  sortedTodos.forEach((todo) => {
    const character = state.characters.find((item) => item.id === todo.characterId);
    const chart = character?.charts.find((item) => item.id === todo.chartId);
    const dimension = chartDimensions(chart).find((item) => item.id === todo.statId);
    const difficulty = DIFFICULTIES[todo.difficulty] ?? DIFFICULTIES.low;
    const item = document.createElement("article");
    item.className = `todo-item${todo.done ? " done" : ""}`;
    item.innerHTML = `
      <div>
        <p class="todo-title">${escapeHtml(todo.title)}</p>
        <p class="todo-meta">
          ${escapeHtml(character?.name || "未知人物")} / ${escapeHtml(chart?.name || "未知星图")} / ${escapeHtml(dimension?.label || "未知维度")}
          / ${difficulty.label} +${difficulty.points}
          ${todo.done ? ` / 已完成 ${new Date(todo.completedAt).toLocaleDateString("zh-CN")}` : ""}
        </p>
      </div>
      <button class="complete-button" type="button" ${todo.done ? "disabled" : ""}>
        ${todo.done ? "已完成" : "完成"}
      </button>
    `;
    item.querySelector("button").addEventListener("click", () => completeTodo(todo.id));
    els.todoList.append(item);
  });
}

function drawRadar() {
  const canvas = els.radarCanvas;
  const ctx = canvas.getContext("2d");
  const chart = currentChart();
  const dimensions = chartDimensions(chart);
  const values = dimensions.map((dimension) => dimension.value || 0);
  const rawMax = Math.max(...values);
  const maxValue = rawMax > 0 ? rawMax : 100;
  const size = canvas.width;
  const center = size / 2;
  const radius = size * 0.36;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(center, center);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 5; ring += 1) {
    drawPolygon(ctx, (radius * ring) / 5);
    ctx.stroke();
  }

  for (let index = 0; index < dimensions.length; index += 1) {
    const angle = getAngle(index);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.font = "600 20px 'Noto Serif SC', serif";
    ctx.textAlign = x < -4 ? "right" : x > 4 ? "left" : "center";
    ctx.textBaseline = y < -4 ? "bottom" : y > 4 ? "top" : "middle";
    ctx.fillText(dimensions[index].label, Math.cos(angle) * (radius + 28), Math.sin(angle) * (radius + 28));
  }

  const gradient = ctx.createRadialGradient(0, 0, 10, 0, 0, radius);
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.28)");
  gradient.addColorStop(0.55, "rgba(190, 220, 255, 0.22)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0.12)");

  ctx.beginPath();
  values.forEach((value, index) => {
    const angle = getAngle(index);
    const valueRadius = radius * Math.min(value / maxValue, 1);
    const x = Math.cos(angle) * valueRadius;
    const y = Math.sin(angle) * valueRadius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
  ctx.lineWidth = 3;
  ctx.stroke();

  values.forEach((value, index) => {
    const angle = getAngle(index);
    const valueRadius = radius * Math.min(value / maxValue, 1);
    const x = Math.cos(angle) * valueRadius;
    const y = Math.sin(angle) * valueRadius;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.stroke();
  });

  ctx.restore();
  previousValues = values;
}

function drawPolygon(ctx, radius) {
  ctx.beginPath();
  const sides = chartDimensions(currentChart()).length;
  for (let index = 0; index < sides; index += 1) {
    const angle = getAngle(index);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function getAngle(index) {
  return -Math.PI / 2 + (Math.PI * 2 * index) / chartDimensions(currentChart()).length;
}

function completeTodo(todoId) {
  const todo = state.todos.find((item) => item.id === todoId);
  if (!todo || todo.done) return;

  const character = state.characters.find((item) => item.id === todo.characterId);
  const chart = character?.charts.find((item) => item.id === todo.chartId);
  if (!chart) return;
  const dimension = chartDimensions(chart).find((item) => item.id === todo.statId);
  if (!dimension) return;

  const difficulty = DIFFICULTIES[todo.difficulty] ?? DIFFICULTIES.low;
  dimension.value = (dimension.value || 0) + difficulty.points;
  todo.done = true;
  todo.completedAt = new Date().toISOString();
  selectedCharacterId = character.id;
  selectedChartId = chart.id;
  render();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function syncDimensionLabelsFromEditor() {
  if (!els?.statsEditor || !selectedChartId) return;
  const chart = currentChart();
  if (!chart) return;
  const inputs = els.statsEditor.querySelectorAll(".stat-name-input");
  if (!inputs.length) return;

  inputs.forEach((input) => {
    const dimension = chartDimensions(chart).find((item) => item.id === input.dataset.statId);
    if (dimension) {
      dimension.label = input.value.trim() || "未命名";
    }
  });
}

els.addCharacterBtn.addEventListener("click", () => {
  const count = state.characters.length + 1;
  const chart = createChart("星图 I");
  const character = {
    id: makeId("person"),
    name: `Stargazer ${count}`,
    note: "新的等待者正在靠近群星。",
    avatar: fallbackPortrait,
    charts: [chart],
  };
  state.characters.push(character);
  selectedCharacterId = character.id;
  selectedChartId = chart.id;
  render();
});

els.deleteCharacterBtn.addEventListener("click", () => {
  if (state.characters.length <= 1) return;
  state.characters = state.characters.filter((character) => character.id !== selectedCharacterId);
  state.todos = state.todos.filter((todo) => todo.characterId !== selectedCharacterId);
  selectedCharacterId = state.characters[0].id;
  selectedChartId = state.characters[0].charts[0].id;
  render();
});

els.characterName.addEventListener("input", () => {
  currentCharacter().name = els.characterName.value.trim() || "未命名人物";
  renderCharacters();
  renderTodoSelectors();
  saveState();
});

els.characterNote.addEventListener("input", () => {
  currentCharacter().note = els.characterNote.value;
  saveState();
});

els.avatarInput.addEventListener("change", () => {
  const file = els.avatarInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    currentCharacter().avatar = reader.result;
    render();
  });
  reader.readAsDataURL(file);
});

els.addChartBtn.addEventListener("click", () => {
  const character = currentCharacter();
  const chart = createChart(`星图 ${character.charts.length + 1}`);
  character.charts.push(chart);
  selectedChartId = chart.id;
  render();
});

els.deleteChartBtn.addEventListener("click", () => {
  const character = currentCharacter();
  if (character.charts.length <= 1) return;
  character.charts = character.charts.filter((chart) => chart.id !== selectedChartId);
  state.todos = state.todos.filter((todo) => todo.chartId !== selectedChartId);
  selectedChartId = character.charts[0].id;
  render();
});

els.todoCharacter.addEventListener("change", () => {
  fillChartSelector(els.todoCharacter.value);
});

els.todoChart.addEventListener("change", () => {
  fillStatSelector(els.todoCharacter.value, els.todoChart.value);
});

els.todoForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = els.todoTitle.value.trim();
  if (!title) return;
  state.todos.unshift({
    id: makeId("todo"),
    title,
    characterId: els.todoCharacter.value,
    chartId: els.todoChart.value,
    statId: els.todoStat.value,
    difficulty: els.todoDifficulty.value,
    done: false,
    completedAt: null,
  });
  els.todoTitle.value = "";
  render();
});

render();

function chartDimensions(chart) {
  if (!chart) return [];
  normalizeChart(chart);
  return chart.dimensions;
}
