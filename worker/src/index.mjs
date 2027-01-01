import { createStore } from "./store.mjs";
import { createTronClient, isValidTronAddress } from "./tron.mjs";

const USDT_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

const rateBuckets = new Map();
const BACKGROUND_SCAN_INTERVAL_MS = 15000;
let lastBackgroundScanAt = 0;

function intEnv(env, name, fallback) {
  const raw = env[name];
  if (raw === undefined || raw === null || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function configFromEnv(env) {
  return {
    // Public receiving address — configured as a Worker secret, never hard-coded in frontend files.
    usdtAddress: String(env.ACEBASE_USDT_TRC20_ADDRESS || "").trim(),
    usdtContract: USDT_CONTRACT,
    usdtDecimals: 6,
    network: "TRON_TRC20",
    tronApiBase: String(env.TRON_API_BASE || "https://api.trongrid.io").replace(/\/+$/, ""),
    tronApiKey: String(env.TRON_API_KEY || "").trim(),
    orderTtlSeconds: Math.max(60, intEnv(env, "ORDER_TTL_SECONDS", 1200)),
    confirmationsRequired: Math.max(1, intEnv(env, "CONFIRMATIONS_REQUIRED", 19)),
    latePaymentLookbackMs: Math.max(60 * 60 * 1000, intEnv(env, "LATE_PAYMENT_LOOKBACK_MS", 24 * 60 * 60 * 1000)),
    fulfillmentWebhookUrl: String(env.FULFILLMENT_WEBHOOK_URL || "").trim(),
    fulfillmentWebhookSecret: String(env.FULFILLMENT_WEBHOOK_SECRET || "").trim(),
    publicBaseUrl: String(env.PUBLIC_BASE_URL || "").replace(/\/+$/, ""),
    corsOrigin: String(env.ACEBASE_ALLOWED_ORIGIN || "*").trim(),
  };
}

function contextFor(env) {
  const config = configFromEnv(env);
  const tron = createTronClient(config);
  const store = createStore(config, tron, env);
  return { config, tron, store };
}

function rateLimit(ip, limit, windowMs) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > windowMs) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

function corsHeaders(config) {
  return {
    "Access-Control-Allow-Origin": config.corsOrigin || "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  };
}

function sendJson(config, status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(config),
    },
  });
}

function sendError(config, status, message) {
  return sendJson(config, status, { error: message || "Request failed" });
}

async function readJson(request, maxBytes = 100000) {
  const declared = Number(request.headers.get("content-length") || 0);
  if (declared > maxBytes) {
    throw Object.assign(new Error("Request body too large."), { status: 413 });
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    throw Object.assign(new Error("Request body too large."), { status: 413 });
  }
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (err) {
    throw Object.assign(new Error("Invalid JSON body."), { status: 400 });
  }
}

function clientIp(request) {
  const cf = request.headers.get("cf-connecting-ip");
  if (cf) return cf;
  return (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

function scheduleBackgroundScan(store, ctx) {
  const now = Date.now();
  if (now - lastBackgroundScanAt < BACKGROUND_SCAN_INTERVAL_MS) return;
  lastBackgroundScanAt = now;
  const task = store.scanOnce().catch((err) => {
    console.error("[bg-scan] scan failed:", err && err.message ? err.message : err);
  });
  if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(task);
}

async function handleApi(request, env, url, ctx) {
  const { config, store } = contextFor(env);
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const ip = clientIp(request);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(config) });
  }

  if (request.method === "GET" && pathname === "/api/health") {
    return sendJson(config, 200, {
      ok: true,
      address_configured: await isValidTronAddress(config.usdtAddress),
      network: config.network,
      usdt_contract: config.usdtContract,
      order_ttl_seconds: config.orderTtlSeconds,
      confirmations_required: config.confirmationsRequired,
      server_time: Date.now(),
    });
  }

  if (request.method === "POST" && pathname === "/api/orders") {
    if (!rateLimit(ip, 60, 10 * 60 * 1000)) {
      return sendError(config, 429, "Too many order requests. Please wait and try again.");
    }
    const body = await readJson(request);
    const order = await store.createOrder(body.productId, body.specLabel, body.fulfillment);
    return sendJson(config, 201, { order });
  }

  let m = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (m && request.method === "GET") {
    let id;
    try {
      id = decodeURIComponent(m[1]);
    } catch (err) {
      return sendError(config, 400, "Invalid order id.");
    }
    const order = await store.getOrder(id);
    if (!order) return sendError(config, 404, "Order not found.");
    if (ctx && ["waiting_for_payment", "payment_detected", "confirming"].includes(order.status)) {
      scheduleBackgroundScan(store, ctx);
    }
    return sendJson(config, 200, { order });
  }

  m = pathname.match(/^\/api\/orders\/([^/]+)\/check$/);
  if (m && request.method === "POST") {
    if (!rateLimit(ip, 120, 10 * 60 * 1000)) {
      return sendError(config, 429, "Too many payment checks. Please wait and try again.");
    }
    let id;
    try {
      id = decodeURIComponent(m[1]);
    } catch (err) {
      return sendError(config, 400, "Invalid order id.");
    }
    const order = await store.checkOrder(id);
    return sendJson(config, 200, { order });
  }

  m = pathname.match(/^\/api\/orders\/([^/]+)\/wallet$/);
  if (m && request.method === "POST") {
    let id;
    try {
      id = decodeURIComponent(m[1]);
    } catch (err) {
      return sendError(config, 400, "Invalid order id.");
    }
    const body = await readJson(request);
    const order = await store.setPayerAddress(id, body.address);
    return sendJson(config, 200, { order });
  }

  return sendError(config, 404, "API route not found.");
}

async function handleRequest(request, env, ctx) {
  let config = null;
  try {
    config = configFromEnv(env);
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return await handleApi(request, env, url, ctx);
    }
    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    const status = Number(err && err.status) || 500;
    if (status >= 500) console.error("[worker] request error:", err && err.stack ? err.stack : err);
    const safeConfig = config || { corsOrigin: "*" };
    return sendError(
      safeConfig,
      status,
      status >= 500 && status !== 503 ? "Internal server error." : (err && err.message) || "Request failed"
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },

  async scheduled(event, env, ctx) {
    const task = (async () => {
      try {
        const { store } = contextFor(env);
        const stats = await store.scanOnce();
        if (!stats.skipped && (stats.errors > 0 || stats.matched > 0)) {
          console.log(`[cron] transfers=${stats.scannedTransfers} processed=${stats.matched} errors=${stats.errors}`);
        }
      } catch (err) {
        console.error("[cron] scan failed:", err && err.message ? err.message : err);
      }
    })();
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(task);
    else await task;
  },
};
