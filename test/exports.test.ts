import { describe, expect, it } from "vite-plus/test";
import pkg from "../package.json";

/*
 * Tools that pre-bundle dependencies (Vite's optimizer, vite-plus, Bun) compile
 * what the exports hand them with esbuild-style JSX, which is React's. So every
 * condition set a bundler uses must land on compiled output, never on the TSX
 * source, even when the Solid plugin adds the `solid` condition.
 */
/** Node's resolution: the first key in the export's own order that is a condition in use. */
function resolve(conditions: string[]): string {
  const active = new Set([...conditions, "default"]);
  for (const [key, target] of Object.entries(pkg.exports["."] as Record<string, string>)) {
    if (key !== "types" && active.has(key)) return target;
  }
  throw new Error(`no export for ${conditions.join(", ")}`);
}

describe("package exports", () => {
  it("hands a browser bundle the compiled DOM build", () => {
    expect(resolve(["solid", "browser", "import", "module", "development"])).toBe(
      "./dist/index.js",
    );
  });

  it("hands SSR and Node the compiled server build", () => {
    expect(resolve(["solid", "node", "import", "module", "development"])).toBe("./dist/server.js");
    expect(resolve(["node", "import"])).toBe("./dist/server.js");
  });

  it("never resolves to source", () => {
    for (const conditions of [["solid"], ["solid", "import"], ["bun", "solid"], []]) {
      expect(resolve(conditions)).toMatch(/^\.\/dist\//);
    }
  });
});
