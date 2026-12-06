import { boardWindow, dateKey } from "./period.mjs";
import { avatarIds, frameIds } from "../src/ui/pictures/set.ts";
import limits from "./limits.json" with { type: "json" };

const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
const gardens = ["Клевер", "Укроп", "Базилик", "Росток", "Щавель", "Тимьян"];
function nickname(id) {
  if (id < 0) return ["Ромашка", "Мята", "Лаванда"][-id - 1];
  return gardens[(id - 1) % gardens.length] + " №" + id;
}
async function hash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": env.SITE_ORIGIN, "Vary": "Origin" };
    const empty = (status) => new Response(null, { status, headers });
    if (!env.SITE_ORIGIN || (origin && origin !== env.SITE_ORIGIN)) return empty(403);
    if (env.LOCAL_DEMO === "1" && request.method === "GET") {
      if (["/", "/repka-light", "/repka-light/"].includes(url.pathname)) {
        return Response.redirect(env.SITE_ORIGIN + "/leaderboard", 302);
      }
      if (url.pathname === "/favicon.ico") return empty(204);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "600" } });
    }
    const now = new Date();
    const day = dateKey(now);
    const route = request.method + " " + url.pathname;
    const period = url.searchParams.get("period");
    const view = url.searchParams.get("view") ?? "current";
    const previous = view === "previous";
    const ranked = route === "GET /board" || route === "GET /standing";
    if (ranked && (!["day", "week", "month"].includes(period) || (view !== "current" && !previous))) return empty(400);
    const window = ranked && boardWindow(period, now, previous);
    if (route === "GET /board") {
      const cache = env.LOCAL_DEMO === "1" ? null : caches.default;
      const key = new Request(url.origin + "/board/" + period + "/" + view + "/" + window.start + "/" + window.day);
      const hit = await cache?.match(key);
      if (hit) return hit;
      const { results } = await env.DB.prepare(
        `WITH totals AS (
           SELECT learner, SUM(xp) AS score FROM daily WHERE day BETWEEN ? AND ? GROUP BY learner
         ), ranked AS (
           SELECT *, RANK() OVER (ORDER BY score DESC) AS place,
                     ROW_NUMBER() OVER (ORDER BY score DESC, learner ASC) AS position FROM totals
         )
         SELECT learner, score, place, avatar, frame FROM ranked JOIN learners ON learners.id = ranked.learner
         WHERE position <= 20 OR (? = 1 AND place = 1)
         ORDER BY score DESC, learner ASC`
      ).bind(window.start, window.day, Number(previous)).all();
      const entries = results.map(({ learner, score, place, avatar, frame }) => ({ nickname: nickname(learner), xp: score, place, avatar, frame }));
      const response = Response.json({ ...window, entries }, { headers: {
        ...headers, "Cache-Control": cache ? "public, max-age=60" : "no-store",
      } });
      if (cache) ctx.waitUntil(cache.put(key, response.clone()));
      return response;
    }
    if (!["POST /join", "POST /award", "POST /picture", "POST /leave", "GET /standing"].includes(route)) return empty(404);
    if (origin !== env.SITE_ORIGIN) return empty(403);
    if (route === "POST /join") {
      const { success } = await env.WRITES.limit({ key: "join:" + request.headers.get("CF-Connecting-IP") });
      if (!success) return empty(429);
      const token = crypto.randomUUID();
      const learner = await env.DB.prepare("INSERT INTO learners(token_hash) VALUES (?) RETURNING id").bind(await hash(token)).first();
      return Response.json({ nickname: nickname(learner.id), token }, { status: 201, headers });
    }
    const authorization = request.headers.get("Authorization") ?? "";
    const token = authorization.slice(7);
    if (!authorization.startsWith("Bearer ") || !uuid.test(token)) return empty(401);
    const tokenHash = await hash(token);
    const { success } = await env.WRITES.limit({ key: "member:" + tokenHash });
    if (!success) return empty(429);
    const learner = await env.DB.prepare("SELECT id FROM learners WHERE token_hash = ?").bind(tokenHash).first();
    if (!learner) return empty(401);
    if (route === "GET /standing") {
      // The caller's own row, for a learner the top of the board does not reach.
      const own = await env.DB.prepare(
        `WITH totals AS (
           SELECT learner, SUM(xp) AS score FROM daily WHERE day BETWEEN ? AND ? GROUP BY learner
         )
         SELECT score AS xp, (SELECT COUNT(*) + 1 FROM totals WHERE score > own.score) AS place
         FROM totals AS own WHERE learner = ?`
      ).bind(window.start, window.day, learner.id).first();
      return Response.json(own ?? { xp: 0, place: null }, { headers });
    }
    if (route === "POST /picture") {
      const picture = await request.json().catch(() => null);
      if (!picture || (picture.avatar !== null && typeof picture.avatar !== "string") || typeof picture.frame !== "string" ||
          !Number.isSafeInteger(picture.version) || picture.version < 1) return empty(400);
      // 409: the site knows a picture or a card that this Worker's build does not yet.
      if ((picture.avatar !== null && !avatarIds.includes(picture.avatar)) || !frameIds.includes(picture.frame)) return empty(409);
      await env.DB.prepare("UPDATE learners SET avatar = ?, frame = ?, picture_version = ? WHERE id = ? AND picture_version < ?")
        .bind(picture.avatar, picture.frame, picture.version, learner.id, picture.version).run();
      return empty(204);
    }
    if (route === "POST /leave") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM daily WHERE learner = ?").bind(learner.id),
        env.DB.prepare("DELETE FROM awards WHERE learner = ?").bind(learner.id),
        env.DB.prepare("DELETE FROM learners WHERE id = ?").bind(learner.id),
      ]);
      return empty(204);
    }
    const award = await request.json().catch(() => null);
    if (!award || typeof award.event !== "string" || !uuid.test(award.event) || typeof award.card !== "string" ||
        !Number.isInteger(award.xp) || award.xp <= 0) return empty(400);
    const drill = Object.hasOwn(limits.drills, award.card);
    if (!drill && !Object.hasOwn(limits.tasks, award.card)) return empty(409);
    const most = drill ? limits.drills[award.card] : limits.tasks[award.card];
    if (award.xp > most) return empty(400);
    // A task pays its XP once. A timed game pays its rounds once in each of the
    // learner's calendar days, and two of those can overlap one UTC day. An
    // award is cut to what is left of that, and one that would add nothing is not kept.
    const cap = drill ? 2 * most : most;
    await env.DB.prepare(
      `INSERT INTO awards (learner, event, card, day, xp)
       SELECT ?1, ?2, ?3, ?4, MIN(?5, ?6 - paid) FROM (
         SELECT COALESCE(SUM(xp), 0) AS paid FROM awards WHERE learner = ?1 AND card = ?3 AND day >= ?7
       ) WHERE paid < ?6
       ON CONFLICT (learner, event) DO NOTHING`
    ).bind(learner.id, award.event, award.card, day, award.xp, cap, drill ? day : "").run();
    return empty(204);
  },
};
