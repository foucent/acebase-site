import gear from "./gear.js";

const KEYWORDS = {
  "pubg-mobile": "PUBG Mobile UC",
  "pubg-gcoin": "PUBG G-COIN",
  "arena-breakout": "Arena Breakout Bonds",
  "delta-force": "Delta Force Coins",
  "valorant": "VALORANT Points",
  "cs2": "CS2 Keys and Wallet",
  "apex-legends": "Apex Legends Coins",
  "pubg-gcoins": "PUBG G-COIN CDK",
  "genshin-impact": "Genshin Impact Crystals",
  "identity-v": "Identity V Echoes",
  "honor-of-kings": "Honor of Kings Tokens",
  "honkai-star-rail": "Honkai Star Rail Shards",
  "zenless-zone-zero": "Zenless Zone Zero Monochrome",
  "wuthering-waves": "Wuthering Waves Lunites",
  "free-fire": "Free Fire Diamonds",
  "mobile-legends": "Mobile Legends Diamonds",
  "fortnite": "Fortnite V-Bucks",
  "roblox-gift-card": "Roblox Gift Card",
  "steam-wallet": "Steam Wallet Gift Card",
  "apple-gift-card": "Apple iTunes Gift Card",
  "google-play-gift-card": "Google Play Gift Card",
  "netflix-gift-card": "Netflix Gift Card",
  "playstation-gift-card": "PlayStation Gift Card",
  "xbox-gift-card": "Xbox Gift Card",
  "nintendo-eshop-gift-card": "Nintendo eShop Gift Card",
  "discord-nitro": "Discord Nitro",
  "telegram-premium": "Telegram Premium",
  "douyin-cn": "Douyin Diamonds",
  "kuaishou-cn": "Kuaishou Coins",
  "xiaohongshu": "Xiaohongshu Shubi",
  "app-store-china-card": "App Store China Gift Card",
  "honor-of-kings-cn": "Honor of Kings CN Tokens",
  "hpjy-cn": "Game for Peace Tokens",
};

