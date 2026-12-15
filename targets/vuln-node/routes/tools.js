const express = require('express');
const { exec } = require('child_process');
const router = express.Router();

// VULNERABILITY: Command Injection via child_process.exec (CWE-78)
router.get('/', (req, res) => {
  const host = req.query.host || 'localhost';
  exec('echo Checking host: ' + host, (err, stdout, stderr) => {
    if (err) {
      return res.status(500).json({ ok: false, error: stderr || err.message });
    }
    res.json({ ok: true, host, output: stdout.trim() });
  });
});

module.exports = router;
