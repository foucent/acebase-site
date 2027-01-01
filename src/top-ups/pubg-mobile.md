---
layout: layouts/article.njk
title: "PUBG Mobile UC Top Up — Packages, Delivery & FAQ"
description: "PUBG Mobile UC reference prices from $0.80 — ten packages up to 30,000 + 10,500 UC. What UC buys, how a UID top-up works, where to find your player ID, and answers to the usual questions. Direct USDT (TRC20) payment is available from /services/."
permalink: "/top-ups/pubg-mobile/"
---

<!-- 商品详情页（2026-11-07，用户：「将 https://acebase.cc/game/ 的 PUBG Mobile UC
     $0.80 … 从 https://topuplist.com/product/pubgm 复制它的介绍和FAQ，生成一个
     商品详情页」）。

     卡片 2026-11-08 随游戏那一组回到了 /game/（用户：「新增一个 Game 类目，将
     /services/ 中的游戏移过去」），本页也跟着搬成 docs/game/pubg-mobile/，地址
     /game/pubg-mobile/，由 /game/#pubg-mobile 那张卡的标题与动作行的 Read more
     链过来（生成器的 DETAIL_PAGES）。
     同日晚些时候用户「/game/ 改名为 Top-ups」：docs/game/ → docs/top-ups/，
     本页地址变成 /top-ups/pubg-mobile/，旧地址 404；「More from Game」改成
     「More from Top-ups」，/top-up/ 那两条链同时改成 /news/。
     2026-11-08 用户「将 news的商品移到 …/top-ups/，并将 top-ups/改名为
     Top ups」：那两张外充卡并进 /top-ups/，所以下面 More 段里的 Telegram 与
     Douyin 两条链改成 /top-ups/ 的锚点；页名改叫「Top ups」，「More from」那一
     行跟着改。
     2026-11-11 目录页 /top-ups/ 删了（用户：「将 /top-ups/ 的商品移至 /，商品
     只显示最低那一档的价格」），十九张卡搬上首页货架、id 不变，所以这一段改叫
     「More game top-ups」，三条链指向 /#pubg-gcoin、/#telegram、/#douyin-top-up，
     末一条指向首页货架 /#gear。本页地址不变，入口是首页 PUBG 那张卡的标题。

     正文与 FAQ 取自 topuplist 的 PUBG MOBILE 页，但**不提来源站名**，也不搬它的促销段
     （“Why Choose Topuplist” 五条、评分与评论）：介绍只留游戏、UC、用途、UID 这几段
     讲解，下单流程改写成本站的（Inquire → 在线客服，见 sourcing.js 发出的话术）。
     价格与档位一律照 /services/ 卡片里的十档抄，不另算、不写“折扣价”。区服限制
     （原页写着不支持韩/日/台/越）是那家的政策，本站不复制、不声明，只让客人把区服
     一并发给客服确认。

     样式全部复用 uncrate.css 的现成块：.ab-hero--article + --photo 的横幅、
     .ab-section / .ab-section__head、default 表格、.ab-card__more > .ab-request
     的动作行按钮（sourcing.css）。本页没有新增 CSS。 -->

