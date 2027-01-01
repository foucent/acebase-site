import gear from "./gear.js";

const categories = [
  {
    slug: "services",
    key: "digital",
    label: "Services",
    description: "Browse all AceBase products with direct USDT (TRC20) checkout.",
    seoTitle: "Buy Digital Game Top-Ups and Gift Cards with USDT | AceBase",
    seoDescription: "Buy PUBG Mobile UC, game currencies, gift cards and subscriptions on AceBase with USDT (TRC20). Compare packages, enter required details and pay directly."
  },
  {
    slug: "gear",
    key: "gear",
    label: "Gear",
    description: "Mice, mousepads and custom keyboards — reference prices and quick quotes."
  }
];

export default categories.map((category) => ({
  ...category,
  count: gear.filter((item) => item.category === category.key).length
}));
