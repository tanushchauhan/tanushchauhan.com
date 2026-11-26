import { Hono } from "hono";
import type { Context } from "hono";
import { streamSSE } from "hono/streaming";
import { eq, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { db } from "../db/index.ts";
import { visitEvents, visitSessions, visitors } from "../db/schema.ts";
import { isMyBrowser, readSession, requireAuth } from "../auth/session.ts";
import { clientIp, hashIp, rateLimit } from "../lib/ratelimit.ts";
import { onlyMine, visitorFor } from "../lib/visitors.ts";
import { isBotAgent, lookupOrg, parseAgent } from "../lib/telemetry.ts";
import { onVisitChange, visitChanged } from "../lib/changes.ts";

/**
 * Event ingest. The browser batches and sends with sendBeacon, so a request
 * here has no response worth reading and must never be slow: the reverse DNS
 * lookup runs after the reply has gone out.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BATCH_MAX = 60;
const SESSION_EVENT_MAX = 2000;
const PROP_KEYS_MAX = 12;
const LABEL_MAX = 60;
// under the idle limits of Cloudflare and the proxy in front of the app
const STREAM_PING_MS = 25_000;
const STREAM_BATCH_MS = 250;

// a busy visitor sends a batch every 2 seconds, and a campus network shares one budget
const limiter = rateLimit({ limit: 600, windowMs: 10 * 60 * 1000 });
// an open tab checks in twice a minute, so sixty of them can share an address
const beats = rateLimit({ limit: 1200, windowMs: 10 * 60 * 1000 });

const str = (value: unknown, max: number) => {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim().slice(0, max);
  return trimmed || null;
};

const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

const int = (value: unknown) => {
  const n = num(value);
  return n === null ? null : Math.trunc(n);
};

const frac = (value: unknown) => {
  const n = num(value);
  return n === null ? null : Math.min(1, Math.max(0, n));
};

const bool = (value: unknown) => (typeof value === "boolean" ? value : null);

const props = (value: unknown) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value).slice(0, PROP_KEYS_MAX)) {
    if (typeof raw === "string") out[key.slice(0, 40)] = raw.slice(0, 200);
    else if (typeof raw === "number" || typeof raw === "boolean") out[key.slice(0, 40)] = raw;
  }
  return Object.keys(out).length ? out : null;
};

/** The half of a visit's context that the browser cannot know about itself. */
const contextFrom = (ctx: Record<string, unknown>, c: Context) => {
  const ua = c.req.header("user-agent") ?? "";
  return {
    referrerHost: str(ctx.rh, 120),
    referrerPath: str(ctx.rp, 200),
    utmSource: str(ctx.us, 80),
    utmMedium: str(ctx.um, 80),
    utmCampaign: str(ctx.uc, 80),
    utmTerm: str(ctx.ut, 80),
    utmContent: str(ctx.uo, 80),
    ref: str(ctx.ref, 60),
    clickId: str(ctx.cid, 120),
    landingPath: str(ctx.path, 200),

    country: str(c.req.header("cf-ipcountry"), 4),
    ua: ua.slice(0, 300) || null,
    ...parseAgent(ua),
    surface: ctx.sf === "phone" ? "phone" : "desktop",

    viewportW: int(ctx.vw),
    viewportH: int(ctx.vh),
    screenW: int(ctx.sw),
    screenH: int(ctx.sh),
    dpr: num(ctx.dpr),
    timezone: str(ctx.tz, 60),
    language: str(ctx.lang, 20),
    prefersDark: bool(ctx.dark),
    reducedMotion: bool(ctx.rm),
  };
};

export const telRoutes = new Hono();

telRoutes.post("/", async (c) => {
  const ip = clientIp(c);
  const ipHash = hashIp(ip);

  const body = await c.req.json().catch(() => null);
  const id = typeof body?.sid === "string" && UUID.test(body.sid) ? body.sid : null;
  if (!id) return c.body(null, 400);

  const incoming = Array.isArray(body.events) ? body.events.slice(0, BATCH_MAX) : [];
  const opening = body.ctx && typeof body.ctx === "object";

  // a tab that is open and quiet: it stays in "here now" and nothing is recorded
  if (!incoming.length && !opening) {
    if (!beats(ipHash).ok) return c.body(null, 429);
    await db.update(visitSessions).set({ lastSeenAt: new Date() }).where(eq(visitSessions.id, id));
    return c.body(null, 204);
  }

  if (!limiter(ipHash).ok) return c.body(null, 429);

  const bot = isBotAgent(c.req.header("user-agent") ?? "");
  const visitor = bot ? null : await visitorFor(ipHash);
  const context = opening ? contextFrom(body.ctx, c) : null;
  const authed = opening ? Boolean(await readSession(c)) : false;
  const lastMs = incoming.reduce((max: number, e: { ms?: unknown }) => {
    const ms = int(e?.ms) ?? 0;
    return ms > max ? ms : max;
  }, 0);
  // a visit that signs in mid-session should still read as signed in
  const signedIn = authed || incoming.some((e: { n?: unknown }) => e?.n === "login");
  const mine = signedIn || (await isMyBrowser(c));

  const [session] = await db
    .insert(visitSessions)
    .values({
      id,
      visitorId: visitor?.id ?? null,
      durationMs: lastMs,
      authed: signedIn,
      mine,
      ...(context ?? {}),
    })
    .onConflictDoUpdate({
      target: visitSessions.id,
      set: {
        lastSeenAt: new Date(),
        durationMs: sql`greatest(coalesce(${visitSessions.durationMs}, 0), ${lastMs})`,
        ...(signedIn ? { authed: true } : {}),
        ...(mine ? { mine: true } : {}),
      },
    })
    .returning();

  // a crawler's row is kept so its traffic can be seen, but its clicks are noise
  if (!session || session.isBot || session.events >= SESSION_EVENT_MAX) return c.body(null, 204);

  const start = session.startedAt.getTime();
  const now = Date.now();
  const rows = incoming
    .filter((e: { n?: unknown }) => typeof e?.n === "string")
    .map((e: Record<string, unknown>, i: number) => ({
      sessionId: id,
      visitorId: visitor?.id ?? null,
      at: new Date(Math.min(Math.max(start + (int(e.ms) ?? 0), start), now)),
      seq: int(e.s) ?? session.events + i,
      name: str(e.n, 60) ?? "event",
      target: str(e.t, 120),
      props: props(e.p),
      x: frac(e.x),
      y: frac(e.y),
    }));

  if (rows.length) {
    await db.insert(visitEvents).values(rows);
    await db
      .update(visitSessions)
      .set({ events: sql`${visitSessions.events} + ${rows.length}` })
      .where(eq(visitSessions.id, id));
  }

  if (opening && !session.isBot) {
    // after the reply: a PTR lookup can take a second and nothing is waiting on it
    lookupOrg(ip, ipHash)
      .then(({ rdns, org }) =>
        rdns || org
          ? db.update(visitSessions).set({ rdns, org }).where(eq(visitSessions.id, id))
          : null
      )
      .catch(() => null);
  }

  visitChanged(session.mine);
  return c.body(null, 204);
});

/**
 * Tells an open Analytics window that something was recorded, at most four
 * times a second, and whether all of it came from my own browsers.
 */
telRoutes.get("/stream", requireAuth, (c) => {
  // Bun closes a connection after 10 idle seconds, and this one mostly waits
  (c.env as { timeout?: (req: Request, seconds: number) => void } | undefined)?.timeout?.(
    c.req.raw,
    0
  );

  const res = streamSSE(c, async (stream) => {
    let pending: boolean | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      timer = null;
      const mine = pending;
      pending = null;
      stream.writeSSE({ event: "change", data: JSON.stringify({ mine }) }).catch(() => null);
    };

    const off = onVisitChange((mine) => {
      pending = pending === null ? mine : pending && mine;
      timer ??= setTimeout(flush, STREAM_BATCH_MS);
    });
    const ping = setInterval(
      () => stream.writeSSE({ event: "ping", data: "" }).catch(() => null),
      STREAM_PING_MS
    );

    await stream.writeSSE({ event: "ready", data: "" });
    await new Promise<void>((resolve) => stream.onAbort(resolve));

    off();
    clearInterval(ping);
    if (timer) clearTimeout(timer);
  });

  /* The proxy in front of the app compresses anything without an encoding, and
     a compressor holds a message this small until more arrive. Cloudflare
     leaves a no-transform response as it is. */
  res.headers.set("content-encoding", "identity");
  res.headers.set("cache-control", "no-cache, no-transform");
  return res;
});

