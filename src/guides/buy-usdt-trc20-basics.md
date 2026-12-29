---
layout: layouts/article.njk
title: "How to get USDT on TRC20 and pay on AceBase"
description: "Get USDT on TRON (TRC20), open a digital product on AceBase, and pay the exact amount from a wallet you control. No seed phrases, no wrong networks."
permalink: "/guides/buy-usdt-trc20-basics/"
---

<div class="ab-mag" markdown="0">

  <section class="ab-hero ab-hero--article ab-hero--photo">
    <div class="ab-hero__media">
      <img src="/assets/guides/payment/buy-usdt-trc20-basics.svg" alt="USDT on TRON (TRC20) payment guide cover" loading="eager" decoding="async">
    </div>
    <div class="ab-hero__copy">
      <h1 class="ab-hero__title">How to get USDT on TRC20 and pay on AceBase</h1>
      <p class="ab-hero__excerpt">AceBase accepts USDT on TRON (TRC20) for digital products. You get USDT into a wallet you control, open a product, and pay the exact amount shown on the order page — we never ask for a seed phrase or private key.</p>
    </div>
  </section>

  <section class="ab-section">
    <div class="ab-section__head">
      <h2 class="ab-section__title">TRC20 is a network, not a coin</h2>
    </div>
    <p>USDT exists on several blockchains at the same time: Ethereum (ERC-20), BNB Chain (BEP-20), and TRON (TRC20). They look similar on an exchange screen, but they are not interchangeable. Sending USDT on the wrong network can make it hard or impossible to recover automatically, so check the network before every withdrawal and every payment.</p>
    <p>AceBase uses <strong>USDT on TRON (TRC20)</strong> because transfers are fast and inexpensive compared with Ethereum. A TRON address starts with <strong>T</strong>; if the address you are looking at starts with <strong>0x</strong>, it is an Ethereum-style address and belongs to a different network. The official USDT TRC20 contract is <code>TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t</code>.</p>
    <table>
      <thead>
        <tr><th>Check before you send</th><th>What to look for</th></tr>
      </thead>
      <tbody>
        <tr><td>Network</td><td>TRON / TRC20</td></tr>
        <tr><td>Token</td><td>USDT only — not TRX, not bridged or wrapped tokens</td></tr>
        <tr><td>Receiving address</td><td>Starts with T; comes from your AceBase payment page</td></tr>
        <tr><td>Amount</td><td>Exactly the amount shown on the order page</td></tr>
      </tbody>
    </table>
  </section>

  <section class="ab-section">
    <div class="ab-section__head">
      <h2 class="ab-section__title">Where to get USDT</h2>
    </div>
    <p>Most buyers already hold USDT on an exchange such as Binance, Bybit, Bitget, MEXC, OKX, or a local exchange. What you need for an AceBase order is USDT in a <strong>self-custody TRON wallet</strong> that you control, because you will confirm the transfer yourself.</p>
    <ol>
      <li><strong>Use a TRON-compatible wallet.</strong> TronLink, TokenPocket, Trust Wallet, and hardware wallets that support TRON all work. Download wallet software from the official source only.</li>
      <li><strong>Withdraw USDT on TRON (TRC20).</strong> On your exchange withdrawal screen, choose TRON / TRC20, paste your wallet's T-address, and check that both the network and address match.</li>
      <li><strong>Keep a little TRX or energy.</strong> Sending USDT on TRON is a smart-contract call and uses energy; if the wallet has no energy, it burns a small amount of TRX instead. See <a href="/guides/tron-energy-explained/">What is TRON energy?</a> for the details.</li>
    </ol>
    <p>Never share your wallet seed phrase or private key with anyone. AceBase will never ask for either, and no legitimate payment page needs them.</p>
  </section>

  <section class="ab-section">
    <div class="ab-section__head">
      <h2 class="ab-section__title">Pay on an AceBase product</h2>
    </div>
    <ol>
      <li><strong>Open the product page.</strong> In the <a href="/services/">Services</a>, open a product card and choose the package you want. Check the region or server notes first — for example, gift-card credit is region-locked and game top-ups need the correct player ID.</li>
      <li><strong>Click “Pay with USDT”.</strong> AceBase creates an order and sends you to the payment page. The page shows the order number, product and package, a 20-minute countdown, the exact USDT amount, the TRON (TRC20) receiving address, and a QR code.</li>
      <li><strong>Pay the exact amount.</strong> The amount includes a tiny unique decimal tail so the blockchain transfer can be matched to your order automatically. Do not round it, send more, or send less. You can scan the QR code, copy the address into your wallet, or use <strong>Connect Wallet</strong> and <strong>Pay with Wallet</strong> if you use TronLink or a compatible wallet.</li>
      <li><strong>Wait for confirmation.</strong> Keep the payment page open or use <strong>Check Payment</strong>. The order usually moves from <em>Waiting for payment</em> to <em>Payment detected</em>, <em>Confirming</em>, and then <em>Payment successful</em> after 19 TRON blocks. Network conditions can change the timing.</li>
    </ol>
    <p>If your wallet cannot connect, you can still pay manually by copying the address or scanning the QR code. The receiving address is always shown on the AceBase payment page. Never send funds to an address someone sends you in a chat message or email.</p>
  </section>

  <section class="ab-section">
    <div class="ab-section__head">
      <h2 class="ab-section__title">After you pay</h2>
    </div>
    <p>When the payment is confirmed on TRON, the order status updates to <em>Payment successful</em>. Digital orders are then processed in the AceBase fulfilment flow. Keep your order number or Payment ID and be ready to send whatever the product needs — usually a player ID/UID and server, an account email, or nothing extra for a redeem code. The fastest way to send delivery details or ask about an order is the <strong>Online Chat</strong> button or the email address on the site.</p>
    <p>You can come back to <a href="/order/">How to Pay</a> at any time to track an order with its order number or Payment ID. If a payment expires before it is detected, or the amount does not match, the order is flagged for manual review instead of being marked successful — contact support with the order number and transaction TXID.</p>
    <p>Keep these safety rules in mind:</p>
    <ul>
      <li>AceBase never asks for your wallet seed phrase, private key, or “verification” signature.</li>
      <li>Never send your game account password. Game top-ups use your player ID, not your login.</li>
      <li>Send only USDT on TRON (TRC20) to the address shown on your own order page.</li>
      <li>Blockchain transfers are irreversible. Check the network, address, and exact amount before confirming.</li>
    </ul>
  </section>

  <section class="ab-section">
    <div class="ab-section__head">
      <h2 class="ab-section__title">Frequently asked questions</h2>
    </div>
    <h3>Do I need to send USDT manually to an address?</h3>
    <p>You can. After you click Pay with USDT, the order page shows a TRON (TRC20) address and QR code for that order. You may connect a compatible wallet instead. Either way, use only the payment page created for your order.</p>
    <h3>Do I need TRX for gas?</h3>
    <p>Sending USDT on TRON uses energy. If your wallet has no energy, it burns a little TRX to complete the transfer. Keeping a few TRX in the same wallet avoids a failed “insufficient balance” attempt. AceBase does not charge a separate TRX fee.</p>
    <h3>What happens if I send the wrong amount or network?</h3>
    <p>Underpaid, overpaid, and late payments are recorded for manual review rather than auto-credited. Wrong-network transfers cannot be recovered automatically. Contact support with your order number and transaction TXID as soon as possible; do not send a second transfer until you have checked with support.</p>
    <h3>Which wallets work with Pay with Wallet?</h3>
    <p>Any browser wallet that injects a TRON provider, such as TronLink or TokenPocket, can connect on desktop. On mobile, scanning the QR code or copying the address into your wallet is usually the simplest route.</p>
  </section>

  <!-- footer:start -->
  <section class="ab-section">
    <header class="ab-section__head">
      <h2 class="ab-section__title">Next steps</h2>
    </header>
    <p>Ready to order? Browse <a href="/services/">products</a>, read <a href="/faq/">AceBase FAQ</a>, or check <a href="/order/">How to Pay</a> for the full payment-page walkthrough. More guides sit in <a href="/guides/">Guides</a>.</p>
  </section>
  <!-- footer:end -->

</div>
