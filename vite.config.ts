import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";
import solid from "vite-plugin-solid";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * The Solid plugin picks server output from the transform's `ssr` flag,
 * which `vp pack` never sets. This copy always compiles for the server.
 */
function solidServer() {
  return solid({ ssr: true }).map((plugin) =>
    plugin && typeof plugin.transform === "function"
      ? {
          ...plugin,
          transform(this: unknown, code: string, id: string, options?: object) {
            return (plugin.transform as Function).call(this, code, id, { ...options, ssr: true });
          },
        }
      : plugin,
  );
}

const pack = {
  entry: ["src/index.ts"],
  format: ["esm"],
  deps: { neverBundle: ["solid-js", "@solidjs/web"] },
} as const;

/**
 * `vp pack` builds the publishable copy, ESM compiled by Solid's own
 * compiler: `dist/index.js` for the browser (with declarations) and
 * `dist/server.js` for SSR. The exports point every bundler at compiled
 * output first, so a tool that pre-bundles dependencies (Vite's optimizer,
 * vite-plus, Bun) never has to compile the TSX source itself.
 */
export default defineConfig({
  plugins: solid(),
  // release-please writes CHANGELOG.md in its own layout; leave it alone.
  fmt: { ignorePatterns: ["CHANGELOG.md"] },
  pack: [
    { ...pack, dts: true, platform: "browser", plugins: solid() },
    {
      ...pack,
      entry: { server: "src/index.ts" },
      dts: false,
      platform: "node",
      outExtensions: () => ({ js: ".js" }),
      plugins: solidServer(),
    },
  ],
  test: {
    /*
     * Vitest resolves packages the way a server would, and Solid's server
     * build is deliberately inert: effects never run and stores refuse
     * writes. The drawer tests opt into jsdom per file and need the client
     * build a browser gets, so it is named outright.
     */
    alias: [
      { find: /^solid-js$/, replacement: here("./node_modules/solid-js/dist/dev.js") },
      { find: /^@solidjs\/web$/, replacement: here("./node_modules/@solidjs/web/dist/dev.js") },
    ],
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