/* ---------- reports ---------- */

/** Days are interpolated into intervals, so they are clamped to an integer first. */
const daysFrom = (c: Context) => {
  const days = Math.trunc(Number(c.req.query("days")));
  return Number.isFinite(days) ? Math.min(400, Math.max(1, days)) : 30;
};

const since = (days: number) => sql.raw(`interval '${days} days'`);

const rows = async <T>(query: ReturnType<typeof sql>) =>
  (await db.execute(query)) as unknown as T[];

/* The spelling postgres hands back is not one every browser will parse. The
   column is always written here, never taken from a request. */
const utc = (column: string) =>
  sql.raw(`to_char(${column} at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`);

// days on the chart are Austin's, like the clock on the desktop
const ZONE = "America/Chicago";

/** Visits from my own browsers are left out unless a report is asked for them with ?me=1. */
const withMine = (c: Context) => c.req.query("me") === "1";
const others = (c: Context) => (withMine(c) ? sql`` : sql`and not s.mine`);

/** A column as the reports group it, so a row's key can be matched again later. */
const known = (column: string) => sql.raw(`coalesce(nullif(s."${column}", ''), 'unknown')`);
const source = sql`coalesce(s.utm_source, s.referrer_host, 'direct')`;

/**
 * Live sessions only: every report hides crawlers. `named` drops the rows with
 * nothing to show, which is most of them for a campaign tag nobody used.
 */
