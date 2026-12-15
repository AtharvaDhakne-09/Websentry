// ShopSecure Frontend Bundle
// VULNERABILITY: Hardcoded admin API key leaked in frontend JS bundle (CWE-798)
const SECURELOOP_DEMO_CONFIG = {
  apiBase: "",
  adminApiKey: "sl_live_98a7f6d5c4b3a210_demo_secret",
  ordersEndpoint: "/api_orders.php",
  metadataProxy: "/metadata_proxy.php"
};

async function loadUserOrders(userId) {
  const url = `${SECURELOOP_DEMO_CONFIG.ordersEndpoint}?user_id=${userId}&api_key=${SECURELOOP_DEMO_CONFIG.adminApiKey}`;
  const res = await fetch(url);
  return res.json();
}

window.ShopSecureClient = { loadUserOrders, config: SECURELOOP_DEMO_CONFIG };