<div class="ab-mag" markdown="0">

  <section class="ab-hero ab-hero--article ab-hero--photo">
    <div class="ab-hero__media">
      <img src="/assets/digital/pubg-mobile.png" alt="PUBG Mobile UC wordmark" loading="eager" decoding="async">
    </div>
    <div class="ab-hero__copy">
      <h1 class="ab-hero__title">PUBG Mobile UC</h1>
      <p class="ab-hero__excerpt">UC is the premium currency of PUBG Mobile — the wallet behind skins, vehicle cosmetics, emotes and the Royale Pass. Select a UC amount, enter your PUBG Mobile Player ID, and pay directly with USDT (TRC20). UC is credited to your account shortly after payment confirms.</p>
      <div class="ab-topup-tags" aria-label="Product features">
        <span>Global</span>
        <span>Instant Delivery</span>
      </div>
      <div class="ab-topup-note" role="note"><strong>Important Note:</strong> Not available for Japanese / Korean / Taiwan / Vietnam servers.</div>
      <p class="ab-hero__more"><a href="#packages">Select a UC amount</a></p>
    </div>
  </section>

  <section class="ab-section" id="packages">
    <div class="ab-section__head">
      <h2 class="ab-section__title">Select Top Up Amount</h2>
    </div>
    <p>Choose the UC package you want, enter your Player ID and pay with USDT (TRC20). Only Player ID is required; the final USDT amount is confirmed on the order page.</p>
    <div class="ab-topup-buy" data-topup data-product-id="pubg-mobile">
      <div class="ab-topup-packages" role="radiogroup" aria-label="Select Top Up Amount">
        {% for g in gear %}{% if g.id == "pubg-mobile" %}{% for spec in g.specs %}
        <button type="button" class="ab-topup-pkg{% if loop.first %} is-selected{% endif %}" role="radio" aria-checked="{{ 'true' if loop.first else 'false' }}" data-topup-spec="{{ spec.label }}" data-topup-price="{{ spec.price }}" data-topup-price-text="{{ spec.priceText }}">
          <span class="ab-topup-pkg__radio" aria-hidden="true"></span>
          <span class="ab-topup-pkg__label">{{ spec.label }}</span>
          <span class="ab-topup-pkg__badge">Instant</span>
          <span class="ab-topup-pkg__price">{{ spec.priceText }}</span>
        </button>
        {% endfor %}{% endif %}{% endfor %}
      </div>
      <aside class="ab-topup-order" aria-label="Order information">
        <h3 class="ab-topup-order__title">Order Information</h3>
        <label class="ab-topup-field">
          <span class="ab-topup-field__label">Player ID <span class="ab-topup-req">*</span></span>
          <span class="ab-topup-input-wrap">
            <input class="ab-topup-input" type="number" inputmode="numeric" pattern="[0-9]*" name="player_id" id="topupPlayerId" data-fulfill-field="player_id" data-field-label="Player ID" data-min-length="5" data-max-length="20" data-pattern="^[0-9]+$" placeholder="Enter Player ID" autocomplete="off" aria-describedby="topupPlayerHint" required>
            <a href="#find-uid" class="ab-topup-help" aria-label="How to find your Player ID">?</a>
          </span>
        </label>
        <p class="ab-topup-hint" id="topupPlayerHint">Only Player ID is required for PUBG Mobile UC top-up. Enter it correctly to avoid top-up errors or delays.</p>
        <div class="ab-topup-total"><span>Total</span><strong id="topupTotal">$0.80</strong></div>
        <p class="ab-topup-lock" id="topupLock" aria-live="polite">Enter your Player ID to unlock payment.</p>
        <button type="button" class="ab-topup-buy-btn" id="topupBuyBtn" disabled>Buy Now · Pay with USDT</button>
        <p class="ab-topup-method">Payment method: USDT (TRC20) only. You will confirm the exact USDT amount on the payment page.</p>
      </aside>
    </div>
  </section>

  <section class="ab-section" id="about">
    <div class="ab-section__head">
      <h2 class="ab-section__title">The game</h2>
    </div>
    <p>PUBG Mobile is a mobile battle royale game built around tactical survival. Players drop into a battlefield, gather supplies, use terrain and vehicles to their advantage, and fight the rest of the lobby to be the last one standing.</p>
    <p>Beyond the classic battle royale mode, the game keeps adding new maps, new modes, cosmetic systems and seasonal content, so there is always something new to play for.</p>
    <p>For anyone who wants more cosmetic content, a personalised account and the season's rewards, UC is one of the most important resources in the game.</p>
  </section>

  <section class="ab-section" id="what-is-uc">
    <div class="ab-section__head">
      <h2 class="ab-section__title">What UC is</h2>
    </div>
    <p>UC is the premium in-game currency of PUBG Mobile. It is not sold inside the match; it is bought with real money and then spent on the things free play does not unlock.</p>
    <h3>Cosmetics</h3>
    <p>Character skins, weapon skins, vehicle skins, outfits and appearance accessories, emotes, voice packs and the rest of the personalisation content.</p>
    <h3>Royale Pass and seasonal rewards</h3>
    <p>UC buys or upgrades the Royale Pass, which is how a season's pass rewards and its exclusive content are unlocked.</p>
    <h3>Crates, bundles and event items</h3>
    <p>Special bundles, limited-time event items, crate contents and other premium resources are priced in UC as well.</p>
    <p>In short: if you want your account to look different, to collect limited rewards and to stand out on the battlefield, UC is the currency that pays for it.</p>
  </section>

  <section class="ab-section" id="how-to-order">
    <div class="ab-section__head">
      <h2 class="ab-section__title">How to order</h2>
    </div>
    <p>UC cannot usually be earned in any consistent way through free play, so a top-up is the practical route. A top-up credits UC to the Player ID of an existing account — nothing is installed, and no password is needed.</p>
    <h3>How to top up PUBG Mobile UC</h3>
    <ol>
      <li>Select the UC amount you need in <a href="#packages">Select Top Up Amount</a>.</li>
      <li>Enter your <strong>PUBG Mobile Player ID</strong> in Order Information — only Player ID is required.</li>
      <li>Click <strong>Buy Now</strong> and pay with USDT (TRC20).</li>
      <li>Once payment confirms, UC is credited to your Player ID shortly. You can stay logged in throughout the transaction.</li>
    </ol>
    <h3>Important information</h3>
    <ul>
      <li><strong>Only Player ID is required</strong> for PUBG Mobile UC top-up.</li>
      <li>Please enter your Player ID correctly to avoid top-up errors or delayed UC.</li>
      <li><strong>Not available for Japanese / Korean / Taiwan / Vietnam servers.</strong></li>
      <li>You may stay logged in throughout the transaction; the UC is credited to your PUBG Mobile account once complete.</li>
    </ul>
    <p><strong>Check your Player ID before you pay.</strong> Once an order is in progress it is much harder to change, and UC sent to the wrong account cannot be pulled back.</p>
  </section>

  <section class="ab-section" id="find-uid">
    <div class="ab-section__head">
      <h2 class="ab-section__title">Where to find your UID</h2>
    </div>
    <ol>
      <li>Log in to PUBG Mobile.</li>
      <li>Tap your profile avatar or player profile icon.</li>
      <li>The profile page shows your Player ID / UID.</li>
    </ol>
    <p>Make sure the UID you send matches the account you want topped up — it is the only thing the order is tied to.</p>
  </section>

  <section class="ab-section" id="faq">
    <div class="ab-section__head">
      <h2 class="ab-section__title">FAQ</h2>
    </div>
    <h3>What is PUBG Mobile UC used for?</h3>
    <p>UC is the premium currency in PUBG Mobile. It buys skins, outfits, vehicle cosmetics, emotes and voice packs and bundles, and it unlocks or upgrades the Royale Pass.</p>
    <h3>What information do you need to top up?</h3>
    <p>Only your correct PUBG Mobile Player ID (UID) and the UC package you want. For direct USDT payment on this page or the Services, enter your Player ID before payment unlocks. This service is not available for Japanese / Korean / Taiwan / Vietnam servers.</p>
    <h3>Where do I find my PUBG Mobile UID?</h3>
    <p>Log in to the game, tap your profile avatar or player profile icon, and the Player ID / UID is on the profile page.</p>
    <h3>How long does a UC top-up take?</h3>
    <p>Once payment is confirmed and the order has been processed, UC is normally credited as soon as possible. The actual time depends on the order, and the chat stays open until it lands.</p>
    <h3>Can I top up UC for a friend?</h3>
    <p>Generally yes. The order goes to whichever UID you send, so a friend's player ID works the same way as your own.</p>
    <h3>What if I sent the wrong UID?</h3>
    <p>Message us as soon as you notice. Once the order has entered processing it can become much harder to change, which is why the UID is worth double-checking before sending payment.</p>
  </section>

  <section class="ab-section" id="more">
    <div class="ab-section__head">
      <h2 class="ab-section__title">More game top-ups</h2>
    </div>
    <p><a href="/#pubg-gcoin">PUBG G-COIN</a> &middot; <a href="/#telegram">Telegram Stars</a> &middot; <a href="/#douyin-top-up">Douyin Live</a> &middot; <a href="/#gear">the whole shelf on the home page</a></p>
  </section>