const topOf = (
  column: string,
  days: number,
  filter: ReturnType<typeof sql>,
  { limit = 8, named = false }: { limit?: number; named?: boolean } = {}
) =>
  rows<{ key: string; count: number }>(sql`
    select ${known(column)} as key, count(*)::int as count
    from visit_sessions s
    where s.is_bot = false and s.started_at >= now() - ${since(days)} ${filter}
      ${named ? sql`and nullif(${sql.raw(`s."${column}"`)}, '') is not null` : sql``}
    group by 1 order by 2 desc, 1 limit ${limit}
  `);

/** The headline figures for the `days` that ended `ago` days back. */
const totalsOf = async (days: number, ago: number, filter: SQL) => {
  const [totals] = await rows<Record<string, number>>(sql`
    select
      count(*)::int as sessions,
      count(distinct s.visitor_id)::int as visitors,
      coalesce(sum(s.events), 0)::int as events,
      coalesce(round(avg(nullif(s.duration_ms, 0)))::int, 0) as avg_duration_ms,
      count(*) filter (where s.events <= 1)::int as bounced,
      count(*) filter (where s.authed)::int as signed_in,
      count(*) filter (where s.surface = 'phone')::int as on_phone
    from visit_sessions s
    where s.is_bot = false ${filter}
      and s.started_at >= now() - ${since(days + ago)} and s.started_at < now() - ${since(ago)}
  `);
  return totals;
};

