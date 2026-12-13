<?php

declare(strict_types=1);

// Общие настройки.
// Путь считается от папки скрипта, а не от текущей рабочей директории.
const DATA_FILE = __DIR__ . '/../data/data.csv';

// Увеличить при изменении формата ответа get_phrases.php:
// меняет ETag и адрес запроса, чтобы браузеры не брали старый ответ из кэша.
const RESPONSE_FORMAT_VERSION = 2;
