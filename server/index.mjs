import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { CONFIG } from "./config.mjs";
import { createStore } from "./store.mjs";
import { createTronClient, isValidTronAddress } from "./tron.mjs";

const tron = createTronClient(CONFIG);
const store = createStore(CONFIG, tron);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".zip": "application/zip",
  ".woff2": "font/woff2",
};

const rateBuckets = new Map();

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

function corsHeaders() {
  const origin = CONFIG.corsOrigin;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  };
}

function sendJson(res, status, data) {
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    ...corsHeaders(),
  };
  res.writeHead(status, headers);
  res.end(JSON.stringify(data));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message || "Request failed" });
}

async function readJson(req, maxBytes = 100000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error("Request body too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(Object.assign(new Error("Invalid JSON body."), { status: 400 }));
      }
    });
    req.on("error", (err) => reject(err));
  });
}

function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }
  let rel = decodeURIComponent(pathname);
  if (rel.endsWith("/")) rel += "index.html";
  if (!path.extname(rel)) rel += "/index.html";
  const filePath = path.resolve(CONFIG.siteDir, "." + rel);
  if (!filePath.startsWith(CONFIG.siteDir + path.sep) && filePath !== CONFIG.siteDir) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(filePath).pipe(res);
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress || "unknown";

  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  if (req.method === "GET" && pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      address_configured: isValidTronAddress(CONFIG.usdtAddress),
      network: CONFIG.network,
      usdt_contract: CONFIG.usdtContract,
      order_ttl_seconds: CONFIG.orderTtlSeconds,
      confirmations_required: CONFIG.confirmationsRequired,
      server_time: Date.now(),
    });
    return;
  }

  if (req.method === "POST" && pathname === "/api/orders") {
    if (!rateLimit(ip, 60, 10 * 60 * 1000)) return sendError(res, 429, "Too many order requests. Please wait and try again.");
    const body = await readJson(req);
    const order = store.createOrder(body.productId, body.specLabel, body.fulfillment);
    sendJson(res, 201, { order });
    return;
  }

  let m = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (m && req.method === "GET") {
    const order = store.getOrder(decodeURIComponent(m[1]));
    if (!order) return sendError(res, 404, "Order not found.");
    sendJson(res, 200, { order });
    return;
  }

  m = pathname.match(/^\/api\/orders\/([^/]+)\/check$/);
  if (m && req.method === "POST") {
    if (!rateLimit(ip, 120, 10 * 60 * 1000)) return sendError(res, 429, "Too many payment checks. Please wait and try again.");
    const order = await store.checkOrder(decodeURIComponent(m[1]));
    sendJson(res, 200, { order });
    return;
  }

  m = pathname.match(/^\/api\/orders\/([^/]+)\/wallet$/);
  if (m && req.method === "POST") {
    const body = await readJson(req);
    const order = store.setPayerAddress(decodeURIComponent(m[1]), body.address);
    sendJson(res, 200, { order });
    return;
  }

  sendError(res, 404, "API route not found.");
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    serveStatic(req, res, url.pathname);
  } catch (err) {
    const status = Number(err && err.status) || 500;
    if (status >= 500) console.error("[server] request error:", err);
    if (!res.headersSent) sendError(res, status, status >= 500 && status !== 503 ? "Internal server error." : err.message);
    else res.end();
  }
});

let pollTimer = null;
async function poll() {
  try {
    const stats = await store.scanOnce();
    if (!stats.skipped && (stats.errors > 0 || stats.matched > 0)) {
      console.log(`[poll] transfers=${stats.scannedTransfers} processed=${stats.matched} errors=${stats.errors}`);
    }
  } catch (err) {
    console.error("[poll] scan failed:", err && err.message ? err.message : err);
  }
}

server.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`AceBase USDT server listening on http://${CONFIG.host}:${CONFIG.port}`);
  console.log(`Static site: ${CONFIG.siteDir}`);
  if (!isValidTronAddress(CONFIG.usdtAddress)) {
    console.warn("WARNING: ACEBASE_USDT_TRC20_ADDRESS is missing or invalid. Order creation is disabled until it is set.");
  } else {
    console.log("USDT TRC20 receiving address configured.");
  }
  poll();
  pollTimer = setInterval(poll, CONFIG.pollIntervalMs);
});

function shutdown() {
  if (pollTimer) clearInterval(pollTimer);
  server.close(() => {
    try { store.db.close(); } catch (err) {}
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
