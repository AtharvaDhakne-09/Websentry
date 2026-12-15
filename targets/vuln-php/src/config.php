<?php
// ShopSecure Demo Configuration (Intentionally Vulnerable Target)
define('APP_NAME', 'ShopSecure Demo (PHP)');
define('DB_PATH', '/tmp/shopsecure.sqlite');

// VULNERABILITY: Hardcoded secret (CWE-798)
$ADMIN_API_KEY = "sl_live_98a7f6d5c4b3a210_demo_secret";
$JWT_SIGNING_SECRET = "super_insecure_dev_jwt_secret_12345";
$METADATA_URL = "http://169.254.169.254/latest/meta-data/iam/security-credentials/";
