// Проверка data/data.csv: кодировка, формат строк, пустые поля, лишние пробелы, дубликаты.
// Запуск: npm run validate-data. При ошибках завершается с кодом 1.

import { readFileSync } from 'node:fs';

import { HEADER, parseCsv } from '../csv.js';

const FILE = new URL('../data/data.csv', import.meta.url);

const content = readFileSync(FILE, 'utf8');
const errors = [];
const warnings = [];

if (content.startsWith('\uFEFF')) {
  errors.push('файл начинается с BOM — сохраните его как UTF-8 без BOM');
}
if (content.includes('\r')) {
  errors.push('в файле есть переводы строк CRLF — нужны LF');
}

const [header, ...rows] = parseCsv(content);

if (header?.join(';') !== HEADER.join(';')) {
  errors.push(`заголовок должен быть «${HEADER.join(';')}»`);
}

const seenRows = new Map();
const seenTexts = new Map();

rows.forEach((fields, index) => {
  const line = `запись ${index + 2}`;

  if (fields.length === 1 && fields[0] === '') {
    return; // пустая строка в конце файла
  }
  if (fields.length !== HEADER.length) {
    errors.push(`${line}: полей ${fields.length}, ожидалось ${HEADER.length}`);
    return;
  }

  fields.forEach((value, column) => {
    const name = HEADER[column];
    if (value.trim() === '') {
      errors.push(`${line}: пустое поле «${name}»`);
    } else if (value !== value.trim() || value.includes('  ')) {
      errors.push(`${line}: лишние пробелы в поле «${name}»`);
    }
  });

  const key = fields.join(';');
  if (seenRows.has(key)) {
    errors.push(`${line}: точный дубликат записи ${seenRows.get(key)}`);
    return;
  }
  seenRows.set(key, index + 2);

  // Одно выражение под разными темами или авторами может быть намеренным — только предупреждаем
  const text = fields[2];
  if (seenTexts.has(text)) {
    warnings.push(`${line}: то же выражение, что в записи ${seenTexts.get(text)}, но другая тема или автор`);
  } else {
    seenTexts.set(text, index + 2);
  }
});

for (const warning of warnings) {
  console.warn(`предупреждение: ${warning}`);
}
for (const error of errors) {
  console.error(`ошибка: ${error}`);
}

if (errors.length > 0) {
  console.error(`\ndata/data.csv: ошибок ${errors.length}`);
  process.exit(1);
}
console.log(`data/data.csv: OK, записей ${rows.filter((r) => r.length === HEADER.length).length}`);
