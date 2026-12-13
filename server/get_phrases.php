<?php

/**
 * Отдаёт список пословиц из data/data.csv в виде JSON.
 *
 * Успех (200):  {"data": [{"topic": "...", "author": "...", "text": "..."}, ...]}
 * Ошибка (500): {"error": "текст ошибки"}
 */

declare(strict_types=1);

require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');

if (!is_readable(DATA_FILE)) {
    sendError('Файл данных не найден или недоступен для чтения.');
}

// Кэшируем ответ, пока файл данных не менялся: данные обновляются редко,
// нет смысла парсить CSV заново при каждом визите.
$mtime = filemtime(DATA_FILE);
$etag = '"' . md5(RESPONSE_FORMAT_VERSION . ':' . $mtime . ':' . filesize(DATA_FILE)) . '"';

header('Cache-Control: public, max-age=3600');
header('ETag: ' . $etag);
header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');

if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
    http_response_code(304);
    exit;
}

try {
    echo json_encode(['data' => readPhrases(DATA_FILE)], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
} catch (RuntimeException | JsonException $e) {
    sendError('Ошибка загрузки пословиц: ' . $e->getMessage());
}

/**
 * Читает пословицы из CSV (разделитель «;», первая строка — заголовок).
 * Строки с неверным числом полей пропускаются и пишутся в лог ошибок сервера.
 *
 * @return list<array{topic: string, author: string, text: string}>
 */
function readPhrases(string $file): array
{
    $handle = fopen($file, 'rb');
    if ($handle === false) {
        throw new RuntimeException('не удалось открыть файл данных');
    }

    try {
        // Пропускаем заголовок: Тема;Автор;Выражение
        fgetcsv($handle, 0, ';', '"', '');

        $phrases = [];
        $record = 1;
        while (($row = fgetcsv($handle, 0, ';', '"', '')) !== false) {
            $record++;

            // fgetcsv возвращает [null] на пустой строке
            if ($row === [null]) {
                continue;
            }

            if (count($row) !== 3) {
                error_log(sprintf('%s: запись %d пропущена, полей: %d', $file, $record, count($row)));
                continue;
            }

            [$topic, $author, $text] = array_map('trim', $row);
            $phrases[] = ['topic' => $topic, 'author' => $author, 'text' => $text];
        }

        return $phrases;
    } finally {
        fclose($handle);
    }
}

/**
 * Отправляет ошибку с кодом 500 и завершает скрипт.
 * Ошибочный ответ не кэшируется.
 */
function sendError(string $message): void
{
    http_response_code(500);
    header_remove('ETag');
    header_remove('Last-Modified');
    header('Cache-Control: no-store');
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}
