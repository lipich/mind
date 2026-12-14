// Каталог пословиц: загрузка, фильтрация по теме, автору и тексту, вывод таблицы.

import { parsePhrases } from './csv.js?v=dev';

/** @typedef {import('./csv.js').Phrase} Phrase */

/**
 * @typedef {object} Filters
 * @property {string} topic  пустая строка — «все темы»
 * @property {string} author пустая строка — «все авторы»
 * @property {string} query  строка поиска по тексту пословицы, пустая — без поиска
 */

// Данные — статический файл: сервер сам отдаёт ETag/Last-Modified,
// а cache: 'no-cache' заставляет браузер каждый раз сверяться с сервером
// (если файл не менялся, придёт короткий ответ 304, а не весь файл).
const DATA_URL = 'data/data.csv';

/** Значение пункта «Все» в фильтрах */
const ALL = '';

/** Названия параметров в адресе страницы для каждого фильтра */
const URL_PARAMS = /** @type {const} */ ({ topic: 'topic', author: 'author', query: 'q' });

/** Задержка перед поиском, мс: таблица не перерисовывается на каждое нажатие клавиши */
const SEARCH_DELAY = 150;

const collator = new Intl.Collator('ru');
const numberFormat = new Intl.NumberFormat('ru-RU');

const elements = {
  topic: /** @type {HTMLSelectElement} */ (document.getElementById('filter-topic')),
  author: /** @type {HTMLSelectElement} */ (document.getElementById('filter-author')),
  query: /** @type {HTMLInputElement} */ (document.getElementById('filter-query')),
  form: /** @type {HTMLFormElement} */ (document.getElementById('filters')),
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

  let searchTimer = 0;
  elements.query.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => setFilter('query', elements.query.value), SEARCH_DELAY);
  });
  // Enter в поле поиска не должен отправлять форму и перезагружать страницу
  elements.form.addEventListener('submit', (event) => event.preventDefault());

  elements.query.value = filters.query;
  elements.topic.disabled = false;
  elements.author.disabled = false;
  elements.query.disabled = false;

  render();
}

/** @returns {Promise<Phrase[]>} */
async function loadPhrases() {
  let response;
  try {
    response = await fetch(DATA_URL, { cache: 'no-cache' });
  } catch {
    throw new Error('Не удалось загрузить пословицы. Проверьте подключение и обновите страницу.');
  }

  if (!response.ok) {
    throw new Error(`Не удалось загрузить пословицы (ошибка ${response.status}).`);
  }
  return parsePhrases(await response.text());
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

  const needle = normalize(filters.query.trim());
  const visible = phrases.filter((p) => matches(p, filters) && (needle === '' || normalize(p.text).includes(needle)));
  renderTable(visible);

  elements.shown.textContent = numberFormat.format(visible.length);
  elements.total.textContent = numberFormat.format(phrases.length);
}

/**
 * Совпадение по теме и автору (поиск по тексту проверяется отдельно в render)
 *
 * @param {Phrase} phrase
 * @param {Pick<Filters, 'topic' | 'author'>} by
 */
function matches(phrase, by) {
  return (by.topic === ALL || phrase.topic === by.topic) && (by.author === ALL || phrase.author === by.author);
}

/**
 * Приводит текст к виду для поиска: без учёта регистра, «ё» и «е» не различаются.
 *
 * @param {string} text
 */
function normalize(text) {
  return text.toLocaleLowerCase('ru').replaceAll('ё', 'е');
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
    topic: params.get(URL_PARAMS.topic) ?? ALL,
    author: params.get(URL_PARAMS.author) ?? ALL,
    query: params.get(URL_PARAMS.query) ?? '',
  };
}

// Фильтры хранятся в адресе страницы, чтобы выборкой можно было поделиться ссылкой
function writeFiltersToUrl() {
  const url = new URL(window.location.href);
  for (const [name, param] of Object.entries(URL_PARAMS)) {
    const value = filters[/** @type {keyof Filters} */ (name)].trim();
    if (value === '') {
      url.searchParams.delete(param);
    } else {
      url.searchParams.set(param, value);
    }
  }
  window.history.replaceState(null, '', url);
}
