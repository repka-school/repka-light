import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { parse as parseYaml } from "yaml";
import { homesteadBudget } from "./scripts/homestead-budget.ts";
import { writeRoutePages } from "./scripts/route-pages.mjs";
import { levelStart } from "./src/store/xp.ts";

const GTM_URL = "https://www.googletagmanager.com/gtm.js?id=GTM-PGV3K8LL";
const CF_URL = "https://static.cloudflareinsights.com/beacon.min.js";
const CF_TOKEN = "d29c42e7f1ff408d90a2294f73db3bd1";

// Visitor analytics, added to the page only in the build that is published
// (the deploy workflow sets ANALYTICS=1), so local runs are not counted.
function analytics(): Plugin {
  return {
    name: "analytics",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "script", attrs: { async: true, src: GTM_URL }, injectTo: "head" },
      {
        tag: "script",
        children:
          "window.dataLayer = window.dataLayer || [];\n" +
          "function gtag(){dataLayer.push(arguments);}\n" +
          "gtag('js', new Date());",
        injectTo: "head",
      },
      {
        tag: "script",
        attrs: {
          type: "module",
          src: CF_URL,
          "data-cf-beacon": JSON.stringify({ token: CF_TOKEN }),
        },
        injectTo: "body",
      },
    ],
  };
}

// The libraries bundled into the page drop their licence comments when
// minified, so the build lists each one with its licence text instead.
function thirdPartyNotices(): Plugin {
  return {
    name: "third-party-notices",
    apply: "build",
    generateBundle(_options, bundle) {
      const roots = new Set<string>();
      for (const file of Object.values(bundle)) {
        if (file.type !== "chunk") continue;
        for (const id of file.moduleIds) {
          const match = /^(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)/.exec(id.replace(/^\0/, ""));
          if (match) roots.add(match[1]);
        }
      }
      // Tailwind's base styles land in the CSS, which has no module ids to follow.
      roots.add(path.resolve("node_modules/tailwindcss"));
      const notices = [...roots]
        .map((root) => {
          const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
          const licenseFile = fs.readdirSync(root).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
          const author = typeof pkg.author === "string" ? pkg.author : pkg.author?.name;
          const fallback = [`License: ${pkg.license ?? "unknown"}`, author && `Copyright (c) ${author}`, pkg.homepage ?? pkg.repository?.url ?? pkg.repository].filter(Boolean).join("\n");
          const text = licenseFile ? fs.readFileSync(path.join(root, licenseFile), "utf8").trim() : fallback;
          return { name: `${pkg.name}@${pkg.version}`, license: pkg.license, text };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      const body = notices.map((n) => `${n.name} (${n.license})\n\n${n.text}`).join("\n\n" + "-".repeat(72) + "\n\n");
      this.emitFile({
        type: "asset",
        fileName: "third-party-licenses.txt",
        source: `This site bundles the following open-source packages.\n\n${"-".repeat(72)}\n\n${body}\n`,
      });
    },
  };
}

// A YAML file imported by the site is read as data: the homestead's design
// (src/homestead/homestead.yaml) is one. The unit tests read it the same way.
// The browser tests' own code is not built here, so it cannot import a module
// that reads one.
function yamlData(): Plugin {
  return {
    name: "yaml-data",
    transform: (code, id) => (id.endsWith(".yaml") ? { code: `export default ${JSON.stringify(parseYaml(code))};`, map: null } : null),
  };
}

// Routes are plain paths, so the build has to know the path the site is
// served from: BASE_PATH, "/" when unset. The content build reads it too.
const base = `/${(process.env.BASE_PATH ?? "").replace(/^\/+|\/+$/g, "")}/`.replace("//", "/");

// The address the site is published at, when the build is told its host
// (SITE_ORIGIN, as the deploy workflow does). A local build has none.
const site = process.env.SITE_ORIGIN ? new URL(base, process.env.SITE_ORIGIN).href : undefined;

// GitHub Pages has no rewrite rules: an address it has no file for gets
// 404.html, with the status 404. Every address the site has gets a copy of
// the page under its own name, so it opens with the status 200, and a copy
// in 404.html shows the site's own «not found» screen for the rest. Each
// copy has its own title and description; with the site's address the build
// also writes the sitemap (scripts/route-pages.mjs).
function routePages(leaderboard: boolean): Plugin {
  let outDir = "dist";
  return {
    name: "route-pages",
    apply: "build",
    configResolved: (config) => void (outDir = path.resolve(config.root, config.build.outDir)),
    closeBundle: () => void writeRoutePages(outDir, { site, leaderboard }),
  };
}

const withAnalytics = process.env.ANALYTICS === "1";

export default defineConfig(({ command, mode }) => {
  const demo = command === "serve" && mode === "leaderboard-local";
  const requested = command === "serve" && (mode === "development" || demo) ? process.env.REPKA_PREVIEW_LEVEL : undefined;
  const previewLevel = requested ? Number(requested) : 0;
  if (requested && (!/^\d+$/.test(requested) || previewLevel < 1 || !Number.isSafeInteger(levelStart(previewLevel + 1)))) {
    throw new Error("LEVEL must be a positive whole number within the XP range.");
  }
  const api = demo ? "http://127.0.0.1:8787" : command === "build" && site ? process.env.LEADERBOARD_API_URL : undefined;
  const origin = demo ? "http://127.0.0.1:5175" : site && new URL(site).origin;
  return {
    base,
    // The footer names the analytics services only in a build that loads them.
    define: {
      __ANALYTICS__: JSON.stringify(withAnalytics), __PROGRESS_URL__: JSON.stringify(""),
      __PREVIEW_LEVEL__: JSON.stringify(previewLevel),
      __LEADERBOARD_API__: JSON.stringify(api || ""), __LEADERBOARD_ORIGIN__: JSON.stringify(origin || ""),
    },
    plugins: [react(), tailwindcss(), yamlData(), routePages(!!api), thirdPartyNotices(), homesteadBudget(), ...(withAnalytics ? [analytics()] : [])],
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
    build: { outDir: "dist", emptyOutDir: true },
    // The browser tests build a site and write their traces under .e2e/; a dev server running beside them does not reload for those.
    server: { watch: { ignored: ["**/.e2e/**"] } },
    // The CI runner has two cores and runs the test files side by side: the property and
    // content tests that take a second or two here pass 5 s there. The limit only catches a hang.
    test: { environment: "node", include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"], testTimeout: 30_000 },
  };
});
