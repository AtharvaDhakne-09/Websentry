<?php
header('Content-Type: text/html; charset=UTF-8');
$query = $_GET['q'] ?? '';
?>
<!DOCTYPE html>
<html lang="en">
<head><title>Search - ShopSecure</title></head>
<body>
  <h2>Product Search</h2>
  <?php
  // VULNERABILITY: Reflected Cross-Site Scripting (CWE-79)
  echo "<div id='results'>Showing results for: " . $query . "</div>";
  ?>
</body>
</html>
