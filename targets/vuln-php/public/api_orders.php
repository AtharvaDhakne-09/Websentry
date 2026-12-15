<?php
require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/config.php';
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

// VULNERABILITY: Missing authentication / relies on leaked static API key + IDOR (CWE-306 / CWE-639)
$providedKey = $_GET['api_key'] ?? $_SERVER['HTTP_X_API_KEY'] ?? '';
$userId = intval($_GET['user_id'] ?? 1);

// Missing strict auth enforcement: allows access without key or with leaked frontend key
$db = get_db();
$stmt = $db->prepare('SELECT id, user_id, item, total, shipping_address FROM orders WHERE user_id = :uid');
$stmt->bindValue(':uid', $userId, SQLITE3_INTEGER);
$res = $stmt->execute();

$orders = [];
while ($row = $res->fetchArray(SQLITE3_ASSOC)) {
    $orders[] = $row;
}

echo json_encode([
    'ok' => true,
    'authenticated_with_key' => ($providedKey === $ADMIN_API_KEY),
    'user_id' => $userId,
    'orders' => $orders,
    'metadata_proxy' => '/metadata_proxy.php'
]);
