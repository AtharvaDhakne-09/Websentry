<?php
require_once __DIR__ . '/../src/db.php';
header('Content-Type: application/json');

$db = get_db();
$category = $_GET['category'] ?? 'electronics';

// VULNERABILITY: SQL Injection via direct string concatenation (CWE-89)
$sql = "SELECT id, name, category, price FROM products WHERE category = '" . $category . "'";
$result = $db->query($sql);

$rows = [];
if ($result) {
    while ($row = $result->fetchArray(SQLITE3_ASSOC)) {
        $rows[] = $row;
    }
}

echo json_encode(['ok' => true, 'category' => $category, 'products' => $rows]);
