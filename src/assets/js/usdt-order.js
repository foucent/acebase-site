/* AceBase — order detail / status page for direct USDT (TRC20) orders. */
(function () {
  "use strict";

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
  var orderId = (params.get("id") || params.get("order") || "").trim();

  var el = {
    form: document.getElementById("orderLookupForm"),
    input: document.getElementById("orderLookupInput"),
    error: document.getElementById("orderError"),
    loading: document.getElementById("orderLoading"),
    content: document.getElementById("orderContent"),
    heading: document.getElementById("orderHeading"),
    status: document.getElementById("orderStatus"),
    statusLabel: document.getElementById("orderStatusLabel"),
    paymentId: document.getElementById("orderPaymentId"),
    id: document.getElementById("orderId"),
    product: document.getElementById("orderProduct"),
    spec: document.getElementById("orderSpec"),
    fulfillmentRow: document.getElementById("orderFulfillmentRow"),
    fulfillment: document.getElementById("orderFulfillment"),
    baseAmount: document.getElementById("orderBaseAmount"),
    amount: document.getElementById("orderAmountUsdt"),
    created: document.getElementById("orderCreated"),
    expires: document.getElementById("orderExpires"),
    paid: document.getElementById("orderPaid"),
    message: document.getElementById("orderMessage"),
    steps: document.getElementById("orderSteps"),
    txInfo: document.getElementById("orderTxInfo"),
    txLink: document.getElementById("orderTxLink"),
    confirmations: document.getElementById("orderConfirmations"),
    received: document.getElementById("orderReceived"),
    next: document.getElementById("orderNext"),
    payLink: document.getElementById("orderPayLink"),
    checkBtn: document.getElementById("orderCheckBtn"),
    address: document.getElementById("orderAddress")
  };

  var state = { order: null, pollTimer: null, checking: false };

  function formatDate(ms) {
    if (!ms) return "—";
    try {
      return new Date(Number(ms)).toLocaleString();
    } catch (e) {
      return String(ms);
    }
  }

  function showError(message) {
    if (el.loading) el.loading.classList.add("hidden");
    if (el.content) el.content.classList.add("hidden");
    if (el.error) {
      el.error.textContent = message;
      el.error.classList.remove("hidden");
    }
  }

  function renderSteps(status) {
    if (!el.steps) return;
    var order = ["waiting_for_payment", "payment_detected", "confirming", "payment_successful"];
    var idx = order.indexOf(status);
    Array.prototype.forEach.call(el.steps.querySelectorAll(".ab-pay-step"), function (step) {
      var key = step.getAttribute("data-step");
      var i = order.indexOf(key);
      step.classList.remove("is-done", "is-current", "is-error");
      if (status === "payment_expired" || status === "underpaid" || status === "overpaid") {
        if (key === "waiting_for_payment") step.classList.add("is-error");
        return;
      }
      if (idx === -1) return;
      if (i < idx) step.classList.add("is-done");
      else if (i === idx) step.classList.add("is-current");
    });
  }

  function nextStepCopy(order) {
    if (order.status === "waiting_for_payment") return "Send the exact USDT amount on TRON (TRC20) using the payment page, then wait for automatic confirmation.";
    if (order.status === "payment_detected") return "We detected your transfer on TRON. Waiting for the required network confirmations.";
    if (order.status === "confirming") return "Your transaction is being confirmed on TRON. This page refreshes automatically.";
    if (order.status === "payment_successful") return "Payment confirmed. Your order has moved into the AceBase fulfilment flow.";
    if (order.status === "payment_expired") {
      return order.late_payment
        ? "A payment arrived after expiry. It has been recorded and needs manual review — contact support with the Payment ID."
        : "This order expired without a confirmed payment. You can reopen the payment page or contact support if you already sent funds.";
    }
    if (order.status === "underpaid") return "The amount received is less than the exact amount required. Contact support with the Payment ID so it can be reviewed.";
    if (order.status === "overpaid") return "The amount received is more than the exact amount required. Contact support with the Payment ID so it can be reviewed.";
    return "";
  }

  function renderFulfillment(order) {
    var details = Array.isArray(order.fulfillment_details) ? order.fulfillment_details : [];
    if (el.fulfillmentRow) el.fulfillmentRow.classList.toggle("hidden", !details.length);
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
    if (el.heading) el.heading.textContent = "Order " + (order.payment_id || "");
    if (el.status) el.status.setAttribute("data-status", order.status);
    if (el.statusLabel) el.statusLabel.textContent = order.status_label || order.status;
    if (el.paymentId) el.paymentId.textContent = order.payment_id || "—";
    if (el.id) el.id.textContent = order.id || "—";
    if (el.product) el.product.textContent = order.product_name || "—";
    if (el.spec) el.spec.textContent = order.spec_label || "—";
    renderFulfillment(order);
    if (el.baseAmount) el.baseAmount.textContent = "$" + Number(order.base_amount_usdt || 0).toFixed(2);
    if (el.amount) el.amount.textContent = order.amount_usdt || "—";
    if (el.created) el.created.textContent = formatDate(order.created_at);
    if (el.expires) el.expires.textContent = formatDate(order.expires_at);
    if (el.paid) el.paid.textContent = order.paid_at ? formatDate(order.paid_at) : "—";
    if (el.message) el.message.textContent = order.message || "";
    if (el.address) el.address.textContent = order.address || "—";
    if (el.next) el.next.textContent = nextStepCopy(order);
    renderSteps(order.status);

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

    if (el.payLink) {
      var canPay = order.status === "waiting_for_payment" || (order.status === "payment_expired" && !order.late_payment && !order.txid);
      el.payLink.classList.toggle("hidden", !canPay);
      el.payLink.href = "/pay/?order=" + encodeURIComponent(order.id);
    }
    var canCheck = ["waiting_for_payment", "payment_expired", "payment_detected", "confirming"].indexOf(order.status) !== -1;
    if (el.checkBtn) el.checkBtn.classList.toggle("hidden", !canCheck);
  }

  async function refreshOrder() {
    if (!orderId) return;
    try {
      var data = await apiFetch("/api/orders/" + encodeURIComponent(orderId));
      if (data && data.order) {
        if (el.loading) el.loading.classList.add("hidden");
        if (el.error) el.error.classList.add("hidden");
        if (el.content) el.content.classList.remove("hidden");
        renderOrder(data.order);
      } else {
        showError("Order not found.");
      }
    } catch (err) {
      if (!state.order) showError(err.message || "Order not found.");
    }
  }

  async function checkPayment() {
    if (!orderId || state.checking) return;
    state.checking = true;
    if (el.checkBtn) {
      el.checkBtn.disabled = true;
      el.checkBtn.textContent = "Checking…";
    }
    try {
      var data = await apiFetch("/api/orders/" + encodeURIComponent(orderId) + "/check", { method: "POST" });
      if (data && data.order) renderOrder(data.order);
    } catch (err) {
      if (el.error) {
        el.error.textContent = err.message || "Could not check payment.";
        el.error.classList.remove("hidden");
      }
    } finally {
      state.checking = false;
      if (el.checkBtn) {
        el.checkBtn.disabled = false;
        el.checkBtn.textContent = "Check Payment";
      }
    }
  }

  function boot() {
    if (el.form) {
      el.form.addEventListener("submit", function (event) {
        event.preventDefault();
        var value = (el.input && el.input.value ? el.input.value : "").trim();
        if (!value) return;
        window.location.href = "/order/?id=" + encodeURIComponent(value);
      });
    }
    if (el.checkBtn) el.checkBtn.addEventListener("click", checkPayment);
    if (!orderId) {
      if (el.loading) el.loading.classList.add("hidden");
      return;
    }
    if (el.input) el.input.value = orderId;
    if (el.loading) el.loading.classList.remove("hidden");
    refreshOrder().then(function () {
      if (!state.order) return;
      var track = document.getElementById("orderTrack");
      if (track && track.scrollIntoView) {
        window.setTimeout(function () { track.scrollIntoView({ block: "start" }); }, 120);
      }
      state.pollTimer = window.setInterval(function () {
        if (document.hidden) return;
        refreshOrder();
      }, 8000);
    });
  }

  boot();
})();
