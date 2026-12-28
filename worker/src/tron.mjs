const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Validate a TRON base58check address (0x41-prefixed 20-byte payload with a valid checksum). */
export async function isValidTronAddress(value) {
  const address = String(value || "").trim();
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)) return false;
  try {
    let num = 0n;
    for (const ch of address) {
      const idx = BASE58_ALPHABET.indexOf(ch);
      if (idx < 0) return false;
      num = num * 58n + BigInt(idx);
    }
    const bytes = [];
    for (let i = 0; i < 25; i += 1) {
      bytes.unshift(Number(num & 0xffn));
      num >>= 8n;
    }
    if (num !== 0n || bytes.length !== 25 || bytes[0] !== 0x41) return false;
    const payload = new Uint8Array(bytes.slice(0, 21));
    const checksum = bytes.slice(21);
    const first = new Uint8Array(await crypto.subtle.digest("SHA-256", payload));
    const second = new Uint8Array(await crypto.subtle.digest("SHA-256", first));
    return checksum.every((b, i) => b === second[i]);
  } catch (err) {
    return false;
  }
}

/** Convert an integer micro-USDT amount (6 decimals) to a fixed 6-decimal string. */
export function formatUsdtMicro(micro) {
  const n = BigInt(micro);
  const neg = n < 0n;
  const abs = neg ? -n : n;
  const whole = abs / 1000000n;
  const frac = (abs % 1000000n).toString().padStart(6, "0");
  return (neg ? "-" : "") + whole.toString() + "." + frac;
}

export async function hmacSha256Hex(secret, body) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return bytesToHex(new Uint8Array(sig));
}

function headers(apiKey) {
  const out = { "Content-Type": "application/json" };
  if (apiKey) out["TRON-PRO-API-KEY"] = apiKey;
  return out;
}

async function requestJson(url, options, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (err) {
      data = null;
    }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || text.slice(0, 200) || `HTTP ${res.status}`;
      throw new Error(`TronGrid HTTP ${res.status}: ${msg}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export function createTronClient(config) {
  const base = config.tronApiBase;
  const apiKey = config.tronApiKey;

  async function getNowBlock() {
    const data = await requestJson(`${base}/wallet/getnowblock`, { headers: headers(apiKey) });
    const number = data && data.block_header && data.block_header.raw_data && data.block_header.raw_data.number;
    const timestamp = data && data.block_header && data.block_header.raw_data && data.block_header.raw_data.timestamp;
    if (!Number.isFinite(number)) throw new Error("TronGrid returned an invalid latest block");
    return { number, timestamp };
  }

  async function getTransactionInfo(txid) {
    const data = await requestJson(`${base}/wallet/gettransactioninfobyid`, {
      method: "POST",
      headers: headers(apiKey),
      body: JSON.stringify({ value: String(txid) }),
    });
    if (!data || !data.id || !Number.isFinite(data.blockNumber)) return null;
    const receiptResult = data.receipt && data.receipt.result ? String(data.receipt.result) : "";
    const topResult = data.result ? String(data.result) : "";
    // A TRC20 transfer is only considered successful when the transaction receipt explicitly says SUCCESS.
    const success = receiptResult === "SUCCESS" || (!data.receipt && topResult === "SUCCESS");
    return {
      txid: String(data.id),
      blockNumber: Number(data.blockNumber),
      blockTimestamp: Number(data.blockTimeStamp || 0),
      success,
      receiptResult: receiptResult || topResult,
      raw: data,
    };
  }

  async function listIncomingUsdt(address, minTimestamp, maxPages = 8, pageLimit = 200) {
    const out = [];
    let fingerprint = "";
    for (let page = 0; page < maxPages; page += 1) {
      const params = new URLSearchParams({
        only_to: "true",
        limit: String(pageLimit),
        contract_address: config.usdtContract,
        min_timestamp: String(Math.max(0, Math.trunc(minTimestamp))),
      });
      if (fingerprint) params.set("fingerprint", fingerprint);
      const url = `${base}/v1/accounts/${encodeURIComponent(address)}/transactions/trc20?${params.toString()}`;
      const data = await requestJson(url, { headers: headers(apiKey) });
      if (!data || data.success === false || !Array.isArray(data.data)) {
        throw new Error("TronGrid returned an invalid TRC20 transaction list");
      }
      for (const tx of data.data) out.push(tx);
      fingerprint = data.meta && data.meta.fingerprint ? String(data.meta.fingerprint) : "";
      if (!fingerprint || data.data.length < pageLimit) break;
    }
    return out;
  }

  return { getNowBlock, getTransactionInfo, listIncomingUsdt };
}
