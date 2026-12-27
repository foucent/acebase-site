import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function intEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export const CONFIG = {
  root: ROOT,
  siteDir: path.join(ROOT, "_site"),
  port: intEnv("PORT", 8787),
  host: process.env.HOST || "0.0.0.0",
  dbPath: process.env.DATABASE_PATH || path.join(ROOT, "server", "data", "acebase.sqlite"),
  // Public receiving address — set by the server environment, never hard-coded here.
  usdtAddress: String(process.env.ACEBASE_USDT_TRC20_ADDRESS || "").trim(),
  usdtContract: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
  usdtDecimals: 6,
  network: "TRON_TRC20",
  tronApiBase: String(process.env.TRON_API_BASE || "https://api.trongrid.io").replace(/\/+$/, ""),
  tronApiKey: String(process.env.TRON_API_KEY || "").trim(),
  orderTtlSeconds: Math.max(60, intEnv("ORDER_TTL_SECONDS", 1200)),
  confirmationsRequired: Math.max(1, intEnv("CONFIRMATIONS_REQUIRED", 19)),
  pollIntervalMs: Math.max(3000, intEnv("POLL_INTERVAL_MS", 15000)),
  latePaymentLookbackMs: Math.max(60 * 60 * 1000, intEnv("LATE_PAYMENT_LOOKBACK_MS", 24 * 60 * 60 * 1000)),
  fulfillmentWebhookUrl: String(process.env.FULFILLMENT_WEBHOOK_URL || "").trim(),
  fulfillmentWebhookSecret: String(process.env.FULFILLMENT_WEBHOOK_SECRET || "").trim(),
  publicBaseUrl: String(process.env.PUBLIC_BASE_URL || "").replace(/\/+$/, ""),
  corsOrigin: String(process.env.ACEBASE_ALLOWED_ORIGIN || "*").trim(),
};