const SUMMARIES = {
  "pubg-mobile": "PUBG Mobile UC is the premium in-game currency used for skins, crates, emotes and the Royale Pass. AceBase tops up your PUBG Mobile account by Player ID with USDT on TRON (TRC20).",
  "pubg-gcoin": "PUBG G-COIN is the premium currency for PUBG: Battlegrounds cosmetics, passes and crate items. Choose a G-COIN package, enter your PUBG Player ID and pay with USDT (TRC20).",
  "arena-breakout": "Arena Breakout Bonds unlock cases, keys and premium supplies in the tactical extraction shooter. Enter your Arena Breakout Player ID and choose the Bond package you need.",
  "delta-force": "Delta Force Coins are used for premium bundles, skins and battle pass content in Delta Force. Top up by Player ID / UID with a package that matches your account.",
  "valorant": "VALORANT Points buy skins, weapon bundles, battle passes and Radianite upgrades. Enter your Riot ID (Name#TAG) so the points are delivered to the correct Riot account.",
  "cs2": "CS2 Case Keys and Steam Wallet credit let you unlock cases or add funds to your Steam account. Enter your Steam account name or email and choose the item you need.",
  "apex-legends": "Apex Legends Coins buy Apex Packs, event cosmetics and battle pass content. Provide your EA account email so the coins reach the right EA account.",
  "pubg-gcoins": "PUBG G-COIN CDK is a digital code redeemed for PUBG G-COIN. AceBase sends the code to the email address you enter after USDT payment confirms.",
  "genshin-impact": "Genshin Impact Genesis Crystals buy Intertwined Fates, weapon banner pulls and premium bundles; Blessing of the Welkin Moon is also available. Enter your UID and server.",
  "identity-v": "Identity V Echoes unlock costumes, accessories, essences and event items in the gothic survival game. Enter your Identity V Player ID to top up the correct account.",
  "honor-of-kings": "Honor of Kings Tokens buy heroes, skins, passes and event rewards on the global server. Enter your Player ID and choose the token package you want.",
  "honkai-star-rail": "Honkai: Star Rail Oneiric Shards buy Stellar Jades, Star Rail Passes and premium bundles; the Express Supply Pass is also available. Enter your UID and server.",
  "zenless-zone-zero": "Zenless Zone Zero Monochrome buys Polychromes, Encrypted Master Tapes and premium bundles, including the Inter-Knot Membership. Enter your UID and server.",
  "wuthering-waves": "Wuthering Waves Lunites buy Radiant Tides, weapon pulls and premium bundles, including the Lunite Subscription. Enter your UID and server.",
  "free-fire": "Free Fire Diamonds unlock skins, bundles, Booyah Pass tiers and event rewards. Enter your Free Fire Player ID and choose the diamond package or pass you need.",
  "mobile-legends": "Mobile Legends Diamonds buy heroes, skins, Twilight Pass and event items. Enter both your MLBB User ID and Zone ID so the diamonds reach the right account.",
  "fortnite": "Fortnite V-Bucks and packs deliver cosmetics, Battle Pass content and bundles to your Epic Games account. Enter your Epic Games account email to receive the purchase.",
  "roblox-gift-card": "A Roblox Gift Card code adds Robux to your Roblox account so you can buy items and avatar upgrades. The code is sent to the email address you provide.",
  "steam-wallet": "A Steam Wallet Gift Card adds USD credit to your Steam wallet for games, DLC, items and in-game purchases. The code is delivered by email.",
  "apple-gift-card": "An Apple / iTunes Gift Card adds US App Store and iTunes credit for apps, games, subscriptions and in-app purchases. The code is delivered by email.",
  "google-play-gift-card": "A Google Play Gift Card adds US Google Play credit for apps, games, movies and in-app purchases. The code is delivered to the email address you enter.",
  "netflix-gift-card": "A Netflix Gift Card adds US Netflix credit for subscription payments. The gift card code is delivered by email after USDT payment confirms.",
  "playstation-gift-card": "A PlayStation Gift Card adds US PlayStation Store credit for games, add-ons and subscriptions. The code is delivered by email.",
  "xbox-gift-card": "An Xbox Gift Card adds US Microsoft Store credit for games, add-ons and subscriptions. The code is delivered by email after payment confirms.",
  "nintendo-eshop-gift-card": "A Nintendo eShop Gift Card adds US eShop credit for games, DLC and Nintendo Switch Online. The code is delivered by email.",
  "discord-nitro": "Discord Nitro unlocks enhanced server features, custom emoji, larger uploads and streaming perks. Provide the email linked to the Discord account you want upgraded.",
  "telegram-premium": "Telegram Premium adds larger uploads, faster downloads, exclusive stickers and extra features to your Telegram account. Enter the Telegram @username to activate.",
  "douyin-cn": "Douyin Diamonds are the in-app coins used for gifts and premium content on Douyin China. Enter the Douyin account ID or bound phone number to top up.",
  "kuaishou-cn": "Kuaishou Coins are the in-app currency used for gifts on Kuaishou China. Enter the Kuaishou account ID or bound phone number of the account to top up.",
  "xiaohongshu": "Xiaohongshu Shubi are the in-app coins used for gifts and content on Xiaohongshu China. Enter the Xiaohongshu account ID or bound phone number to top up.",
  "app-store-china-card": "An App Store China Gift Card adds CNY credit to a China-region Apple ID for apps, games and in-app purchases. The code is delivered by email.",
  "honor-of-kings-cn": "Honor of Kings CN Tokens buy heroes, skins and event items on the China server. Enter the game account ID or bound QQ / WeChat account details.",
  "hpjy-cn": "Game for Peace Tokens are the premium currency for the China version of PUBG Mobile. Enter the correct Player ID so the tokens reach the right account.",
};

