// AceBase rebuilt on the lookbook frame.
// Framework: Eleventy (https://github.com/11ty/buildawesome), installed as the
// backwards-compatible @11ty/eleventy package.

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");

  eleventyConfig.addFilter("amazonSearchUrl", (item) => {
    const raw = ((item && item.name) || (item && item.search) || "") +
      " " + (Array.isArray(item && item.tags) ? item.tags.join(" ") : "");
    const seen = {};
    const words = [];
    String(raw)
      .replace(/[—–|/()~]+/g, " ")
      .split(/\s+/)
      .forEach((word) => {
        const clean = word.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
        if (!clean) return;
        const key = clean.toLowerCase();
        if (seen[key]) return;
        seen[key] = true;
        words.push(clean);
      });
    return "https://www.amazon.com/s?k=" + encodeURIComponent(words.join(" "));
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      data: "_data",
    },
    templateFormats: ["njk", "md", "html"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}
