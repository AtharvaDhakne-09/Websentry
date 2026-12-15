<?php
$file = $_GET['file'] ?? 'readme.txt';
$baseDir = __DIR__ . '/uploads/';

// VULNERABILITY: Path Traversal without basename/realpath containment check (CWE-22)
$targetPath = $baseDir . $file;
if (!file_exists($targetPath)) {
    http_response_code(404);
    echo "File not found";
    exit;
}

header('Content-Type: text/plain');
echo file_get_contents($targetPath);
