# mind

Каталог пословиц и цитат с фильтрами по теме и автору.

## Структура

| Путь                       | Назначение                                                       |
| -------------------------- | ---------------------------------------------------------------- |
| `index.html`, `index.js`   | Страница: загрузка данных, фильтры, таблица (Bootstrap 5)        |
| `server/get_phrases.php`   | Читает `data/data.csv` и отдаёт JSON                             |
| `data/data.csv`            | Данные: `Тема;Автор;Выражение`, UTF-8 без BOM, переводы строк LF |
| `scripts/validate-data.js` | Проверка `data.csv`                                              |

Фильтры сохраняются в адресе страницы (`?topic=…&author=…`), такой ссылкой можно поделиться.

## Запуск локально

Нужен PHP 7.4 или новее:

```sh
php -S localhost:8000
```

и откройте http://localhost:8000.

## Проверки

Нужен Node.js 20 или новее:

```sh
npm install
npm run check          # ESLint, Prettier и проверка data.csv
npm run format         # исправить форматирование
npm run validate-data  # только проверка data.csv
```

Те же проверки и `php -l` запускаются в GitHub Actions при каждом push и pull request.

## Как добавить пословицу

Добавьте строку в `data/data.csv`: `тема;автор;выражение`. Если в выражении есть `;`,
возьмите его в двойные кавычки. Затем запустите `npm run validate-data`.

Если меняете формат ответа `server/get_phrases.php`, увеличьте `RESPONSE_FORMAT_VERSION`
в `server/config.php` и параметр `v` в `DATA_URL` в `index.js`.
