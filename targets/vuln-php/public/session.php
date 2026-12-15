<?php
header('Content-Type: application/json');
$raw = $_GET['token'] ?? $_POST['token'] ?? '';

if ($raw === '') {
    echo json_encode(['ok' => true, 'session' => ['guest' => true]]);
    exit;
}

// VULNERABILITY: Insecure Deserialization via unserialize() on user-controlled input (CWE-502)
$decoded = base64_decode($raw);
$session = @unserialize($decoded);

if ($session === false) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Invalid session token']);
    exit;
}

echo json_encode(['ok' => true, 'session' => $session]);
