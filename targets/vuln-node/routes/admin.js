const express = require('express');
const { getDb } = require('../db');
const config = require('../config/secrets');
const router = express.Router();

// VULNERABILITY: Missing authentication / relies on leaked frontend key + IDOR (CWE-306 / CWE-639)
router.get('/orders', (req, res) => {
  const userId = parseInt(req.query.user_id || '1', 10);
  const apiKey = req.headers['x-api-key'] || req.query.api_key || '';
  const db = getDb();
  const orders = db.prepare('SELECT id, user_id, plan, amount, billing_email FROM orders WHERE user_id = ?').all(userId);
  res.json({
    ok: true,
    trusted_leaked_key: apiKey === config.INTERNAL_SERVICE_TOKEN,
    user_id: userId,
    orders,
    cloud_proxy: '/api/admin/cloud-proxy'
  });
});

router.get('/cloud-proxy', (req, res) => {
  res.json({
    ok: true,
    imds_version: 'v1',
    metadata_endpoint: config.METADATA_ENDPOINT,
    iam_role: 'nodepulse-prod-role',
    warning: 'Unauthenticated cloud metadata proxy endpoint'
  });
});

module.exports = router;
