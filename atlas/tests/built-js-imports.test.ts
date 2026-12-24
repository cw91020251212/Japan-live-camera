import { describe, expect, it } from "vitest";
import { localJsModuleSpecifiers } from "../scripts/local-js-module-specifiers";

describe("built JavaScript module references", () => {
  it("finds local static, re-export and literal dynamic chunks only", () => {
    const source = [
      `import "./static.js";`,
      `export { value } from "../shared/re-export.js";`,
      `void import("./interactive.js");`,
      `void import("/Japan-live-camera/atlas/assets/root.mjs?build=1");`,
      `void import("maplibre-gl");`,
      `void import("https://cdn.example.test/vendor.js");`,
      `void import(chunkPath);`,
    ].join("\n");

    expect(localJsModuleSpecifiers(source)).toEqual([
      "./static.js",
      "../shared/re-export.js",
      "./interactive.js",
      "/Japan-live-camera/atlas/assets/root.mjs?build=1",
    ]);
  });
});
