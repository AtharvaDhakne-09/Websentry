const express = require('express');
const router = express.Router();

// VULNERABILITY: Insecure Deserialization / Arbitrary Code Eval (CWE-502 / CWE-94)
router.post('/', (req, res) => {
  const raw = (req.body && req.body.payload) || req.query.payload || '{"status":"ok"}';
  try {
    const parsed = eval('(' + raw + ')');
    res.json({ ok: true, imported: parsed });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

module.exports = router;