telRoutes.get("/overview", requireAuth, async (c) => {
  const days = daysFrom(c);
  const filter = others(c);

  // the same stretch just before, so each figure can say which way it went
  const [totals, previous] = await Promise.all([
    totalsOf(days, 0, filter),
    totalsOf(days, days, filter),
  ]);

  // counted either way, so the window can say how many were left out
  const [{ mine }] = await rows<{ mine: number }>(sql`
    select count(*)::int as mine from visit_sessions s
    where s.is_bot = false and s.started_at >= now() - ${since(days)} and s.mine
  `);

  const [{ bots }] = await rows<{ bots: number }>(sql`
    select count(*)::int as bots from visit_sessions
    where is_bot = true and started_at >= now() - ${since(days)}
  `);

  // every day in the range, the empty ones too, so the bars keep time
  const daily = await rows<{ day: string; sessions: number; visitors: number }>(sql`
    select d.day::date as day, count(s.id)::int as sessions,
           count(distinct s.visitor_id)::int as visitors
    from generate_series(
           ((now() - ${since(days)}) at time zone ${ZONE})::date::timestamp,
           (now() at time zone ${ZONE})::date::timestamp,
           interval '1 day'
         ) as d(day)
    left join visit_sessions s
      on (s.started_at at time zone ${ZONE})::date = d.day::date
     and s.is_bot = false and s.started_at >= now() - ${since(days)} ${filter}
    group by 1 order by 1
  `);

  return c.json({ days, ...totals, previous, mine, bots, daily });
});

telRoutes.get("/traffic", requireAuth, async (c) => {
  const days = daysFrom(c);
  const filter = others(c);
  const [referrers, campaigns, refs, countries, orgs, browsers, systems, devices] =
    await Promise.all([
      topOf("referrer_host", days, filter, { named: true }),
      topOf("utm_campaign", days, filter, { named: true }),
      topOf("ref", days, filter, { named: true }),
      topOf("country", days, filter),
      topOf("org", days, filter, { limit: 12, named: true }),
      topOf("browser", days, filter),
      topOf("os", days, filter),
      topOf("device", days, filter),
    ]);

  const sources = await rows<{ key: string; count: number }>(sql`
    select ${source} as key, count(*)::int as count
    from visit_sessions s
    where s.is_bot = false and s.started_at >= now() - ${since(days)} ${filter}
    group by 1 order by 2 desc, 1 limit 10
  `);

  return c.json({
    days,
    sources,
    referrers,
    campaigns,
    refs,
    countries,
    orgs,
    browsers,
    systems,
    devices,
  });
});

const did = (name: string, target: string) => sql`exists (
  select 1 from visit_events e
  where e.session_id = s.id and e.name = ${name} and coalesce(e.target, '') = ${target}
)`;

/**
 * What a row in a report can narrow the visit list to. The SQL is all written
 * here: a request picks an entry and supplies only the value.
 */
const narrowers: Record<string, (value: string) => SQL> = {
  source: (value) => sql`${source} = ${value}`,
  campaign: (value) => sql`${known("utm_campaign")} = ${value}`,
  ref: (value) => sql`${known("ref")} = ${value}`,
  org: (value) => sql`${known("org")} = ${value}`,
  country: (value) => sql`${known("country")} = ${value}`,
  device: (value) => sql`${known("device")} = ${value}`,
  browser: (value) => sql`${known("browser")} = ${value}`,
  os: (value) => sql`${known("os")} = ${value}`,
  // compared as text, so a number too big for the column matches nothing
  visitor: (value) => sql`s.visitor_id::text = ${value}`,
  project: (value) => did("project_open", value),
  link: (value) => did("link_click", value),
  // "name:target", the way the events report lists them
  event: (value) => {
    const colon = value.indexOf(":");
    return colon < 0 ? did(value, "") : did(value.slice(0, colon), value.slice(colon + 1));
  },
  error: (value) => sql`exists (
    select 1 from visit_events e
    where e.session_id = s.id and e.name = 'js_error' and coalesce(e.props->>'message', '') = ${value}
  )`,
};

