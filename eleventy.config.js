// AceBase rebuilt on the lookbook frame.
// Framework: Eleventy (https://github.com/11ty/buildawesome), installed as the
// backwards-compatible @11ty/eleventy package.

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/assets");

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
