// Items whose copy is too long for a card get a detail page of their own.
import gear from "./gear.js";

export default gear.filter((item) => item.paragraphs && item.paragraphs.length);
