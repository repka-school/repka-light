import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build, preview } from "vite";
import { buildLocalContent } from "./build-content.mjs";

const host = "127.0.0.1";
const port = 4174;
const authority = `${host}:${port}`;
const origin = `http://${authority}`;
const maxBytes = 5 * 1024 * 1024;
const usage = "Usage: npm run local -- <course-path> <progress-file>";

function readProgress(file) {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat) return { data: null, etag: '"missing"' };
  if (!stat.isFile() || stat.size > maxBytes) throw new Error("Expected a progress backup file up to 5 MiB");
  const data = fs.readFileSync(file);
  return { data, etag: `"${createHash("sha256").update(data).digest("hex")}"` };
}

function writeProgress(file, data) {
  const directory = path.dirname(file);
  fs.mkdirSync(directory, { recursive: true });
  const temp = fs.mkdtempSync(path.join(directory, ".repka-progress-"));
  try {
    const staged = path.join(temp, "progress.json");
    fs.writeFileSync(staged, data, { mode: 0o600 });
    fs.renameSync(staged, file);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function progressEndpoint(url, file) {
  return {
    name: "repka-local-progress",
    configurePreviewServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (request.url !== url) return next();
        response.setHeader("Cache-Control", "no-store");
        const reply = (status) => response.writeHead(status).end();
        if (request.headers.host !== authority || (request.headers.origin && request.headers.origin !== origin)) return reply(403);
        try {
          if (request.method === "GET") {
            const { data, etag } = readProgress(file);
            return response.writeHead(data ? 200 : 204, { etag, "Content-Type": "application/json" }).end(data);
          }
          if (request.method !== "PUT") return reply(405);
          if (request.headers.origin !== origin) return reply(403);
          if (request.headers["content-type"] !== "application/json") return reply(415);
          if (!request.headers["if-match"]) return reply(428);
          const chunks = [];
          let bytes = 0;
          for await (const chunk of request.iterator({ destroyOnReturn: false })) {
            bytes += chunk.length;
            if (bytes > maxBytes) {
              request.resume();
              return reply(413);
            }
            chunks.push(chunk);
          }
          const data = Buffer.concat(chunks);
          try {
            if (JSON.parse(data)?.format !== "repka-light-backup") return reply(400);
          } catch {
            return reply(400);
          }
          // Read, compare and replace without yielding to another request.
          if (request.headers["if-match"] !== readProgress(file).etag) return reply(412);
          writeProgress(file, data);
          return reply(204);
        } catch (error) {
          console.error(`Progress file ${file}: ${error.message}`);
          return reply(500);
        }
      });
    },
  };
}

async function launch(course, progress) {
  const coursePath = path.resolve(course);
  const progressPath = path.resolve(progress);
  const file = fs.existsSync(progressPath) ? fs.realpathSync(progressPath) : progressPath;
  readProgress(file);
  const project = path.resolve(import.meta.dirname, "..");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "repka-light-"));
  process.on("exit", () => fs.rmSync(temp, { recursive: true, force: true }));
  const publicDir = path.join(temp, "public");
  const outDir = path.join(temp, "site");
  const stockPublic = path.join(project, "public");
  fs.cpSync(stockPublic, publicDir, { recursive: true, filter: (entry) => entry !== path.join(stockPublic, "content") });
  const index = buildLocalContent(coursePath, path.join(publicDir, "content"));
  const url = `/__repka-progress/${randomUUID()}`;

  process.chdir(project);
  delete process.env.ANALYTICS;
  await build({ root: project, base: "/", publicDir, define: { __PROGRESS_URL__: JSON.stringify(url) }, build: { outDir, emptyOutDir: true }, logLevel: "warn" });
  const start = index.courses.length === 1 ? `/course/${index.courses[0].slug}` : "/courses";
  const server = await preview({
    configFile: false,
    root: project,
    build: { outDir },
    plugins: [progressEndpoint(url, file)],
    preview: { host, port, strictPort: true, cors: false, open: start },
  });
  // Vite handles SIGTERM itself. Close on Ctrl+C so the temporary build is also removed.
  process.once("SIGINT", () => void server.close().then(() => process.exit()));
  console.log(`Repka: ${origin}${start}\nProgress: ${file}`);
}

const args = process.argv.slice(2);
if (args.length === 1 && ["--help", "-h"].includes(args[0])) {
  console.log(usage);
} else if (args.length !== 2 || args.some((arg) => !arg.trim())) {
  console.error(usage);
  process.exitCode = 1;
} else {
  try {
    await launch(...args);
  } catch (error) {
    console.error(`Repka: ${error.message}`);
    process.exitCode = 1;
  }
}