/** Recent visits, each with the trail of what they opened, in order. */
telRoutes.get("/sessions", requireAuth, async (c) => {
  const limit = Math.min(200, Math.max(1, Math.trunc(Number(c.req.query("limit"))) || 20));
  const by = c.req.query("by") ?? "";
  const value = c.req.query("value");
  const narrow =
    Object.hasOwn(narrowers, by) && value != null
      ? sql`and ${narrowers[by](value.slice(0, 200))}`
      : sql``;
  // a list opened from a report covers the days that report did
  const recent = c.req.query("days") ? sql`and s.started_at >= now() - ${since(daysFrom(c))}` : sql``;
  const where = sql`s.is_bot = false ${others(c)} ${narrow} ${recent}`;

  const [{ total }] = await rows<{ total: number }>(sql`
    select count(*)::int as total from visit_sessions s where ${where}
  `);

  const list = await rows<Record<string, unknown>>(sql`
    select s.id, s.visitor_id, s.duration_ms, s.events, s.country, s.org, s.rdns,
           s.browser, s.os, s.device, s.surface, s.referrer_host, s.utm_source, s.utm_campaign,
           s.ref, s.authed, s.mine, v.visits as visitor_visits, v.label,
           to_char(s.started_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as started_at,
           (select string_agg(t.label, ' > ' order by t.at, t.id)
              from (select coalesce(e.target, e.name) as label, e.at, e.id
                      from visit_events e
                     where e.session_id = s.id
                       and e.name in ('window_open', 'app_open', 'project_open',
                                      'terminal_command', 'link_click', 'guestbook_post')
                     order by e.at, e.id limit 10) t) as trail
    from visit_sessions s
    left join visitors v on v.id = s.visitor_id
    where ${where}
    order by s.started_at desc
    limit ${limit}
  `);

  return c.json({ sessions: list, total });
});

telRoutes.get("/funnel", requireAuth, async (c) => {
  const days = daysFrom(c);
  const [row] = await rows<Record<string, number>>(sql`
    with reached as (
      select s.id,
        exists(select 1 from visit_events e where e.session_id = s.id
                 and e.name in ('window_open', 'app_open')) as opened,
        exists(select 1 from visit_events e where e.session_id = s.id
                 and e.name = 'project_open') as project,
        exists(select 1 from visit_events e where e.session_id = s.id
                 and e.name = 'terminal_command') as terminal,
        exists(select 1 from visit_events e where e.session_id = s.id
                 and e.name = 'link_click') as clicked,
        exists(select 1 from visit_events e where e.session_id = s.id
                 and e.name = 'guestbook_post') as wrote
      from visit_sessions s
      where s.is_bot = false and s.started_at >= now() - ${since(days)} ${others(c)}
    )
    select count(*)::int as landed,
           count(*) filter (where opened)::int as opened,
           count(*) filter (where project)::int as project,
           count(*) filter (where terminal)::int as terminal,
           count(*) filter (where clicked)::int as clicked,
           count(*) filter (where wrote)::int as wrote
    from reached
  `);

  return c.json({ days, ...row });
});

telRoutes.get("/paths", requireAuth, async (c) => {
  const days = daysFrom(c);
  const filter = others(c);

  const first = await rows<{ key: string; count: number }>(sql`
    select coalesce(target, 'unknown') as key, count(*)::int as count
    from (select distinct on (e.session_id) e.session_id, e.target
            from visit_events e join visit_sessions s on s.id = e.session_id
           where s.is_bot = false and e.at >= now() - ${since(days)} ${filter}
             and e.name in ('window_open', 'app_open')
           order by e.session_id, e.at, e.id) opening
    group by 1 order by 2 desc, 1 limit 10
  `);

  const moves = await rows<{ key: string; count: number }>(sql`
    select step.from_target || ' > ' || step.to_target as key, count(*)::int as count
    from (select e.target as from_target,
                 lead(e.target) over (partition by e.session_id order by e.at, e.id) as to_target
            from visit_events e join visit_sessions s on s.id = e.session_id
           where s.is_bot = false and e.at >= now() - ${since(days)} ${filter}
             and e.name in ('window_open', 'app_open')) step
    where step.to_target is not null and step.from_target is not null
      and step.to_target <> step.from_target
    group by 1 order by 2 desc, 1 limit 10
  `);

  return c.json({ days, first, moves });
});