const TYPE_GROUPS = [
  ["pubg-mobile", "pubg-gcoin", "arena-breakout", "delta-force", "valorant", "cs2", "apex-legends", "genshin-impact", "identity-v", "honor-of-kings", "honkai-star-rail", "zenless-zone-zero", "wuthering-waves", "free-fire", "mobile-legends", "fortnite"],
  ["roblox-gift-card", "steam-wallet", "apple-gift-card", "google-play-gift-card", "netflix-gift-card", "playstation-gift-card", "xbox-gift-card", "nintendo-eshop-gift-card", "app-store-china-card", "pubg-gcoins"],
  ["discord-nitro", "telegram-premium"],
  ["douyin-cn", "kuaishou-cn", "xiaohongshu", "honor-of-kings-cn", "hpjy-cn"],
];

function wordCount(text) {
  return String(text || "").trim().split(/\s+/).filter(Boolean).length;
}

function padAnswer(text, extras) {
  let out = String(text || "").trim();
  for (const extra of extras || []) {
    if (wordCount(out) >= 40) break;
    out += " " + extra;
  }
  if (wordCount(out) > 60) {
    const words = out.split(/\s+/);
    out = words.slice(0, 60).join(" ").replace(/[,;:]$/, "") + ".";
  }
  return out;
}

function fitTitle(keyword, item) {
  const gift = (item.detailType || "") === "Gift Card" || item.id === "pubg-gcoins";
  const candidates = gift
    ? [
        `${keyword} — Instant Email Code Delivery | AceBase`,
        `${keyword} — Instant Code Delivery | AceBase`,
        `${keyword} — Buy with USDT (TRC20) | AceBase`,
        `${keyword} | Buy with USDT on AceBase`,
      ]
    : [
        `${keyword} Top Up — Instant USDT Delivery | AceBase`,
        `${keyword} Top Up — Buy with USDT (TRC20) | AceBase`,
        `${keyword} Top Up with USDT (TRC20) | AceBase`,
        `${keyword} — Buy with USDT | AceBase`,
        `${keyword} Top Up — Fast USDT Checkout | AceBase`,
      ];
  return candidates.find((t) => t.length >= 50 && t.length <= 60) || candidates[0];
}

function fitMeta(textCandidates) {
  for (const candidate of textCandidates) {
    if (candidate.length >= 140 && candidate.length <= 160) return candidate;
  }
  const base = textCandidates[0];
  if (base.length < 140) {
    const extras = [" Prices in USD.", " Fast, secure checkout.", " Instant digital delivery."];
    let out = base;
    for (const extra of extras) {
      if (out.length >= 140) break;
      if ((out + extra).length <= 160) out += extra;
    }
    return out;
  }
  const words = base.split(/\s+/);
  let out = "";
  for (const word of words) {
    const next = out ? out + " " + word : word;
    if (next.length > 160) break;
    out = next;
  }
  out = out.replace(/[,;:.]+$/, "");
  if (out.length >= 160) {
    const trimmed = out.split(/\s+/);
    while (trimmed.length && trimmed.join(" ").length > 159) trimmed.pop();
    out = trimmed.join(" ");
  }
  return out + ".";
}

function relatedFor(id) {
  const group = TYPE_GROUPS.find((g) => g.includes(id)) || [];
  if (!group.length) return [];
  const index = group.indexOf(id);
  const out = [];
  for (let step = 1; step < group.length && out.length < 3; step += 1) {
    const next = group[(index + step) % group.length];
    if (next && next !== id) out.push(next);
  }
  return out;
}

const items = gear.filter((item) => item.category === "digital");
const byId = new Map(items.map((item) => [item.id, item]));
const result = {};

