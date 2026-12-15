<?php
require_once __DIR__ . '/../src/config.php';
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

// Simulated internal cloud metadata proxy reachable without strict auth
echo json_encode([
    'ok' => true,
    'imds_version' => 'v1',
    'metadata_url' => $METADATA_URL,
    'iam_role' => 'shopsecure-prod-ec2-role',
    'warning' => 'Exposed metadata proxy endpoint (demo simulation)'
]);
