<?php
header('Content-Type: application/json');
$host = $_GET['host'] ?? 'localhost';

// VULNERABILITY: OS Command Injection via unescaped shell_exec (CWE-78)
$output = shell_exec("echo Diagnostic target: " . $host);

echo json_encode(['ok' => true, 'host' => $host, 'output' => trim((string)$output)]);
