import gear from "./gear.js";

export default gear.filter(
  (item) => item.category === "digital" && item.id !== "pubg-mobile"
);
