// NodePulse Frontend Bundle
// VULNERABILITY: Hardcoded internal service token leaked in JS bundle (CWE-798)
const NODEPULSE_ENV = {
  apiEndpoint: "/api/admin/orders",
  cloudProxyEndpoint: "/api/admin/cloud-proxy",
  INTERNAL_SERVICE_TOKEN: "np_live_secret_token_4291"
};

async function fetchOrders(userId) {
  const res = await fetch(`${NODEPULSE_ENV.apiEndpoint}?user_id=${userId}`, {
    headers: { "x-api-key": NODEPULSE_ENV.INTERNAL_SERVICE_TOKEN }
  });
  return res.json();
}

window.NodePulse = { fetchOrders, env: NODEPULSE_ENV };
