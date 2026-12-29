import gear from "./gear.js";

const categories = [
  {
    slug: "services",
    key: "digital",
    label: "Services",
    description: "Browse all AceBase products with direct USDT (TRC20) checkout."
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