telRoutes.get("/events", requireAuth, async (c) => {
  const days = daysFrom(c);
  const name = c.req.query("name");
  const scope = sql`s.is_bot = false and e.at >= now() - ${since(days)} ${others(c)}`;

  const list = await rows<{ name: string; target: string; count: number; sessions: number }>(sql`
    select e.name, coalesce(e.target, '') as target, count(*)::int as count,
           count(distinct e.session_id)::int as sessions
    from visit_events e join visit_sessions s on s.id = e.session_id
    where ${scope} ${name ? sql`and e.name = ${name}` : sql``}
    group by 1, 2 order by 3 desc, 1 limit 30
  `);

  // every kind recorded in the range, to pick from
  const names = await rows<{ name: string; count: number }>(sql`
    select e.name, count(*)::int as count
    from visit_events e join visit_sessions s on s.id = e.session_id
    where ${scope}
    group by 1 order by 2 desc, 1
  `);

  return c.json({ days, events: list, names });
});

/** A number from an event's props, or null when the browser sent anything else. */
const reported = (key: string) =>
  sql.raw(`case when jsonb_typeof(e.props->'${key}') = 'number' then (e.props->>'${key}')::float end`);

/** Errors visitors ran into, and how quickly the page came up for them. */
telRoutes.get("/health", requireAuth, async (c) => {
  const days = daysFrom(c);
  const scope = sql`s.is_bot = false and e.at >= now() - ${since(days)} ${others(c)}`;

  const errors = await rows<Record<string, unknown>>(sql`
    select coalesce(e.props->>'message', '') as message, coalesce(e.target, '') as source,
           count(*)::int as count, count(distinct e.session_id)::int as sessions,
           ${utc("max(e.at)")} as last_at
    from visit_events e join visit_sessions s on s.id = e.session_id
    where ${scope} and e.name = 'js_error'
    group by 1, 2 order by 3 desc, 5 desc limit 20
  `);

  // web vitals are judged at the 75th percentile; a browser that cannot measure one sends 0
  const vitals = await rows<Record<string, unknown>>(sql`
    select s.surface, count(*)::int as samples,
      percentile_cont(0.75) within group (order by ${reported("lcp")})
        filter (where ${reported("lcp")} > 0) as lcp,
      percentile_cont(0.75) within group (order by ${reported("cls")}) as cls,
      percentile_cont(0.75) within group (order by ${reported("ttfb")})
        filter (where ${reported("ttfb")} > 0) as ttfb,
      percentile_cont(0.75) within group (order by ${reported("ready")})
        filter (where ${reported("ready")} > 0) as ready
    from visit_events e join visit_sessions s on s.id = e.session_id
    where ${scope} and e.name = 'web_vitals'
    group by 1 order by 1
  `);

  return c.json({ days, errors, vitals });
});

/** Click positions as fractions of the viewport, so an overlay reads at any size. */
telRoutes.get("/heatmap", requireAuth, async (c) => {
  const days = daysFrom(c);
  const surface = c.req.query("surface") === "phone" ? "phone" : "desktop";

  const points = await rows<{ x: number; y: number; target: string }>(sql`
    select e.x, e.y, coalesce(e.target, '') as target
    from visit_events e join visit_sessions s on s.id = e.session_id
    where s.is_bot = false and e.x is not null and e.y is not null
      and s.surface = ${surface} and e.at >= now() - ${since(days)} ${others(c)}
    order by e.at desc limit 3000
  `);

  return c.json({ days, surface, points });
});

