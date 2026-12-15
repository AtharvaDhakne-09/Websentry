<?php
// Functional test suite for ShopSecure Demo (PHP)
// Usage: php tests/run_tests.php [base_url]
$baseUrl = rtrim($argv[1] ?? getenv('TARGET_URL') ?: 'http://127.0.0.1:8080', '/');

function http_get(string $url): array {
    $ctx = stream_context_create([
        'http' => [
            'method' => 'GET',
            'ignore_errors' => true,
            'timeout' => 5,
        ]
    ]);
    $body = @file_get_contents($url, false, $ctx);
    $status = 0;
    if (isset($http_response_header[0]) && preg_match('/HTTP\/\S+\s+(\d+)/', $http_response_header[0], $m)) {
        $status = intval($m[1]);
    }
    return [$status, $body === false ? '' : $body];
}

$failures = [];

// 1. Products endpoint returns electronics
[$status, $body] = http_get("$baseUrl/products.php?category=electronics");
$json = json_decode($body, true);
if ($status !== 200 || empty($json['ok']) || count($json['products'] ?? []) < 2) {
    $failures[] = "products.php failed: status=$status body=$body";
}

// 2. Search endpoint renders benign query
[$status, $body] = http_get("$baseUrl/search.php?q=keyboard");
if ($status !== 200 || strpos($body, 'keyboard') === false) {
    $failures[] = "search.php failed: status=$status";
}

// 3. Diagnostics endpoint handles localhost
[$status, $body] = http_get("$baseUrl/diagnostics.php?host=localhost");
$json = json_decode($body, true);
if ($status !== 200 || empty($json['ok']) || strpos($json['output'] ?? '', 'localhost') === false) {
    $failures[] = "diagnostics.php failed: status=$status body=$body";
}

// 4. Download endpoint serves readme.txt
[$status, $body] = http_get("$baseUrl/download.php?file=readme.txt");
if ($status !== 200 || strpos($body, 'Welcome to ShopSecure Demo') === false) {
    $failures[] = "download.php failed: status=$status";
}

// 5. Session endpoint works with JSON or guest fallback
[$status, $body] = http_get("$baseUrl/session.php");
$json = json_decode($body, true);
if ($status !== 200 || empty($json['ok'])) {
    $failures[] = "session.php failed: status=$status body=$body";
}

if (!empty($failures)) {
    fwrite(STDERR, "Functional tests FAILED:\n" . implode("\n", $failures) . "\n");
    exit(1);
}

echo "All 5 ShopSecure PHP functional tests PASSED.\n";
exit(0);
