<?php
require_once __DIR__ . '/config.php';

function get_db(): SQLite3 {
    $init = !file_exists(DB_PATH);
    $db = new SQLite3(DB_PATH);
    if ($init) {
        $db->exec("CREATE TABLE IF NOT EXISTS products (id INTEGER PRIMARY KEY, name TEXT, category TEXT, price REAL)");
        $db->exec("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, username TEXT, email TEXT, role TEXT, secret_note TEXT)");
        $db->exec("CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, user_id INTEGER, item TEXT, total REAL, shipping_address TEXT)");

        $db->exec("INSERT INTO products (name, category, price) VALUES
            ('Pro Firewall Appliance', 'security', 499.00),
            ('Hardware Security Key', 'security', 55.00),
            ('Developer Laptop', 'electronics', 1299.00),
            ('Mechanical Keyboard', 'electronics', 149.00)");

        $db->exec("INSERT INTO users (username, email, role, secret_note) VALUES
            ('alice', 'alice@shopsecure.local', 'customer', 'VIP-TOKEN-1001'),
            ('bob', 'bob@shopsecure.local', 'customer', 'VIP-TOKEN-1002'),
            ('admin', 'admin@shopsecure.local', 'admin', 'MASTER-KEY-9999')");

        $db->exec("INSERT INTO orders (user_id, item, total, shipping_address) VALUES
            (1, 'Hardware Security Key', 55.00, '123 Maple St, Austin TX'),
            (2, 'Developer Laptop', 1299.00, '456 Oak Ave, Seattle WA'),
            (3, 'Pro Firewall Appliance', 499.00, '100 Admin HQ, San Jose CA')");
    }
    return $db;
}