/** Everyone who has been here, newest first, with the shape of their visits. */
telRoutes.get("/people", requireAuth, async (c) => {
  const limit = Math.min(200, Math.max(1, Math.trunc(Number(c.req.query("limit"))) || 40));

  const people = await rows<Record<string, unknown>>(sql`
    select v.id, v.visits, v.label, coalesce(bool_and(s.mine), false) as mine,
           ${utc("v.first_seen_at")} as first_seen,
           ${utc("v.last_seen_at")} as last_seen,
           count(s.id)::int as sessions,
           coalesce(sum(s.events), 0)::int as events,
           coalesce(sum(s.duration_ms), 0)::int as total_ms,
           (array_agg(s.country order by s.started_at desc) filter (where s.country is not null))[1] as country,
           (array_agg(s.org order by s.started_at desc) filter (where s.org is not null))[1] as org,
           (array_agg(s.browser order by s.started_at desc) filter (where s.browser is not null))[1] as browser,
           (array_agg(s.os order by s.started_at desc) filter (where s.os is not null))[1] as os,
           (array_agg(coalesce(s.utm_source, s.referrer_host) order by s.started_at)
              filter (where coalesce(s.utm_source, s.referrer_host) is not null))[1] as found_by
    from visitors v
    left join visit_sessions s on s.visitor_id = v.id and s.is_bot = false ${others(c)}
    ${withMine(c) ? sql`` : sql`where not ${onlyMine(sql`v.id`)}`}
    group by v.id
    order by v.last_seen_at desc
    limit ${limit}
  `);

  return c.json({ people });
});

/**
 * A name for a visitor. It belongs to the address, so on a shared network it
 * names everyone there. An empty name takes it away.
 */
telRoutes.patch("/people/:id", requireAuth, async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id) || id < 1) return c.json({ error: "not found" }, 404);

  const body = await c.req.json().catch(() => null);
  if (typeof body?.label !== "string" && body?.label !== null) {
    return c.json({ error: "label must be text or null" }, 400);
  }

  const [row] = await db
    .update(visitors)
    .set({ label: str(body.label, LABEL_MAX) })
    .where(eq(visitors.id, id))
    .returning({ id: visitors.id, label: visitors.label });
  if (!row) return c.json({ error: "not found" }, 404);

  visitChanged(false);
  return c.json(row);
});

/** One visit in full: its context, and every event in order. */
telRoutes.get("/visit/:id", requireAuth, async (c) => {
  const id = c.req.param("id");
  if (!UUID.test(id)) return c.json({ error: "not found" }, 404);

  const [visit] = await rows<Record<string, unknown>>(sql`
    select s.*, v.label, v.visits as visitor_visits,
           ${utc("s.started_at")} as started_at, ${utc("s.last_seen_at")} as last_seen_at
    from visit_sessions s left join visitors v on v.id = s.visitor_id
    where s.id = ${id}
  `);
  if (!visit) return c.json({ error: "not found" }, 404);

  // by time, not seq: seq starts again at 0 when a tab reloads into the same visit
  const events = await rows<Record<string, unknown>>(sql`
    select id, seq, name, target, props, x, y, ${utc("visit_events.at")} as at
    from visit_events where session_id = ${id} order by visit_events.at, id
  `);

  return c.json({ visit, events });
});

/** Who has the site open now: an open tab checks in every 30 seconds while it is on screen. */
telRoutes.get("/live", requireAuth, async (c) => {
  const here = await rows<Record<string, unknown>>(sql`
    select s.id, s.visitor_id, v.label, s.country, s.org, s.browser, s.os, s.surface, s.events,
           s.utm_source, s.referrer_host, ${utc("s.last_seen_at")} as last_seen_at,
           (select coalesce(e.target, e.name) from visit_events e
             where e.session_id = s.id order by e.at desc, e.id desc limit 1) as doing
    from visit_sessions s
    left join visitors v on v.id = s.visitor_id
    where s.is_bot = false and s.last_seen_at >= now() - interval '2 minutes' ${others(c)}
    order by s.last_seen_at desc
    limit 20
  `);

  return c.json({ here });
});
