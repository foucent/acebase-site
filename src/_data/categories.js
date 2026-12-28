import gear from "./gear.js";

const categories = [
  {
    slug: "store",
    key: "digital",
    label: "Store",
    description: "Browse all AceBase products with direct USDT (TRC20) checkout."
  }
];

export default categories.map((category) => ({
  ...category,
  count: gear.filter((item) => item.category === category.key).length
}));
