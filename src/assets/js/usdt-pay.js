/* AceBase — direct USDT (TRON TRC20) payment page.
 * Talks only to the AceBase order API; never trusts a client-side amount or txid.
 */
(function () {
  "use strict";

  var TRON_MAINNET_GENESIS = "00000000000000001ebf88508a03865c71d452e25f4d51194196a1d22b6653dc";
  var USDT_CONTRACT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";

  var config = {};
  try {
    var cfgEl = document.getElementById("usdt-direct-config");
    config = cfgEl ? JSON.parse(cfgEl.textContent) : {};
  } catch (e) {
    config = {};
  }

  function apiBase() {
    var base = String(config.apiBase || "").replace(/\/+$/, "");
    if (base) return base;
    var host = window.location.hostname || "";
    var isLocal = host === "localhost" || host === "127.0.0.1" || /^192\.168\./.test(host) || /^10\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
    if (isLocal && window.location.port !== "8787") {
      return window.location.protocol + "//" + host + ":8787";
    }
    return "";
  }

  async function apiFetch(path, options) {
    var res = await fetch(apiBase() + path, options || {});
    var data = {};
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) throw new Error((data && data.error) || "Request failed (" + res.status + ")");
    return data;
  }

  var params = new URLSearchParams(window.location.search);
  var orderId = (params.get("order") || params.get("id") || "").trim();

  var el = {
    error: document.getElementById("payError"),
    loading: document.getElementById("payLoading"),
    content: document.getElementById("payContent"),
    status: document.getElementById("payStatus"),
    statusLabel: document.getElementById("payStatusLabel"),
    paymentId: document.getElementById("payPaymentId"),
    product: document.getElementById("payProduct"),
    spec: document.getElementById("paySpec"),
    fulfillmentRow: document.getElementById("payFulfillmentRow"),
    fulfillment: document.getElementById("payFulfillment"),
    fulfillmentNote: document.getElementById("payFulfillmentNote"),
    baseAmount: document.getElementById("payBaseAmount"),
    amount: document.getElementById("payAmountUsdt"),
    amountInline: document.getElementById("payAmountInline"),
    qrAmount: document.getElementById("payQrAmount"),
    network: document.getElementById("payNetwork"),
    address: document.getElementById("payAddress"),
    qr: document.getElementById("payQr"),
    countdown: document.getElementById("payCountdown"),
    steps: document.getElementById("paySteps"),
    message: document.getElementById("payMessage"),
    txInfo: document.getElementById("payTxInfo"),
    txLink: document.getElementById("payTxLink"),
    confirmations: document.getElementById("payConfirmations"),
    received: document.getElementById("payReceived"),
    copyBtn: document.getElementById("copyAddressBtn"),
    checkBtn: document.getElementById("checkPaymentBtn"),
    walletStatus: document.getElementById("walletStatus"),
    walletAddress: document.getElementById("walletAddress"),
    connectBtn: document.getElementById("connectWalletBtn"),
    payWalletBtn: document.getElementById("payWalletBtn")
  };

  var state = {
    order: null,
    clockOffset: 0,
    qrReady: false,
    redirecting: false,
    walletAddress: "",
    walletMainnet: false,
    pollTimer: null,
    countdownTimer: null,
    checking: false
  };

  function showError(message) {
    if (el.loading) el.loading.classList.add("hidden");
    if (el.content) el.content.classList.add("hidden");
    if (el.error) {
      el.error.textContent = message;
      el.error.classList.remove("hidden");
    }
  }

  function setStatus(status, label) {
    if (!el.status) return;
    el.status.setAttribute("data-status", status);
    if (el.statusLabel) el.statusLabel.textContent = label || status;
  }

  function renderSteps(status) {
    if (!el.steps) return;
    var order = ["waiting_for_payment", "payment_detected", "confirming", "payment_successful"];
    var idx = order.indexOf(status);
    Array.prototype.forEach.call(el.steps.querySelectorAll(".ab-pay-step"), function (step) {
      var stepKey = step.getAttribute("data-step");
      var stepIdx = order.indexOf(stepKey);
      step.classList.remove("is-done", "is-current", "is-error");
      if (status === "payment_expired" || status === "underpaid" || status === "overpaid") {
        if (stepKey === "waiting_for_payment") step.classList.add("is-error");
        return;
      }
      if (idx === -1) return;
      if (stepIdx < idx) step.classList.add("is-done");
      else if (stepIdx === idx) step.classList.add("is-current");
    });
  }

  function renderQr(address) {
    if (state.qrReady || !address || !el.qr) return;
    try {
      var qr = qrcode(0, "M");
      qr.addData(address);
      qr.make();
      el.qr.innerHTML = qr.createSvgTag({
        cellSize: 5,
        margin: 2,
        alt: "AceBase USDT TRC20 receiving address",
        title: "AceBase USDT receiving address",
        scalable: true
      });
      state.qrReady = true;
    } catch (err) {
      el.qr.textContent = "QR unavailable — copy the address instead.";
    }
  }

  function formatDuration(ms) {
    var total = Math.max(0, Math.ceil(ms / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function updateCountdown() {
    var order = state.order;
    if (!order || !el.countdown) return;
    if (order.status === "payment_successful" || (order.status === "payment_expired" && !order.txid)) {
      el.countdown.textContent = "00:00";
      return;
    }
    var remaining = order.expires_at - (Date.now() + state.clockOffset);
    if (remaining <= 0) {
      el.countdown.textContent = "00:00";
      if (order.status === "waiting_for_payment" && !state.checking) {
        refreshOrder();
      }
      return;
    }
    el.countdown.textContent = formatDuration(remaining);
  }

  function updateWalletButtons() {
    if (!el.payWalletBtn) return;
    var waiting = state.order && state.order.status === "waiting_for_payment";
    el.payWalletBtn.disabled = !(waiting && state.walletAddress && state.walletMainnet && !state.checking);
  }

  function renderFulfillment(order) {
    var details = Array.isArray(order.fulfillment_details) ? order.fulfillment_details : [];
    if (el.fulfillmentRow) el.fulfillmentRow.classList.toggle("hidden", !details.length);
    if (el.fulfillmentNote) el.fulfillmentNote.classList.toggle("hidden", !details.length);
    if (!el.fulfillment) return;
    el.fulfillment.textContent = "";
    details.forEach(function (item, idx) {
      if (idx) el.fulfillment.appendChild(document.createElement("br"));
      var span = document.createElement("span");
      span.textContent = (item.label || item.name || "") + ": " + (item.value || "");
      el.fulfillment.appendChild(span);
    });
  }

  function renderOrder(order) {
    state.order = order;
    state.clockOffset = Number(order.server_time || Date.now()) - Date.now();

    if (el.paymentId) el.paymentId.textContent = order.payment_id || order.id;
    if (el.product) el.product.textContent = order.product_name || "—";
    if (el.spec) el.spec.textContent = order.spec_label || "—";
    renderFulfillment(order);
    if (el.baseAmount) el.baseAmount.textContent = "$" + Number(order.base_amount_usdt || 0).toFixed(2);
    if (el.amount) el.amount.textContent = order.amount_usdt;
    if (el.amountInline) el.amountInline.textContent = order.amount_usdt;
    if (el.qrAmount) el.qrAmount.textContent = order.amount_usdt;
    if (el.network) el.network.textContent = order.network_label || "TRON (TRC20)";
    if (el.address) el.address.textContent = order.address;
    if (el.message) el.message.textContent = order.message || "";
    renderQr(order.address);
    renderSteps(order.status);
    setStatus(order.status, order.status_label);
    if (el.txInfo) {
      if (order.txid) {
        el.txInfo.classList.remove("hidden");
        if (el.txLink) {
          el.txLink.textContent = order.txid;
          el.txLink.href = "https://tronscan.org/#/transaction/" + encodeURIComponent(order.txid);
        }
        if (el.confirmations) {
          el.confirmations.textContent = "Confirmations: " + Number(order.confirmations || 0) + " / " + Number(order.required_confirmations || 0);
        }
        if (el.received) {
          el.received.textContent = order.received_amount_usdt
            ? "Received: " + order.received_amount_usdt + " USDT" + (order.late_payment ? " (after expiry)" : "")
            : "";
        }
      } else {
        el.txInfo.classList.add("hidden");
      }
    }
    updateCountdown();
    updateWalletButtons();

    if (order.status === "payment_successful") {
      if (el.checkBtn) el.checkBtn.disabled = true;
      if (el.payWalletBtn) el.payWalletBtn.disabled = true;
      if (el.connectBtn) el.connectBtn.disabled = true;
      if (!state.redirecting) {
        state.redirecting = true;
        if (el.walletStatus) el.walletStatus.textContent = "Payment successful. Redirecting to your order page…";
        window.setTimeout(function () {
          window.location.href = "/order/?id=" + encodeURIComponent(order.id);
        }, 1400);
      }
    } else {
      if (el.checkBtn) el.checkBtn.disabled = false;
      updateWalletButtons();
    }
  }

  async function refreshOrder() {
    if (!orderId) return;
    try {
      var data = await apiFetch("/api/orders/" + encodeURIComponent(orderId));
      if (data && data.order) renderOrder(data.order);
    } catch (err) {
      if (!state.order) showError(err.message || "Order not found.");
    }
  }

  async function checkPayment(silent) {
    if (!orderId || state.checking) return;
    state.checking = true;
    if (el.checkBtn) {
      el.checkBtn.disabled = true;
      el.checkBtn.textContent = "Checking…";
    }
    try {
      var data = await apiFetch("/api/orders/" + encodeURIComponent(orderId) + "/check", { method: "POST" });
      if (data && data.order) renderOrder(data.order);
      else if (!silent && el.walletStatus) el.walletStatus.textContent = "Payment not detected yet. Wait a moment and check again.";
    } catch (err) {
      if (!silent) showWalletStatus("Could not check payment: " + (err.message || "network error"));
    } finally {
      state.checking = false;
      if (el.checkBtn) {
        el.checkBtn.textContent = "Check Payment";
        el.checkBtn.disabled = !!(state.order && state.order.status === "payment_successful");
      }
      updateWalletButtons();
    }
  }

  function showWalletStatus(message) {
    if (el.walletStatus) el.walletStatus.textContent = message;
  }

  async function isMainnet(tronWeb) {
    var host = String((tronWeb.fullNode && tronWeb.fullNode.host) || "");
    if (/shasta|nile|testnet/i.test(host)) return false;
    try {
      var fn = tronWeb.trx.getBlockByNumber || tronWeb.trx.getBlock;
      if (typeof fn === "function") {
        var block = await fn.call(tronWeb.trx, 0);
        var id = block && (block.blockID || (block.block_header && block.block_header.raw_data && ""));
        if (id) return id === TRON_MAINNET_GENESIS;
      }
    } catch (e) {}
    return /trongrid\.io/i.test(host) && !/shasta|nile/i.test(host);
  }

  async function connectWallet() {
    showWalletStatus("Connecting wallet…");
    try {
      if (window.tronLink && typeof window.tronLink.request === "function") {
        var result = await window.tronLink.request({ method: "tron_requestAccounts" });
        if (result && result.code && result.code !== 200) {
          throw new Error(result.message || "Wallet connection was rejected.");
        }
      } else if (!window.tronWeb) {
        throw new Error("No TRON wallet detected. Install TronLink or TokenPocket, or copy the receiving address to pay manually.");
      }

      for (var i = 0; i < 24; i += 1) {
        if (window.tronWeb && window.tronWeb.defaultAddress && window.tronWeb.defaultAddress.base58) break;
        await new Promise(function (resolve) { setTimeout(resolve, 150); });
      }
      var tronWeb = window.tronWeb;
      if (!tronWeb || !tronWeb.defaultAddress || !tronWeb.defaultAddress.base58) {
        throw new Error("Wallet is locked or not connected. Open your TRON wallet and try again.");
      }
      var address = tronWeb.defaultAddress.base58;
      var mainnet = await isMainnet(tronWeb);
      state.walletAddress = address;
      state.walletMainnet = mainnet;
      if (el.walletAddress) {
        el.walletAddress.textContent = address;
        el.walletAddress.classList.remove("hidden");
      }
      if (!mainnet) {
        showWalletStatus("Wrong network. Switch your wallet to TRON Mainnet to pay with USDT.");
        updateWalletButtons();
        return;
      }
      showWalletStatus("Wallet connected on TRON Mainnet.");
      updateWalletButtons();
      if (state.order) {
        try {
          await apiFetch("/api/orders/" + encodeURIComponent(state.order.id) + "/wallet", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ address: address })
          });
        } catch (e) {}
      }
    } catch (err) {
      state.walletAddress = "";
      state.walletMainnet = false;
      if (el.walletAddress) el.walletAddress.classList.add("hidden");
      showWalletStatus((err && err.message) || "Could not connect wallet.");
      updateWalletButtons();
    }
  }

  async function payWithWallet() {
    var order = state.order;
    if (!order || order.status !== "waiting_for_payment") return;
    if (!state.walletAddress || !state.walletMainnet) {
      await connectWallet();
      if (!state.walletAddress || !state.walletMainnet) return;
    }
    if (Date.now() + state.clockOffset >= order.expires_at) {
      showWalletStatus("This order has expired. Check payment or create a new order.");
      return;
    }
    var tronWeb = window.tronWeb;
    if (!tronWeb || !tronWeb.defaultAddress || tronWeb.defaultAddress.base58 !== state.walletAddress) {
      showWalletStatus("Wallet account changed. Click Connect Wallet again.");
      state.walletAddress = "";
      updateWalletButtons();
      return;
    }
    var oldText = el.payWalletBtn.textContent;
    el.payWalletBtn.disabled = true;
    el.payWalletBtn.textContent = "Confirm in wallet…";
    try {
      var contractAddress = order.usdt_contract || config.usdtContract || USDT_CONTRACT;
      var contract = await tronWeb.contract().at(contractAddress);
      // amount_micro is the exact integer USDT amount in micro-units (6 decimals), generated by the server.
      var result = await contract.transfer(order.address, String(order.amount_micro)).send({ feeLimit: 150000000 });
      var txid = "";
      if (typeof result === "string") txid = result;
      else if (result && result.txid) txid = result.txid;
      else if (result && result.transaction && result.transaction.txID) txid = result.transaction.txID;
      showWalletStatus(
        txid
          ? "Transaction submitted: " + txid + ". Waiting for TRON confirmation…"
          : "Transaction submitted. Waiting for TRON confirmation…"
      );
      await checkPayment(true);
    } catch (err) {
      var msg = err && err.message ? err.message : String(err || "Wallet payment failed.");
      if (/reject|denied|cancel/i.test(msg)) showWalletStatus("Transaction was cancelled in your wallet.");
      else showWalletStatus("Wallet payment failed: " + msg);
    } finally {
      el.payWalletBtn.textContent = oldText || "Pay with Wallet";
      updateWalletButtons();
    }
  }

  async function copyAddress() {
    var address = state.order ? state.order.address : "";
    if (!address) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(address);
      else {
        var ta = document.createElement("textarea");
        ta.value = address;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      var old = el.copyBtn.textContent;
      el.copyBtn.textContent = "Copied!";
      setTimeout(function () { el.copyBtn.textContent = old; }, 1600);
    } catch (err) {
      showWalletStatus("Could not copy automatically — select the address and copy it.");
    }
  }

  function boot() {
    if (!orderId) {
      showError("Missing order number. Open the payment page from your order link.");
      return;
    }
    if (el.copyBtn) el.copyBtn.addEventListener("click", copyAddress);
    if (el.checkBtn) el.checkBtn.addEventListener("click", function () { checkPayment(false); });
    if (el.connectBtn) el.connectBtn.addEventListener("click", connectWallet);
    if (el.payWalletBtn) el.payWalletBtn.addEventListener("click", payWithWallet);

    refreshOrder().then(function () {
      if (!state.order) {
        if (el.error && el.error.classList.contains("hidden")) showError("Order not found.");
        return;
      }
      if (el.loading) el.loading.classList.add("hidden");
      if (el.content) el.content.classList.remove("hidden");
      var interval = Number(config.pollIntervalMs) || 5000;
      state.pollTimer = window.setInterval(function () {
        if (document.hidden || state.redirecting) return;
        refreshOrder();
      }, interval);
      state.countdownTimer = window.setInterval(updateCountdown, 500);
    });
  }

  boot();
})();
