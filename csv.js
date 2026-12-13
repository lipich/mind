// Разбор data/data.csv. Используется и страницей (index.js), и проверкой данных (scripts/validate-data.js).

/** Ожидаемый заголовок файла */
export const HEADER = ['Тема', 'Автор', 'Выражение'];

/**
 * @typedef {object} Phrase
 * @property {string} topic
 * @property {string} author
 * @property {string} text
 */

/**
 * Разбор CSV по RFC 4180: поля в кавычках могут содержать разделитель, перевод строки и "".
 * BOM в начале и переводы строк CRLF допускаются.
 *
 * @param {string} text
 * @param {string} [delimiter]
 * @returns {string[][]}
 */
export function parseCsv(text, delimiter = ';') {
  const result = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  if (text.startsWith('﻿')) {
    text = text.slice(1);
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === '') {
      inQuotes = true;
    } else if (char === delimiter) {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      result.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    result.push(row);
  }
  return result;
}

/**
 * Превращает содержимое data.csv в список пословиц: пропускает заголовок,
 * пустые строки и строки с неверным числом полей, обрезает пробелы.
 *
 * @param {string} text
 * @returns {Phrase[]}
 */
export function parsePhrases(text) {
  return parseCsv(text)
    .slice(1)
    .filter((fields) => fields.length === HEADER.length)
    .map(([topic, author, phrase]) => ({ topic: topic.trim(), author: author.trim(), text: phrase.trim() }));
}
