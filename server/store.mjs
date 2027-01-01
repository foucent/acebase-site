import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import gear from "../src/_data/gear.js";
import { formatUsdtMicro, isValidTronAddress } from "./tron.mjs";

export const STATUS = Object.freeze({
  WAITING: "waiting_for_payment",
  DETECTED: "payment_detected",
  CONFIRMING: "confirming",
  SUCCESS: "payment_successful",
  EXPIRED: "payment_expired",
  UNDERPAID: "underpaid",
  OVERPAID: "overpaid",
});

export const STATUS_LABELS = Object.freeze({
  waiting_for_payment: "Waiting for payment",
  payment_detected: "Payment detected",
  confirming: "Confirming transaction",
  payment_successful: "Payment successful",
  payment_expired: "Payment expired",
  underpaid: "Underpaid",
  overpaid: "Overpaid",
});

const MATCHABLE = [STATUS.WAITING, STATUS.EXPIRED, STATUS.DETECTED, STATUS.CONFIRMING];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
}

function nowIso(ms) {
  return new Date(ms).toISOString();
}

export function createStore(config, tron) {
  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const db = new DatabaseSync(config.dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      payment_id TEXT UNIQUE NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      spec_label TEXT NOT NULL,
      spec_name TEXT NOT NULL,
      fulfillment_json TEXT,
      base_amount_micro INTEGER NOT NULL,
      amount_micro INTEGER NOT NULL UNIQUE,
      currency TEXT NOT NULL DEFAULT 'USDT',
      network TEXT NOT NULL DEFAULT 'TRON_TRC20',
      address TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'waiting_for_payment',
      txid TEXT UNIQUE,
      received_amount_micro INTEGER,
      confirmations INTEGER NOT NULL DEFAULT 0,
      required_confirmations INTEGER NOT NULL,
      payer_address TEXT,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      detected_at INTEGER,
      confirmed_at INTEGER,
      paid_at INTEGER,
      fulfilled_at INTEGER,
      fulfillment_status TEXT,
      late_payment INTEGER NOT NULL DEFAULT 0,
      admin_note TEXT,
      last_checked_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_payment_id ON orders(payment_id);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
    CREATE TABLE IF NOT EXISTS chain_transactions (
      txid TEXT PRIMARY KEY,
      order_id TEXT,
      from_address TEXT,
      to_address TEXT,
      contract_address TEXT,
      amount_micro INTEGER,
      block_number INTEGER,
      block_timestamp INTEGER,
      status TEXT,
      raw_json TEXT,
      first_seen_at INTEGER NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id)
    );
    CREATE INDEX IF NOT EXISTS idx_chain_order ON chain_transactions(order_id);
    CREATE TABLE IF NOT EXISTS payment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT,
      event TEXT NOT NULL,
      detail TEXT,
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_events_order ON payment_events(order_id);
  `);
  const orderColumns = db.prepare("PRAGMA table_info(orders)").all();
  if (!orderColumns.some((col) => col.name === "fulfillment_json")) {
    db.exec("ALTER TABLE orders ADD COLUMN fulfillment_json TEXT");
  }

  const productById = new Map((Array.isArray(gear) ? gear : []).map((item) => [item.id, item]));
  let scanning = false;
  let lastScanStartedAt = 0;

  function addEvent(orderId, event, detail) {
    try {
      db.prepare("INSERT INTO payment_events (order_id, event, detail, created_at) VALUES (?, ?, ?, ?)").run(
        orderId || null,
        String(event),
        detail ? String(detail) : "",
        Date.now()
      );
    } catch (err) {
      console.error("[event] failed to write payment event:", err.message);
    }
  }

  function parseSpecPriceMicro(priceValue) {
    const raw = String(priceValue == null ? "" : priceValue).replace(/[^0-9.]/g, "");
    if (!raw) return 0;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(n * 1000000);
  }

  function parseFulfillmentJson(raw) {
    if (!raw) return {};
    if (typeof raw === "object" && !Array.isArray(raw)) return raw;
    try {
      const parsed = JSON.parse(String(raw));
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function normalizeFulfillment(item, raw) {
    const fields = Array.isArray(item && item.fulfillmentFields) ? item.fulfillmentFields : [];
    if (!fields.length) return {};
    const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const out = {};
    for (const field of fields) {
      const name = String((field && field.name) || "").trim();
      if (!name) continue;
      const label = String((field && field.label) || name);
      const value = String(input[name] == null ? "" : input[name]).trim().replace(/\s+/g, " ");
      if (!value) {
        if (!field || field.required !== false) {
          throw Object.assign(new Error(label + " is required."), { status: 400 });
        }
        continue;
      }
      const max = Number(field && field.maxLength);
      if (Number.isFinite(max) && max > 0 && value.length > max) {
        throw Object.assign(new Error(label + " is too long."), { status: 400 });
      }
      const min = Number(field && field.minLength);
      if (Number.isFinite(min) && min > 0 && value.length < min) {
        throw Object.assign(new Error(label + " is too short."), { status: 400 });
      }
      if (field && field.pattern) {
        let validPattern = true;
        try { validPattern = new RegExp(String(field.pattern)).test(value); } catch {}
        if (!validPattern) throw Object.assign(new Error("Please enter a valid " + label + "."), { status: 400 });
      }
      out[name] = value;
    }
    return out;
  }

  function fulfillmentDetails(item, fulfillment) {
    const fields = Array.isArray(item && item.fulfillmentFields) ? item.fulfillmentFields : [];
    const labels = new Map(fields.map((f) => [String(f.name || ""), String(f.label || f.name || "")]));
    const out = [];
    for (const [name, rawValue] of Object.entries(fulfillment || {})) {
      const value = String(rawValue == null ? "" : rawValue).trim();
      if (value) out.push({ name, label: labels.get(name) || name, value });
    }
    return out;
  }

  function findCatalogueItem(productId, specLabel) {
    const item = productById.get(String(productId || ""));
    if (!item) throw Object.assign(new Error("Unknown product."), { status: 400 });
    const specs = Array.isArray(item.specs) ? item.specs : [];
    const label = String(specLabel || "").trim();
    const spec = specs.find((s) => String(s.label || "").trim() === label || String(s.name || "").trim() === label);
    if (!spec) throw Object.assign(new Error("Unknown product specification."), { status: 400 });
    const baseMicro = parseSpecPriceMicro(spec.price);
    if (!(baseMicro > 0)) throw Object.assign(new Error("This product does not have a fixed online price."), { status: 400 });
    return { item, spec, baseMicro };
  }

  function uniquePaymentId(now) {
    for (let i = 0; i < 12; i += 1) {
      const candidate = `AB-${dateKey(now)}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const hit = db.prepare("SELECT 1 FROM orders WHERE payment_id = ?").get(candidate);
      if (!hit) return candidate;
    }
    return `AB-${dateKey(now)}-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  }

  function messageFor(row) {
    if (row.status === STATUS.WAITING) {
      return "Send the exact USDT amount shown to the receiving address. The page updates automatically after the transaction is detected on TRON.";
    }
    if (row.status === STATUS.DETECTED) return "A matching USDT transfer was detected on TRON. Waiting for the transaction to be confirmed.";
    if (row.status === STATUS.CONFIRMING) return "The transfer is on-chain and waiting for the required confirmations.";
    if (row.status === STATUS.SUCCESS) return "Payment confirmed on TRON. Your order is being processed.";
    if (row.status === STATUS.EXPIRED) {
      return row.late_payment
        ? "This order expired, but a payment was received after expiry. It has been recorded for manual review — contact support with the order number."
        : "This order expired before a payment was received. You can still check payment if you sent funds.";
    }
    if (row.status === STATUS.UNDERPAID) return "A payment was received but it is less than the exact amount required. Contact support with the order number.";
    if (row.status === STATUS.OVERPAID) return "A payment was received but it is more than the exact amount required. Contact support with the order number.";
    return "";
  }

  function publicOrder(row, now = Date.now()) {
    if (!row) return null;
    const base = config.publicBaseUrl || "";
    return {
      id: row.id,
      payment_id: row.payment_id,
      product_id: row.product_id,
      product_name: row.product_name,
      spec_label: row.spec_label,
      spec_name: row.spec_name,
      fulfillment: parseFulfillmentJson(row.fulfillment_json),
      fulfillment_details: fulfillmentDetails(productById.get(row.product_id), parseFulfillmentJson(row.fulfillment_json)),
      base_amount_micro: row.base_amount_micro,
      base_amount_usdt: formatUsdtMicro(row.base_amount_micro),
      amount_micro: row.amount_micro,
      amount_usdt: formatUsdtMicro(row.amount_micro),
      currency: row.currency,
      network: row.network,
      network_label: "TRON (TRC20)",
      address: row.address,
      usdt_contract: config.usdtContract,
      status: row.status,
      status_label: STATUS_LABELS[row.status] || row.status,
      message: messageFor(row),
      late_payment: !!row.late_payment,
      txid: row.txid || null,
      received_amount_micro: row.received_amount_micro == null ? null : row.received_amount_micro,
      received_amount_usdt: row.received_amount_micro == null ? null : formatUsdtMicro(row.received_amount_micro),
      confirmations: Number(row.confirmations || 0),
      required_confirmations: Number(row.required_confirmations || config.confirmationsRequired),
      payer_address: row.payer_address || null,
      created_at: row.created_at,
      expires_at: row.expires_at,
      detected_at: row.detected_at || null,
      confirmed_at: row.confirmed_at || null,
      paid_at: row.paid_at || null,
      fulfilled_at: row.fulfilled_at || null,
      fulfillment_status: row.fulfillment_status || null,
      server_time: now,
      payment_url: `${base}/pay/?order=${encodeURIComponent(row.id)}`,
      order_url: `${base}/order/?id=${encodeURIComponent(row.id)}`,
    };
  }

  function createOrder(productId, specLabel, fulfillmentInput) {
    if (!isValidTronAddress(config.usdtAddress)) {
      throw Object.assign(new Error("USDT receiving wallet is not configured on the server."), { status: 503 });
    }
    const { item, spec, baseMicro } = findCatalogueItem(productId, specLabel);
    const fulfillment = normalizeFulfillment(item, fulfillmentInput);
    const fulfillmentJson = Object.keys(fulfillment).length ? JSON.stringify(fulfillment) : null;
    const now = Date.now();
    const expiresAt = now + config.orderTtlSeconds * 1000;
    const paymentId = uniquePaymentId(now);
    const orderId = crypto.randomUUID();
    const insert = db.prepare(`
      INSERT INTO orders (
        id, payment_id, product_id, product_name, spec_label, spec_name, fulfillment_json,
        base_amount_micro, amount_micro, currency, network, address, status,
        required_confirmations, created_at, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'USDT', 'TRON_TRC20', ?, ?, ?, ?, ?)
    `);

    let lastErr = null;
    for (let attempt = 0; attempt < 120; attempt += 1) {
      // Tiny unique 6-decimal USDT tail (0.000001–0.009999) generated on the server only.
      const tail = crypto.randomInt(1, 10000);
      const amountMicro = baseMicro + tail;
      try {
        insert.run(
          orderId, paymentId, item.id, item.name, String(spec.label || ""), String(spec.name || ""),
          fulfillmentJson, baseMicro, amountMicro, config.usdtAddress, STATUS.WAITING,
          config.confirmationsRequired, now, expiresAt
        );
        addEvent(orderId, "order_created", `base=${formatUsdtMicro(baseMicro)} amount=${formatUsdtMicro(amountMicro)}`);
        return publicOrder(getRow(orderId), now);
      } catch (err) {
        lastErr = err;
        if (!/UNIQUE|constraint/i.test(String(err && err.message))) break;
      }
    }
    throw Object.assign(new Error("Could not allocate a unique payment amount right now. Please try again."), { status: 409 });
  }

  function getRow(identifier) {
    const id = String(identifier || "").trim();
    if (!id) return null;
    return db.prepare("SELECT * FROM orders WHERE id = ? OR payment_id = ?").get(id, id) || null;
  }

  function expireIfNeeded(row, now = Date.now()) {
    if (!row) return row;
    if (row.status === STATUS.WAITING && !row.txid && now >= row.expires_at) {
      db.prepare("UPDATE orders SET status = ?, last_checked_at = ? WHERE id = ? AND status = ? AND txid IS NULL").run(
        STATUS.EXPIRED, now, row.id, STATUS.WAITING
      );
      addEvent(row.id, "order_expired", "expired without payment");
      return getRow(row.id);
    }
    return row;
  }

  function getOrder(identifier) {
    const now = Date.now();
    const row = expireIfNeeded(getRow(identifier), now);
    return row ? publicOrder(row, now) : null;
  }

  function setPayerAddress(identifier, address) {
    const row = getRow(identifier);
    if (!row) throw Object.assign(new Error("Order not found."), { status: 404 });
    const addr = String(address || "").trim();
    if (!isValidTronAddress(addr)) throw Object.assign(new Error("Invalid TRON wallet address."), { status: 400 });
    db.prepare("UPDATE orders SET payer_address = ? WHERE id = ?").run(addr, row.id);
    addEvent(row.id, "wallet_connected", addr);
    return publicOrder(getRow(row.id));
  }

  async function fulfillOrder(orderRow) {
    if (!orderRow) return;
    const fresh = getRow(orderRow.id);
    if (!fresh || fresh.fulfilled_at) return;
    const fulfillment = parseFulfillmentJson(fresh.fulfillment_json);
    const payload = {
      order_id: fresh.id,
      payment_id: fresh.payment_id,
      product_id: fresh.product_id,
      product_name: fresh.product_name,
      spec_label: fresh.spec_label,
      spec_name: fresh.spec_name,
      fulfillment,
      fulfillment_details: fulfillmentDetails(productById.get(fresh.product_id), fulfillment),
      amount_usdt: formatUsdtMicro(fresh.amount_micro),
      amount_micro: fresh.amount_micro,
      txid: fresh.txid,
      paid_at: fresh.paid_at,
      payer_address: fresh.payer_address || null,
    };
    const now = Date.now();
    if (!config.fulfillmentWebhookUrl) {
      db.prepare("UPDATE orders SET fulfilled_at = ?, fulfillment_status = ? WHERE id = ?").run(now, "manual_pending", fresh.id);
      addEvent(fresh.id, "fulfillment_required", "No FULFILLMENT_WEBHOOK_URL configured — process this order in the existing fulfilment flow.");
      return;
    }
    try {
      const body = JSON.stringify(payload);
      const headers = { "Content-Type": "application/json" };
      if (config.fulfillmentWebhookSecret) {
        headers["X-Acebase-Signature"] = crypto.createHmac("sha256", config.fulfillmentWebhookSecret).update(body).digest("hex");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      let res;
      try {
        res = await fetch(config.fulfillmentWebhookUrl, { method: "POST", headers, body, signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      db.prepare("UPDATE orders SET fulfilled_at = ?, fulfillment_status = ? WHERE id = ?").run(now, "webhook_sent", fresh.id);
      addEvent(fresh.id, "fulfilled", "fulfillment webhook accepted");
    } catch (err) {
      db.prepare("UPDATE orders SET fulfillment_status = ? WHERE id = ?").run("webhook_failed", fresh.id);
      addEvent(fresh.id, "fulfillment_failed", String(err && err.message ? err.message : err));
      console.error("[fulfillment] webhook failed:", err.message);
    }
  }

  async function markSuccess(orderRow, txInfo, latestBlock) {
    const now = Date.now();
    const confirmations = Math.max(0, Number(latestBlock || 0) - Number(txInfo.blockNumber || 0));
    const res = db.prepare(`
      UPDATE orders
      SET status = ?, confirmations = ?, received_amount_micro = COALESCE(received_amount_micro, amount_micro),
          detected_at = COALESCE(detected_at, ?), confirmed_at = ?, paid_at = ?, last_checked_at = ?
      WHERE id = ? AND status IN (?, ?, ?)
    `).run(
      STATUS.SUCCESS, confirmations, now, now, now, now, orderRow.id,
      STATUS.WAITING, STATUS.DETECTED, STATUS.CONFIRMING
    );
    if (res.changes > 0) {
      addEvent(orderRow.id, "payment_successful", `txid=${orderRow.txid || ""} confirmations=${confirmations}`);
      await fulfillOrder(getRow(orderRow.id));
    }
  }

  async function recordChainTx(tx, orderId, amountMicro, status, txInfo) {
    try {
      db.prepare(`
        INSERT INTO chain_transactions
          (txid, order_id, from_address, to_address, contract_address, amount_micro, block_number, block_timestamp, status, raw_json, first_seen_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        String(tx.transaction_id), orderId || null, String(tx.from || ""), String(tx.to || ""),
        String(tx.token_info && tx.token_info.address || ""), amountMicro,
        txInfo ? Number(txInfo.blockNumber || 0) : Number(tx.block || 0),
        Number(tx.block_timestamp || 0), status,
        JSON.stringify(txInfo ? txInfo.raw || {} : tx), Date.now()
      );
      return true;
    } catch (err) {
      if (/UNIQUE|constraint/i.test(String(err && err.message))) return false;
      throw err;
    }
  }

  async function processTransfer(tx, latestBlock) {
    if (!tx || !tx.transaction_id) return;
    if (tx.type !== "Transfer") return;
    if (!tx.token_info || tx.token_info.address !== config.usdtContract) return;
    if (String(tx.to || "") !== config.usdtAddress) return;
    if (db.prepare("SELECT 1 FROM chain_transactions WHERE txid = ?").get(String(tx.transaction_id))) return;
    const value = Number(tx.value);
    if (!Number.isSafeInteger(value) || value <= 0) return;

    const txTime = Number(tx.block_timestamp || 0);
    const exact = db.prepare(`
      SELECT * FROM orders
      WHERE amount_micro = ? AND (txid IS NULL OR txid = ?)
        AND status IN (?, ?, ?, ?)
      ORDER BY created_at ASC LIMIT 1
    `).get(value, String(tx.transaction_id), STATUS.WAITING, STATUS.EXPIRED, STATUS.DETECTED, STATUS.CONFIRMING);

    if (exact) {
      const txInfo = await tron.getTransactionInfo(String(tx.transaction_id));
      if (!txInfo || !txInfo.success) {
        await recordChainTx(tx, exact.id, value, "failed", txInfo);
        addEvent(exact.id, "payment_tx_failed", `txid=${tx.transaction_id} receipt=${txInfo ? txInfo.receiptResult : "missing"}`);
        return;
      }
      const late = txTime > exact.expires_at + 60000;
      if (late) {
        await recordChainTx(tx, exact.id, value, "late", txInfo);
        db.prepare(`
          UPDATE orders SET txid = ?, received_amount_micro = ?, detected_at = ?, late_payment = 1,
            status = ?, admin_note = ?, last_checked_at = ? WHERE id = ? AND txid IS NULL
        `).run(
          String(tx.transaction_id), value, Date.now(), STATUS.EXPIRED,
          "Payment arrived after the order expired — manual review required.", Date.now(), exact.id
        );
        addEvent(exact.id, "late_payment_detected", `txid=${tx.transaction_id} amount=${formatUsdtMicro(value)}`);
        return;
      }
      await recordChainTx(tx, exact.id, value, "success", txInfo);
      const confirmations = Math.max(0, Number(latestBlock || 0) - Number(txInfo.blockNumber || 0));
      const initialStatus = confirmations > 0 ? STATUS.CONFIRMING : STATUS.DETECTED;
      db.prepare(`
        UPDATE orders SET txid = ?, received_amount_micro = ?, detected_at = ?, confirmations = ?,
          status = ?, last_checked_at = ? WHERE id = ? AND txid IS NULL
      `).run(String(tx.transaction_id), value, Date.now(), confirmations, initialStatus, Date.now(), exact.id);
      addEvent(exact.id, "payment_detected", `txid=${tx.transaction_id} amount=${formatUsdtMicro(value)} confirmations=${confirmations}`);
      if (confirmations >= exact.required_confirmations) await markSuccess(getRow(exact.id), txInfo, latestBlock);
      return;
    }

    // No exact match: try to attribute an under/over payment to a known order by connected payer
    // address or by a value inside that order's narrow base-amount band.
    const candidate = db.prepare(`
      SELECT * FROM orders
      WHERE txid IS NULL
        AND status IN (?, ?, ?, ?)
        AND (
          (payer_address = ? AND ? > 0)
          OR (base_amount_micro <= ? AND ? <= base_amount_micro + 9999 AND amount_micro != ?)
        )
      ORDER BY created_at ASC LIMIT 1
    `).get(
      STATUS.WAITING, STATUS.EXPIRED, STATUS.DETECTED, STATUS.CONFIRMING,
      String(tx.from || ""), value,
      value, value, value
    );
    if (!candidate) return;

    const txInfo = await tron.getTransactionInfo(String(tx.transaction_id));
    if (!txInfo || !txInfo.success) {
      await recordChainTx(tx, candidate.id, value, "failed", txInfo);
      return;
    }
    const isLate = txTime > candidate.expires_at + 60000;
    const lateFlag = isLate || candidate.status === STATUS.EXPIRED ? 1 : 0;
    let status;
    let note;
    if (lateFlag) {
      status = STATUS.EXPIRED;
      note = `Payment received after expiry (${formatUsdtMicro(value)} USDT vs ${formatUsdtMicro(candidate.amount_micro)} required) — manual review required.`;
    } else if (value < candidate.amount_micro) {
      status = STATUS.UNDERPAID;
      note = `Underpaid: received ${formatUsdtMicro(value)} USDT, required ${formatUsdtMicro(candidate.amount_micro)} USDT.`;
    } else {
      status = STATUS.OVERPAID;
      note = `Overpaid: received ${formatUsdtMicro(value)} USDT, required ${formatUsdtMicro(candidate.amount_micro)} USDT.`;
    }
    await recordChainTx(tx, candidate.id, value, status, txInfo);
    db.prepare(`
      UPDATE orders SET txid = ?, received_amount_micro = ?, detected_at = ?, confirmations = ?,
        late_payment = ?, status = ?, admin_note = ?, last_checked_at = ?
      WHERE id = ? AND txid IS NULL
    `).run(
      String(tx.transaction_id), value, Date.now(), Math.max(0, Number(latestBlock || 0) - Number(txInfo.blockNumber || 0)),
      lateFlag, status, note, Date.now(), candidate.id
    );
    addEvent(candidate.id, status, `txid=${tx.transaction_id} amount=${formatUsdtMicro(value)}`);
  }

  async function refreshConfirming(order, latestBlock) {
    if (!order.txid) return;
    let info;
    try {
      info = await tron.getTransactionInfo(order.txid);
    } catch (err) {
      console.error("[tron] confirmation check failed:", err.message);
      return;
    }
    if (!info) return;
    const confirmations = Math.max(0, Number(latestBlock || 0) - Number(info.blockNumber || 0));
    if (!info.success) {
      db.prepare("UPDATE orders SET confirmations = ?, last_checked_at = ? WHERE id = ?").run(confirmations, Date.now(), order.id);
      return;
    }
    if (confirmations >= order.required_confirmations) {
      await markSuccess(order, info, latestBlock);
      return;
    }
    const status = confirmations > 0 ? STATUS.CONFIRMING : STATUS.DETECTED;
    db.prepare("UPDATE orders SET confirmations = ?, status = ?, last_checked_at = ? WHERE id = ? AND status IN (?, ?)").run(
      confirmations, status, Date.now(), order.id, STATUS.DETECTED, STATUS.CONFIRMING
    );
  }

  async function scanOnce() {
    if (scanning) return { skipped: true };
    scanning = true;
    const started = Date.now();
    const stats = { scannedTransfers: 0, matched: 0, errors: 0 };
    try {
      // Refresh confirmations for orders that already have a detected transaction.
      const confirming = db.prepare("SELECT * FROM orders WHERE status IN (?, ?) AND txid IS NOT NULL").all(STATUS.DETECTED, STATUS.CONFIRMING);
      const awaiting = db.prepare(`
        SELECT MIN(created_at) AS min_created FROM orders
        WHERE txid IS NULL AND (status IN (?, ?) OR (status = ? AND created_at >= ?))
      `).get(STATUS.WAITING, STATUS.DETECTED, STATUS.EXPIRED, Date.now() - config.latePaymentLookbackMs);

      let latestBlock = null;
      try {
        latestBlock = (await tron.getNowBlock()).number;
      } catch (err) {
        stats.errors += 1;
        console.error("[tron] latest block unavailable; keeping current statuses:", err.message);
        return stats;
      }

      for (const order of confirming) {
        try {
          await refreshConfirming(order, latestBlock);
        } catch (err) {
          stats.errors += 1;
          console.error("[scan] confirming error:", err.message);
        }
      }

      if (awaiting && Number.isFinite(awaiting.min_created)) {
        try {
          const minTimestamp = Math.max(0, Number(awaiting.min_created) - 120000);
          const transfers = await tron.listIncomingUsdt(config.usdtAddress, minTimestamp);
          stats.scannedTransfers = transfers.length;
          transfers.sort((a, b) => Number(a.block_timestamp || 0) - Number(b.block_timestamp || 0));
          for (const tx of transfers) {
            try {
              const before = tx.transaction_id;
              await processTransfer(tx, latestBlock);
              if (before) stats.matched += 1;
            } catch (err) {
              stats.errors += 1;
              console.error("[scan] transfer error:", err.message);
            }
          }
        } catch (err) {
          stats.errors += 1;
          console.error("[tron] transaction scan failed:", err.message);
        }
      }

      // Mark orders expired only after scanning so an on-time transfer can still be recognised by block time.
      const now = Date.now();
      const expired = db.prepare("SELECT id FROM orders WHERE status = ? AND txid IS NULL AND expires_at <= ?").all(STATUS.WAITING, now);
      for (const row of expired) {
        const res = db.prepare("UPDATE orders SET status = ?, last_checked_at = ? WHERE id = ? AND status = ? AND txid IS NULL").run(
          STATUS.EXPIRED, now, row.id, STATUS.WAITING
        );
        if (res.changes > 0) addEvent(row.id, "order_expired", "expired without payment");
      }
      lastScanStartedAt = started;
      return stats;
    } finally {
      scanning = false;
    }
  }

  async function checkOrder(identifier) {
    const row = getRow(identifier);
    if (!row) throw Object.assign(new Error("Order not found."), { status: 404 });
    const now = Date.now();
    if (row.status === STATUS.SUCCESS || row.status === STATUS.UNDERPAID || row.status === STATUS.OVERPAID) {
      return getOrder(row.id);
    }
    if (now - lastScanStartedAt > 1500) {
      await scanOnce();
    }
    return getOrder(row.id);
  }

  return {
    db,
    createOrder,
    getOrder,
    getRow,
    setPayerAddress,
    checkOrder,
    scanOnce,
    fulfillOrder,
    addEvent,
  };
}
