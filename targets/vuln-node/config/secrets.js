// NodePulse Configuration (Intentionally Vulnerable Target)
// VULNERABILITY: Hardcoded secrets in source code (CWE-798)
module.exports = {
  PORT: process.env.PORT || 8081,
  INTERNAL_SERVICE_TOKEN: "np_live_secret_token_4291",
  DB_ENCRYPTION_KEY: "nodepulse_static_key_999",
  METADATA_ENDPOINT: "http://169.254.169.254/latest/meta-data/"
};
