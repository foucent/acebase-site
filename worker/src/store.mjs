import gear from "../../src/_data/gear.js";
import { formatUsdtMicro, hmacSha256Hex, isValidTronAddress } from "./tron.mjs";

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

const productById = new Map((Array.isArray(gear) ? gear : []).map((item) => [item.id, item]));

let scanning = false;
let lastScanStartedAt = 0;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function dateKey(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
}

function randomHex(bytes) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function randomTail() {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / 9999) * 9999;
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return (x % 9999) + 1;
}

function bindable(args) {
  return args.map((v) => (v === undefined ? null : v));
}

function createDb(env) {
  const db = env.DB;
  return {
    async first(sql, ...args) {
      return (await db.prepare(sql).bind(...bindable(args)).first()) || null;
    },
    async all(sql, ...args) {
      const res = await db.prepare(sql).bind(...bindable(args)).all();
      return res.results || [];
    },
    async run(sql, ...args) {
      const res = await db.prepare(sql).bind(...bindable(args)).run();
      return { changes: res.meta && Number.isFinite(res.meta.changes) ? res.meta.changes : 0 };
    },
  };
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
  const spec = specs.find(
    (s) => String(s.label || "").trim() === label || String(s.name || "").trim() === label
  );
  if (!spec) throw Object.assign(new Error("Unknown product specification."), { status: 400 });
  const baseMicro = parseSpecPriceMicro(spec.price);
  if (!(baseMicro > 0)) throw Object.assign(new Error("This product does not have a fixed online price."), { status: 400 });
  return { item, spec, baseMicro };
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

export function createStore(config, tron, env) {
  const db = createDb(env);

  async function addEvent(orderId, event, detail) {
    try {
      await db.run(
        "INSERT INTO payment_events (order_id, event, detail, created_at) VALUES (?, ?, ?, ?)",
        orderId || null,
        String(event),
        detail ? String(detail) : "",
        Date.now()
      );
    } catch (err) {
      console.error("[event] failed to write payment event:", err && err.message ? err.message : err);
    }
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

  async function getRow(identifier) {
    const id = String(identifier || "").trim();
    if (!id) return null;
    return db.first("SELECT * FROM orders WHERE id = ? OR payment_id = ?", id, id);
  }

  async function uniquePaymentId(now) {
    for (let i = 0; i < 12; i += 1) {
      const candidate = `AB-${dateKey(now)}-${randomHex(3)}`;
      const hit = await db.first("SELECT 1 AS x FROM orders WHERE payment_id = ?", candidate);
      if (!hit) return candidate;
    }
    return `AB-${dateKey(now)}-${randomHex(6)}`;
  }

  async function createOrder(productId, specLabel, fulfillmentInput) {
    if (!(await isValidTronAddress(config.usdtAddress))) {
      throw Object.assign(new Error("USDT receiving wallet is not configured on the server."), { status: 503 });
    }
    const { item, spec, baseMicro } = findCatalogueItem(productId, specLabel);
    const fulfillment = normalizeFulfillment(item, fulfillmentInput);
    const fulfillmentJson = Object.keys(fulfillment).length ? JSON.stringify(fulfillment) : null;
    const now = Date.now();
    const expiresAt = now + config.orderTtlSeconds * 1000;
    const paymentId = await uniquePaymentId(now);
    const orderId = crypto.randomUUID();

    for (let attempt = 0; attempt < 120; attempt += 1) {
      // Tiny unique 6-decimal USDT tail (0.000001–0.009999) generated on the server only.
      const tail = randomTail();
      const amountMicro = baseMicro + tail;
      try {
        await db.run(
          `INSERT INTO orders (
             id, payment_id, product_id, product_name, spec_label, spec_name, fulfillment_json,
             base_amount_micro, amount_micro, currency, network, address, status,
             required_confirmations, created_at, expires_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'USDT', 'TRON_TRC20', ?, ?, ?, ?, ?)`,
          orderId, paymentId, item.id, item.name, String(spec.label || ""), String(spec.name || ""),
          fulfillmentJson, baseMicro, amountMicro, config.usdtAddress, STATUS.WAITING,
          config.confirmationsRequired, now, expiresAt
        );
        await addEvent(orderId, "order_created", `base=${formatUsdtMicro(baseMicro)} amount=${formatUsdtMicro(amountMicro)}`);
        return publicOrder(await getRow(orderId), now);
      } catch (err) {
        if (!/UNIQUE|constraint/i.test(String(err && err.message))) break;
      }
    }
    throw Object.assign(new Error("Could not allocate a unique payment amount right now. Please try again."), { status: 409 });
  }

  async function expireIfNeeded(row, now = Date.now()) {
    if (!row) return row;
    if (row.status === STATUS.WAITING && !row.txid && now >= row.expires_at) {
      const res = await db.run(
        "UPDATE orders SET status = ?, last_checked_at = ? WHERE id = ? AND status = ? AND txid IS NULL",
        STATUS.EXPIRED, now, row.id, STATUS.WAITING
      );
      if (res.changes > 0) await addEvent(row.id, "order_expired", "expired without payment");
      return getRow(row.id);
    }
    return row;
  }

  async function getOrder(identifier) {
    const now = Date.now();
    const row = await expireIfNeeded(await getRow(identifier), now);
    return row ? publicOrder(row, now) : null;
  }

  async function setPayerAddress(identifier, address) {
    const row = await getRow(identifier);
    if (!row) throw Object.assign(new Error("Order not found."), { status: 404 });
    const addr = String(address || "").trim();
    if (!(await isValidTronAddress(addr))) throw Object.assign(new Error("Invalid TRON wallet address."), { status: 400 });
    await db.run("UPDATE orders SET payer_address = ? WHERE id = ?", addr, row.id);
    await addEvent(row.id, "wallet_connected", addr);
    return publicOrder(await getRow(row.id));
  }

  async function fulfillOrder(orderRow) {
    if (!orderRow) return;
    const fresh = await getRow(orderRow.id);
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
      await db.run("UPDATE orders SET fulfilled_at = ?, fulfillment_status = ? WHERE id = ?", now, "manual_pending", fresh.id);
      await addEvent(fresh.id, "fulfillment_required", "No FULFILLMENT_WEBHOOK_URL configured — process this order in the existing fulfilment flow.");
      return;
    }
    try {
      const body = JSON.stringify(payload);
      const headers = { "Content-Type": "application/json" };
      if (config.fulfillmentWebhookSecret) {
        headers["X-Acebase-Signature"] = await hmacSha256Hex(config.fulfillmentWebhookSecret, body);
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
      await db.run("UPDATE orders SET fulfilled_at = ?, fulfillment_status = ? WHERE id = ?", now, "webhook_sent", fresh.id);
      await addEvent(fresh.id, "fulfilled", "fulfillment webhook accepted");
    } catch (err) {
      await db.run("UPDATE orders SET fulfillment_status = ? WHERE id = ?", "webhook_failed", fresh.id);
      await addEvent(fresh.id, "fulfillment_failed", String(err && err.message ? err.message : err));
      console.error("[fulfillment] webhook failed:", err && err.message ? err.message : err);
    }
  }

  async function markSuccess(orderRow, txInfo, latestBlock) {
    const now = Date.now();
    const confirmations = Math.max(0, Number(latestBlock || 0) - Number(txInfo.blockNumber || 0));
    const res = await db.run(
      `UPDATE orders
       SET status = ?, confirmations = ?, received_amount_micro = COALESCE(received_amount_micro, amount_micro),
           detected_at = COALESCE(detected_at, ?), confirmed_at = ?, paid_at = ?, last_checked_at = ?
       WHERE id = ? AND status IN (?, ?, ?)`,
      STATUS.SUCCESS, confirmations, now, now, now, now, orderRow.id,
      STATUS.WAITING, STATUS.DETECTED, STATUS.CONFIRMING
    );
    if (res.changes > 0) {
      await addEvent(orderRow.id, "payment_successful", `txid=${orderRow.txid || ""} confirmations=${confirmations}`);
      await fulfillOrder(await getRow(orderRow.id));
    }
  }

  async function recordChainTx(tx, orderId, amountMicro, status, txInfo) {
    try {
      await db.run(
        `INSERT INTO chain_transactions
           (txid, order_id, from_address, to_address, contract_address, amount_micro, block_number, block_timestamp, status, raw_json, first_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        String(tx.transaction_id), orderId || null, String(tx.from || ""), String(tx.to || ""),
        String((tx.token_info && tx.token_info.address) || ""), amountMicro,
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
    if (await db.first("SELECT 1 AS x FROM chain_transactions WHERE txid = ?", String(tx.transaction_id))) return;
    const value = Number(tx.value);
    if (!Number.isSafeInteger(value) || value <= 0) return;

    const txTime = Number(tx.block_timestamp || 0);
    const exact = await db.first(
      `SELECT * FROM orders
       WHERE amount_micro = ? AND (txid IS NULL OR txid = ?)
         AND status IN (?, ?, ?, ?)
       ORDER BY created_at ASC LIMIT 1`,
      value, String(tx.transaction_id),
      STATUS.WAITING, STATUS.EXPIRED, STATUS.DETECTED, STATUS.CONFIRMING
    );

    if (exact) {
      const txInfo = await tron.getTransactionInfo(String(tx.transaction_id));
      if (!txInfo || !txInfo.success) {
        await recordChainTx(tx, exact.id, value, "failed", txInfo);
        await addEvent(exact.id, "payment_tx_failed", `txid=${tx.transaction_id} receipt=${txInfo ? txInfo.receiptResult : "missing"}`);
        return;
      }
      const late = txTime > exact.expires_at + 60000;
      if (late) {
        await recordChainTx(tx, exact.id, value, "late", txInfo);
        await db.run(
          `UPDATE orders SET txid = ?, received_amount_micro = ?, detected_at = ?, late_payment = 1,
             status = ?, admin_note = ?, last_checked_at = ? WHERE id = ? AND txid IS NULL`,
          String(tx.transaction_id), value, Date.now(), STATUS.EXPIRED,
          "Payment arrived after the order expired — manual review required.", Date.now(), exact.id
        );
        await addEvent(exact.id, "late_payment_detected", `txid=${tx.transaction_id} amount=${formatUsdtMicro(value)}`);
        return;
      }
      await recordChainTx(tx, exact.id, value, "success", txInfo);
      const confirmations = Math.max(0, Number(latestBlock || 0) - Number(txInfo.blockNumber || 0));
      const initialStatus = confirmations > 0 ? STATUS.CONFIRMING : STATUS.DETECTED;
      await db.run(
        `UPDATE orders SET txid = ?, received_amount_micro = ?, detected_at = ?, confirmations = ?,
           status = ?, last_checked_at = ? WHERE id = ? AND txid IS NULL`,
        String(tx.transaction_id), value, Date.now(), confirmations, initialStatus, Date.now(), exact.id
      );
      await addEvent(exact.id, "payment_detected", `txid=${tx.transaction_id} amount=${formatUsdtMicro(value)} confirmations=${confirmations}`);
      if (confirmations >= exact.required_confirmations) await markSuccess(await getRow(exact.id), txInfo, latestBlock);
      return;
    }

    // No exact match: attribute an under/over payment to a known order by connected payer
    // address or by a value inside that order's narrow base-amount band.
    const candidate = await db.first(
      `SELECT * FROM orders
       WHERE txid IS NULL
         AND status IN (?, ?, ?, ?)
         AND (
           (payer_address = ? AND ? > 0)
           OR (base_amount_micro <= ? AND ? <= base_amount_micro + 9999 AND amount_micro != ?)
         )
       ORDER BY created_at ASC LIMIT 1`,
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
    await db.run(
      `UPDATE orders SET txid = ?, received_amount_micro = ?, detected_at = ?, confirmations = ?,
         late_payment = ?, status = ?, admin_note = ?, last_checked_at = ?
       WHERE id = ? AND txid IS NULL`,
      String(tx.transaction_id), value, Date.now(), Math.max(0, Number(latestBlock || 0) - Number(txInfo.blockNumber || 0)),
      lateFlag, status, note, Date.now(), candidate.id
    );
    await addEvent(candidate.id, status, `txid=${tx.transaction_id} amount=${formatUsdtMicro(value)}`);
  }

  async function refreshConfirming(order, latestBlock) {
    if (!order.txid) return;
    let info;
    try {
      info = await tron.getTransactionInfo(order.txid);
    } catch (err) {
      console.error("[tron] confirmation check failed:", err && err.message ? err.message : err);
      return;
    }
    if (!info) return;
    const confirmations = Math.max(0, Number(latestBlock || 0) - Number(info.blockNumber || 0));
    if (!info.success) {
      await db.run("UPDATE orders SET confirmations = ?, last_checked_at = ? WHERE id = ?", confirmations, Date.now(), order.id);
      return;
    }
    if (confirmations >= order.required_confirmations) {
      await markSuccess(order, info, latestBlock);
      return;
    }
    const status = confirmations > 0 ? STATUS.CONFIRMING : STATUS.DETECTED;
    await db.run(
      "UPDATE orders SET confirmations = ?, status = ?, last_checked_at = ? WHERE id = ? AND status IN (?, ?)",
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
      const confirming = await db.all(
        "SELECT * FROM orders WHERE status IN (?, ?) AND txid IS NOT NULL",
        STATUS.DETECTED, STATUS.CONFIRMING
      );
      const awaiting = await db.first(
        `SELECT MIN(created_at) AS min_created FROM orders
         WHERE txid IS NULL AND (status IN (?, ?) OR (status = ? AND created_at >= ?))`,
        STATUS.WAITING, STATUS.DETECTED, STATUS.EXPIRED, Date.now() - config.latePaymentLookbackMs
      );

      let latestBlock = null;
      try {
        latestBlock = (await tron.getNowBlock()).number;
      } catch (err) {
        stats.errors += 1;
        console.error("[tron] latest block unavailable; keeping current statuses:", err && err.message ? err.message : err);
        return stats;
      }

      for (const order of confirming) {
        try {
          await refreshConfirming(order, latestBlock);
        } catch (err) {
          stats.errors += 1;
          console.error("[scan] confirming error:", err && err.message ? err.message : err);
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
              console.error("[scan] transfer error:", err && err.message ? err.message : err);
            }
          }
        } catch (err) {
          stats.errors += 1;
          console.error("[tron] transaction scan failed:", err && err.message ? err.message : err);
        }
      }

      // Mark orders expired only after scanning so an on-time transfer can still be recognised by block time.
      const now = Date.now();
      const expired = await db.all(
        "SELECT id FROM orders WHERE status = ? AND txid IS NULL AND expires_at <= ?",
        STATUS.WAITING, now
      );
      for (const row of expired) {
        const res = await db.run(
          "UPDATE orders SET status = ?, last_checked_at = ? WHERE id = ? AND status = ? AND txid IS NULL",
          STATUS.EXPIRED, now, row.id, STATUS.WAITING
        );
        if (res.changes > 0) await addEvent(row.id, "order_expired", "expired without payment");
      }
      lastScanStartedAt = started;
      return stats;
    } finally {
      scanning = false;
    }
  }

  async function checkOrder(identifier) {
    const row = await getRow(identifier);
    if (!row) throw Object.assign(new Error("Order not found."), { status: 404 });
    if (row.status === STATUS.SUCCESS || row.status === STATUS.UNDERPAID || row.status === STATUS.OVERPAID) {
      return getOrder(row.id);
    }
    if (Date.now() - lastScanStartedAt > 1500) {
      await scanOnce();
    }
    return getOrder(row.id);
  }

  return {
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
