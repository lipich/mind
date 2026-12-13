// Каталог пословиц: загрузка, фильтрация по теме и автору, вывод таблицы.

/**
 * @typedef {object} Phrase
 * @property {string} topic
 * @property {string} author
 * @property {string} text
 */

/**
 * @typedef {object} Filters
 * @property {string} topic  пустая строка — «все темы»
 * @property {string} author пустая строка — «все авторы»
 */

// Параметр v должен совпадать с RESPONSE_FORMAT_VERSION в server/config.php:
// при смене формата ответа новый адрес не возьмёт старый ответ из кэша браузера.
const DATA_URL = 'server/get_phrases.php?v=2';

/** Значение пункта «Все» в фильтрах */
const ALL = '';

const collator = new Intl.Collator('ru');
const numberFormat = new Intl.NumberFormat('ru-RU');

const elements = {
  topic: /** @type {HTMLSelectElement} */ (document.getElementById('filter-topic')),
  author: /** @type {HTMLSelectElement} */ (document.getElementById('filter-author')),
  shown: /** @type {HTMLElement} */ (document.getElementById('count-shown')),
  total: /** @type {HTMLElement} */ (document.getElementById('count-total')),
  loading: /** @type {HTMLElement} */ (document.getElementById('loading')),
  error: /** @type {HTMLElement} */ (document.getElementById('error')),
  tbody: /** @type {HTMLElement} */ (document.getElementById('phrases')),
};

/** @type {Phrase[]} */
let phrases = [];

/** @type {Filters} */
const filters = readFiltersFromUrl();

init();

async function init() {
  try {
    phrases = await loadPhrases();
  } catch (error) {
    console.error(error);
    showError(error instanceof Error ? error.message : String(error));
    return;
  } finally {
    elements.loading.remove();
  }

  elements.topic.addEventListener('change', () => setFilter('topic', elements.topic.value));
  elements.author.addEventListener('change', () => setFilter('author', elements.author.value));
  elements.topic.disabled = false;
  elements.author.disabled = false;

  render();
}

/** @returns {Promise<Phrase[]>} */
async function loadPhrases() {
  let response;
  try {
    response = await fetch(DATA_URL);
  } catch {
    throw new Error('Не удалось загрузить пословицы. Проверьте подключение и обновите страницу.');
  }

  /** @type {{ data?: Phrase[], error?: string } | null} */
  const body = await response.json().catch(() => null);

  if (!response.ok || !body || !Array.isArray(body.data)) {
    throw new Error(body?.error ?? `Не удалось загрузить пословицы (ошибка ${response.status}).`);
  }
  return body.data;
}

/**
 * @param {keyof Filters} name
 * @param {string} value
 */
function setFilter(name, value) {
  filters[name] = value;
  writeFiltersToUrl();
  render();
}

function render() {
  // Список тем зависит от выбранного автора, список авторов — от выбранной темы
  const topics = uniqueSorted(
    phrases.filter((p) => matches(p, { topic: ALL, author: filters.author })).map((p) => p.topic),
  );
  const authors = uniqueSorted(
    phrases.filter((p) => matches(p, { topic: filters.topic, author: ALL })).map((p) => p.author),
  );

  // Значение из старой ссылки может отсутствовать в данных — сбрасываем его
  if (filters.topic !== ALL && !topics.includes(filters.topic)) {
    setFilter('topic', ALL);
    return;
  }
  if (filters.author !== ALL && !authors.includes(filters.author)) {
    setFilter('author', ALL);
    return;
  }

  renderOptions(elements.topic, topics, filters.topic);
  renderOptions(elements.author, authors, filters.author);

  const visible = phrases.filter((p) => matches(p, filters));
  renderTable(visible);

  elements.shown.textContent = numberFormat.format(visible.length);
  elements.total.textContent = numberFormat.format(phrases.length);
}

/**
 * @param {Phrase} phrase
 * @param {Filters} by
 */
function matches(phrase, by) {
  return (by.topic === ALL || phrase.topic === by.topic) && (by.author === ALL || phrase.author === by.author);
}

/** @param {string[]} values */
function uniqueSorted(values) {
  return [...new Set(values)].sort(collator.compare);
}

/**
 * @param {HTMLSelectElement} select
 * @param {string[]} values
 * @param {string} selected
 */
function renderOptions(select, values, selected) {
  // new Option() задаёт текст через textContent — без риска XSS
  select.replaceChildren(new Option('Все', ALL), ...values.map((value) => new Option(value, value)));
  select.value = selected;
}

/** @param {Phrase[]} rows */
function renderTable(rows) {
  // Собираем строки в DocumentFragment и вставляем за один раз:
  // при 2000+ строк это заметно быстрее, чем вставка по одной
  const fragment = document.createDocumentFragment();

  for (const { topic, author, text } of rows) {
    const tr = document.createElement('tr');
    for (const value of [topic, author, text]) {
      const td = document.createElement('td');
      td.textContent = value;
      tr.append(td);
    }
    fragment.append(tr);
  }

  elements.tbody.replaceChildren(fragment);
}

/** @param {string} message */
function showError(message) {
  elements.error.textContent = message;
  elements.error.classList.remove('d-none');
}

/** @returns {Filters} */
function readFiltersFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return {
    topic: params.get('topic') ?? ALL,
    author: params.get('author') ?? ALL,
  };
}

// Фильтры хранятся в адресе страницы, чтобы выборкой можно было поделиться ссылкой
function writeFiltersToUrl() {
  const url = new URL(window.location.href);
  for (const name of /** @type {const} */ (['topic', 'author'])) {
    if (filters[name] === ALL) {
      url.searchParams.delete(name);
    } else {
      url.searchParams.set(name, filters[name]);
    }
  }
  window.history.replaceState(null, '', url);
}