</div>

<script src="/assets/js/topup-detail.js" defer></script>

<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "What is PUBG Mobile UC used for?",
          "acceptedAnswer": { "@type": "Answer", "text": "UC is the premium currency in PUBG Mobile. It buys skins, outfits, vehicle cosmetics, emotes and voice packs and bundles, and it unlocks or upgrades the Royale Pass." }
        },
        {
          "@type": "Question",
          "name": "What information do you need to top up?",
          "acceptedAnswer": { "@type": "Answer", "text": "Only your correct PUBG Mobile Player ID (UID) and the UC package you want. Enter your Player ID before paying; this service is not available for Japanese / Korean / Taiwan / Vietnam servers." }
        },
        {
          "@type": "Question",
          "name": "Where do I find my PUBG Mobile UID?",
          "acceptedAnswer": { "@type": "Answer", "text": "Log in to the game, tap your profile avatar or player profile icon, and the Player ID / UID is on the profile page." }
        },
        {
          "@type": "Question",
          "name": "How long does a UC top-up take?",
          "acceptedAnswer": { "@type": "Answer", "text": "Once payment is confirmed and the order has been processed, UC is normally credited as soon as possible. The actual time depends on the order, and the chat stays open until it lands." }
        },
        {
          "@type": "Question",
          "name": "Can I top up UC for a friend?",
          "acceptedAnswer": { "@type": "Answer", "text": "Generally yes. The order goes to whichever UID you send, so a friend's player ID works the same way as your own." }
        },
        {
          "@type": "Question",
          "name": "What if I sent the wrong UID?",
          "acceptedAnswer": { "@type": "Answer", "text": "Message us as soon as you notice. Once the order has entered processing it can become much harder to change, which is why the UID is worth double-checking before sending payment." }
        }
      ]
    }
  ]
}
</script>