for (const item of items) {
  const id = item.id;
  const keyword = KEYWORDS[id] || item.name;
  const summary = SUMMARIES[id] || `${item.name} delivered digitally by AceBase.`;
  const fields = Array.isArray(item.fulfillmentFields) ? item.fulfillmentFields : [];
  const labels = fields.map((f) => f.label || f.name);
  const fieldText = labels.length > 1
    ? labels.slice(0, -1).join(", ") + " and " + labels[labels.length - 1]
    : (labels[0] || "the required account details");
  const specCount = Array.isArray(item.specs) ? item.specs.length : 0;
  const fromPrice = specCount
    ? item.specs[0].priceText
    : (item.price || "the listed price");
  const typeLabel = item.detailType || "Game Top-up";
  const region = item.detailRegion || "Global";

  const titleTag = fitTitle(keyword, item);
  let metaFieldText = fieldText;
  if (fields.length === 1 && fields[0].type === "email") metaFieldText = "your email address";
  else if (metaFieldText.length > 22) metaFieldText = "your account details";
  const metaDescription = fitMeta([
    `Buy ${keyword} at AceBase with USDT (TRC20). Compare ${specCount} packages from ${fromPrice}, enter ${metaFieldText}, and get digital delivery after payment confirms.`,
    `Buy ${keyword} with USDT (TRC20) on AceBase. Choose from ${specCount} packages from ${fromPrice}, enter ${metaFieldText}, and get delivery after payment confirms.`,
    `Buy ${keyword} with USDT (TRC20) on AceBase. ${specCount} packages from ${fromPrice}; enter ${metaFieldText} and get digital delivery after payment confirms.`,
    `Buy ${keyword} with USDT (TRC20) on AceBase. Choose from ${specCount} packages from ${fromPrice} and enter ${metaFieldText}; delivery follows payment confirmation.`,
    `Top up ${keyword} with USDT (TRC20) on AceBase. Choose from ${specCount} packages from ${fromPrice}, enter ${metaFieldText}, and get delivery after payment confirms.`,
    `Buy ${keyword} with USDT (TRC20) on AceBase. ${specCount} packages from ${fromPrice}; enter ${metaFieldText} for digital delivery after payment confirms.`,
    `Buy ${keyword} with USDT on TRON (TRC20) at AceBase. Choose from ${specCount} packages from ${fromPrice}, enter ${metaFieldText}, and get digital delivery after payment confirms.`,
    `Buy ${keyword} with USDT (TRC20) on AceBase. Select from ${specCount} packages starting at ${fromPrice}, enter ${metaFieldText}, and receive digital delivery after payment.`,
    `Buy ${keyword} with USDT (TRC20) on AceBase. Choose from ${specCount} packages from ${fromPrice}; enter ${metaFieldText} and receive digital delivery after payment confirms.`,
  ]);
  const h1 = `Buy ${keyword} with USDT (TRC20)`;
  const intro = `${keyword} top-up for ${fieldText}: choose a package, enter your details and pay with USDT on TRON (TRC20). Your order enters the delivery flow once payment confirms on-chain.`;

  const baseFaqs = [
    {
      q: `How do I buy ${keyword} with USDT on AceBase?`,
      a: padAnswer(
        `Choose a ${keyword} package in Select Amount, enter ${fieldText} in Order Information, then click Buy Now and pay the exact USDT amount shown on TRON (TRC20). Your order begins processing after payment confirms on-chain.`,
        ["Keep your order number for tracking and follow-up."]
      ),
    },
    {
      q: `What information do I need to provide for ${keyword}?`,
      a: padAnswer(
        `For ${keyword} you need to provide ${fieldText}. Enter each detail exactly as it appears on your account before paying; the Buy Now button stays locked until every required field passes validation.`,
        ["Double-check the details before payment because digital deliveries cannot be reversed."]
      ),
    },
    {
      q: `Which payment method can I use for ${keyword}?`,
      a: padAnswer(
        `AceBase accepts USDT on TRON (TRC20) only for ${keyword}. After checkout you get a 20-minute payment window with the exact amount, receiving address and QR code; cards, bank transfers and other tokens are not supported for automatic confirmation.`,
        ["Keep a little TRX in your wallet for network energy."]
      ),
    },
    {
      q: `How long does ${keyword} delivery take?`,
      a: padAnswer(
        `${keyword} is delivered digitally after your USDT payment confirms on TRON. Most orders enter the delivery flow shortly after confirmation, though some products may need extra verification. Keep your order number ready if you need support.`,
        ["Delivery timing can vary with network confirmations and product checks."]
      ),
    },
  ];

  let typeFaq;
  if (item.id === "pubg-mobile" || item.id === "pubg-gcoin" || item.id === "arena-breakout" || item.id === "delta-force" || item.id === "identity-v" || item.id === "honor-of-kings" || item.id === "free-fire" || item.id === "mobile-legends" || item.id === "genshin-impact" || item.id === "honkai-star-rail" || item.id === "zenless-zone-zero" || item.id === "wuthering-waves" || item.id === "valorant" || item.id === "cs2" || item.id === "apex-legends" || item.id === "fortnite" || item.id === "hpjy-cn") {
    typeFaq = {
      q: `Who can use ${keyword} on AceBase?`,
      a: padAnswer(
        `You need an active game account matching the ${fieldText} you enter. ${item.detailNote || "Make sure the account region matches the product before paying."} Top-ups go to the account you specify and cannot be transferred after delivery.`,
        ["Check your profile ID and region inside the game before payment."]
      ),
    };
  } else if ((item.detailType || "") === "Subscription") {
    typeFaq = {
      q: `Which account receives ${keyword}?`,
      a: padAnswer(
        `${item.detailNote || `The subscription is activated on the account matching the ${fieldText} you enter.`} Fill in ${fieldText} before payment; the Buy Now button unlocks once the details pass validation, and activation starts after USDT payment confirms.`,
        ["Confirm the account before paying because subscription activations cannot be moved later."]
      ),
    };
  } else if (item.id === "douyin-cn" || item.id === "kuaishou-cn" || item.id === "xiaohongshu" || item.id === "honor-of-kings-cn") {
    typeFaq = {
      q: `Does ${keyword} require a China-region account?`,
      a: padAnswer(
        `Yes. ${keyword} requires a China-region account. ${item.detailNote || `Enter the exact ${fieldText} used by the account.`} The top-up is sent to the account you specify after payment confirms, and wrong account details can fail the delivery.`,
        ["Check the account ID or bound phone number inside the app before paying."]
      ),
    };
  } else {
    typeFaq = {
      q: `Are ${keyword} codes region-locked?`,
      a: padAnswer(
        `${item.detailNote || `${keyword} codes are region-locked where stated and cannot be exchanged once delivered.`} Enter the correct email before paying; the digital code is sent after USDT payment confirms on TRON and cannot be exchanged once delivered.`,
        ["Check your store region and email address before payment."]
      ),
    };
  }

  const faqs = [...baseFaqs, typeFaq];
  const related = relatedFor(id)
    .map((rid) => {
      const target = byId.get(rid);
      if (!target) return null;
      return { id: rid, name: target.name, url: target.detailUrl || `/top-ups/${rid}/` };
    })
    .filter(Boolean);
  const baseUrl = "https://acebase.cc";
  const url = `${baseUrl}/top-ups/${id}/`;
  const imageUrl = `${baseUrl}${item.image}`;
  const offers = (item.specs || []).map((spec) => ({
    "@type": "Offer",
    name: spec.name,
    price: String(spec.price),
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
    url,
  }));
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name: item.name,
        description: metaDescription,
        image: imageUrl,
        brand: { "@type": "Brand", name: "AceBase" },
        category: typeLabel,
        offers,
      },
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: h1,
        description: metaDescription,
        image: imageUrl,
        datePublished: "2027-01-01",
        dateModified: "2027-01-01",
        mainEntityOfPage: url,
        author: { "@type": "Organization", name: "AceBase" },
        publisher: { "@type": "Organization", name: "AceBase" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Services", item: `${baseUrl}/services/` },
          { "@type": "ListItem", position: 3, name: item.name, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  result[id] = {
    titleTag,
    metaDescription,
    h1,
    intro,
    summary,
    fieldText,
    related,
    faqs,
    jsonLd: JSON.stringify(jsonLd),
  };
}

export default result;
