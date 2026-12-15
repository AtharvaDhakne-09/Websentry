<?php
require_once __DIR__ . '/../src/config.php';
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title><?php echo APP_NAME; ?></title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; background: #0f172a; color: #e2e8f0; }
    a { color: #38bdf8; }
    .card { background: #1e293b; padding: 16px; border-radius: 8px; margin-bottom: 16px; border: 1px solid #334155; }
  </style>
</head>
<body>
  <h1><?php echo APP_NAME; ?></h1>
  <p>Intentionally vulnerable PHP storefront target for SecureLoop verification.</p>
  <div class="card">
    <h3>Endpoints</h3>
    <ul>
      <li><a href="/products.php?category=electronics">Products Catalog (/products.php?category=electronics)</a></li>
      <li><a href="/search.php?q=keyboard">Search (/search.php?q=keyboard)</a></li>
      <li><a href="/diagnostics.php?host=localhost">Network Diagnostics (/diagnostics.php?host=localhost)</a></li>
      <li><a href="/download.php?file=readme.txt">Download Guide (/download.php?file=readme.txt)</a></li>
      <li><a href="/api_orders.php?user_id=1">Orders API (/api_orders.php?user_id=1)</a></li>
    </ul>
  </div>
  <script src="/app.js"></script>
</body>
</html>
