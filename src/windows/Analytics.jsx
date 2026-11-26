import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Compass,
  DoorOpen,
  Footprints,
  Globe,
  LayoutGrid,
  Minus,
  MousePointerClick,
  Pencil,
  Smartphone,
  Timer,
  Users,
  X,
  Zap,
} from "lucide-react";
import clsx from "clsx";
import dayjs from "dayjs";
import WindowWrapper from "#hoc/WindowWrapper.jsx";
import { WindowControls } from "#components";
import { locations } from "#constants";
import useAuthStore from "#store/auth.js";
import useWindowStore, { useAppState } from "#store/window.js";

const SECTIONS = [
  {
    name: "Reports",
    tabs: [
      { name: "Overview", icon: LayoutGrid },
      { name: "Traffic", icon: Compass },
      { name: "Events", icon: Zap },
      { name: "Heatmap", icon: MousePointerClick },
      { name: "Health", icon: Activity },
    ],
  },
  {
    name: "Visitors",
    tabs: [
      { name: "Visits", icon: Footprints },
      { name: "People", icon: Users },
    ],
  },
];
const TABS = SECTIONS.flatMap((section) => section.tabs.map((tab) => tab.name));
const RANGES = [7, 30, 90];
// "here now" also changes when someone leaves, which nothing announces
const LIVE_MS = 15000;
// the heavier reports are not worth refetching more often than this
const REFRESH_MS = 500;
// until the stream has said anything, the reports are refetched this often
const POLL_MS = 5000;
const LABEL_MAX = 60;
const VISITS_PAGE = 40;
// the most the server lists at once
const VISITS_MAX = 200;
const HISTORY_MAX = 20;
const SURFACES = ["desktop", "phone"];
// phone clicks are fractions of a phone screen, so the small map is one
const PHONE = { w: 390, h: 844 };

const PROJECT_NAMES = Object.fromEntries(locations.work.children.map((p) => [p.id, p.name]));

/** How the visit list says what a report row narrowed it to. */
const NARROWED = {
  source: "from",
  campaign: "from the campaign",
  ref: "from the printed link",
  org: "from",
  country: "from",
  device: "on a",
  browser: "in",
  os: "on",
  visitor: "by",
  project: "that opened",
  link: "that clicked out to",
  event: "with",
  error: "that hit",
};

const get = async (path) => {
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
};

/** Goes up by one each time the server says something was recorded. */
const Changes = createContext(0);

/** The visits with the site open right now. */
const Here = createContext([]);

/**
 * One report, fetched when its tab is on screen and dropped when it leaves. A
 * change refetches it in place, keeping the old numbers until the new ones land,
 * and the same report asked another way (a range, a filter) keeps them up too,
 * marked stale.
 */
const useReport = (path) => {
  const changes = useContext(Changes);
  const [state, setState] = useState({ path: null, data: null, error: "" });

  useEffect(() => {
    let alive = true;
    get(path)
      .then((data) => alive && setState({ path, data, error: "" }))
      .catch(
        () =>
          alive &&
          setState((last) =>
            last.path === path && last.data ? last : { path, data: null, error: "could not reach the server" }
          )
      );
    return () => {
      alive = false;
    };
  }, [path, changes]);

  if (state.path === path) return state;
  const same = state.data && state.path.split("?")[0] === path.split("?")[0];
  return same ? { data: state.data, error: "", stale: true } : { data: null, error: "" };
};

/**
 * Listens for recorded visits while the window is open. My own clicks count
 * only when my visits are shown, and changes that arrive while the window is
 * out of sight are caught up on when it comes back.
 */
const useChanges = (open, visible, me) => {
  const [count, setCount] = useState(0);
  const seen = useRef({ visible, me, missed: false });
  seen.current.visible = visible;
  seen.current.me = me;

  useEffect(() => {
    if (!open) return;
    let last = 0;
    let timer = null;

    const bump = () => {
      timer = null;
      if (!seen.current.visible || document.hidden) {
        seen.current.missed = true;
        return;
      }
      last = Date.now();
      setCount((n) => n + 1);
    };

    const refresh = () => {
      timer ??= setTimeout(bump, Math.max(0, last + REFRESH_MS - Date.now()));
    };

    let heard = false;
    const source = new EventSource("/api/tel/stream");
    source.addEventListener("ready", () => {
      // a reconnect, so catch up on whatever was recorded while it was down
      if (heard) refresh();
      heard = true;
    });
    source.addEventListener("change", (event) => {
      let mine = false;
      try {
        mine = JSON.parse(event.data).mine === true;
      } catch {
        // a change we cannot read is still a change
      }
      if (mine && !seen.current.me) return;
      refresh();
    });

    // a proxy that holds the stream back would otherwise leave every report frozen
    const poll = setInterval(() => heard || refresh(), POLL_MS);

    const onVisible = () => {
      if (!document.hidden && seen.current.missed) {
        seen.current.missed = false;
        bump();
      }
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      source.close();
      clearTimeout(timer);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [open]);

  // restored from the dock
  useEffect(() => {
    if (visible && seen.current.missed) {
      seen.current.missed = false;
      setCount((n) => n + 1);
    }
  }, [visible]);

  return count;
};

const useHere = (open, me, changes) => {
  const [here, setHere] = useState([]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const tick = () =>
      get(scoped("/api/tel/live", me))
        .then((data) => alive && setHere(data.here))
        .catch(() => null);

    tick();
    const timer = setInterval(tick, LIVE_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [open, me, changes]);

  return here;
};

/** Your own visits are left out of every report unless asked for. */
const scoped = (path, me) => (me ? `${path}${path.includes("?") ? "&" : "?"}me=1` : path);

/** Scrolls to `top` once the report is long enough to get there, unless a hand on the wheel gets there first. */
const scrollWhenReady = (body, top) => {
  const reach = () => {
    if (body.scrollHeight - body.clientHeight < top) return false;
    body.scrollTop = top;
    return true;
  };
  if (reach()) return undefined;

  let giveUp = null;
  const watcher = new MutationObserver(() => reach() && stop());
  const stop = () => {
    watcher.disconnect();
    body.removeEventListener("wheel", stop);
    clearTimeout(giveUp);
  };
  watcher.observe(body, { childList: true, subtree: true });
  body.addEventListener("wheel", stop, { passive: true });
  giveUp = setTimeout(stop, 5000);
  return stop;
};

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

const plural = (n, one) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;

const spell = (ms) => {
  const seconds = Math.round((ms ?? 0) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
};

/** A load time, in the unit it reads best in. */
const ms = (value) => (value < 1000 ? `${Math.round(value)} ms` : `${(value / 1000).toFixed(1)} s`);

const when = (iso) => {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / (60 * 24))}d ago`;
};

/** Minutes and seconds from the start of a visit, for the timeline. */
const offset = (at, from) => {
  const seconds = Math.max(0, Math.round((new Date(at) - new Date(from)) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

/** The thresholds web.dev rates a page by: good up to the first, poor past the second. */
const VITALS = [
  { key: "lcp", name: "largest paint", limits: [2500, 4000], show: ms },
  { key: "cls", name: "layout shift", limits: [0.1, 0.25], show: (value) => value.toFixed(2) },
  { key: "ttfb", name: "first byte", limits: [800, 1800], show: ms },
  { key: "ready", name: "page ready", show: ms },
];

/** What an event carried, in words, for the timeline. */
const detail = (event) => {
  const props = event.props ?? {};
  if (event.name === "web_vitals") {
    return VITALS.filter(({ key }) => props[key] > 0 || (key === "cls" && typeof props.cls === "number"))
      .map(({ key, name, show }) => `${name} ${show(props[key])}`)
      .join(" · ");
  }
  return Object.values(props)
    .filter((value) => typeof value === "string" || typeof value === "number")
    .join(" · ");
};

const Waiting = ({ error }) => <p className="an-empty">{error || "reading…"}</p>;

/** A report's sections, dimmed while newer numbers are on the way. */
const Report = ({ stale, children }) => (
  <div className={clsx("an-report", stale && "stale")}>{children}</div>
);

/** A country code in a circle, or a globe when the address had none. */
const Badge = ({ country }) => (
  <span className="an-badge">{country ?? <Globe className="size-3.5" />}</span>
);

const Now = () => <span className="an-tag an-now">here now</span>;

/**
 * What I have called a visitor, with a pencil to change it. The saved name
 * shows at once, before the refetch that follows catches up.
 */
const Name = ({ visitorId, label, fallback, className = "an-who" }) => {
  const [shown, setShown] = useState(label);
  const [draft, setDraft] = useState(null);
  useEffect(() => setShown(label), [label]);

  const save = async () => {
    if (draft === null) return;
    const next = draft.trim() || null;
    setDraft(null);
    if (next === (shown ?? null)) return;

    const before = shown;
    setShown(next);
    try {
      const res = await fetch(`/api/tel/people/${visitorId}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ label: next }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setShown((await res.json()).label);
    } catch {
      setShown(before);
    }
  };

  if (draft !== null) {
    return (
      <input
        className="an-label-input"
        value={draft}
        maxLength={LABEL_MAX}
        placeholder={fallback}
        aria-label="Name this visitor"
        autoFocus
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setDraft(null);
        }}
      />
    );
  }

  return (
    <>
      <span className={className}>{shown ?? fallback}</span>
      {visitorId != null && (
        <button
          type="button"
          className="an-rename"
          aria-label="Name this visitor"
          data-t="rename"
          onClick={() => setDraft(shown ?? "")}
        >
          <Pencil />
        </button>
      )}
    </>
  );
};

/**
 * Which way a figure moved since the stretch before. `good` says whether up is
 * good news, and is left out when it is neither; a share moves in points.
 */
const Change = ({ now, then, good, points, was }) => {
  if (then == null) return null;
  const diff = points ? now - then : then ? Math.round(((now - then) / then) * 100) : null;
  if (diff == null) return null;

  const tone = !diff || good == null ? "flat" : diff > 0 === good ? "good" : "bad";
  const Icon = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus;
  const amount = `${Math.abs(diff)}${points ? " pts" : "%"}`;
  const said = diff ? `${diff > 0 ? "up" : "down"} ${amount} on ${was}` : `level with ${was}`;

  return (
    <span className={clsx("an-change", tone)} title={said}>
      <Icon aria-hidden="true" />
      {diff ? amount : "same"}
      <span className="sr-only">, {said}</span>
    </span>
  );
};

const Figure = ({ icon: Icon, accent, label, value, change, note }) => (
  <div className="an-figure" style={{ "--accent": accent }}>
    <p className="an-label">
      <span className="an-ico">
        <Icon />
      </span>
      {label}
    </p>
    <p className="an-value">
      {value}
      {change}
    </p>
    {note && <p className="an-note">{note}</p>}
  </div>
);

/**
 * Bars scaled to the top row. With `of`, each row also shows its share of that
 * total, and with `onPick` a row opens the visits behind it.
 */
const Ranked = ({ title, rows, of, onPick }) => {
  const most = Math.max(1, ...(rows ?? []).map((r) => r.count));
  return (
    <section className="an-card">
      <p className="an-label">{title}</p>
      {rows?.length ? (
        <ul className="an-rows">
          {rows.map((row) => {
            const line = (
              <>
                <span className="an-fill" style={{ "--fill": `${(row.count / (of || most)) * 100}%` }} />
                <span className="an-key">{row.label ?? row.key}</span>
                {of != null && <span className="an-share">{percent(row.count, of)}%</span>}
                <span className="an-count">{row.count.toLocaleString()}</span>
              </>
            );
            return (
              <li key={row.key}>
                {onPick ? (
                  <button type="button" data-t="report row" title="See these visits" onClick={() => onPick(row)}>
                    {line}
                  </button>
                ) : (
                  line
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="an-empty">nothing yet</p>
      )}
    </section>
  );
};

const Trail = ({ trail }) => (
  <p className="an-trail">
    {trail.split(" > ").map((step, i) => (
      <span key={i}>
        {i > 0 && <i>{" › "}</i>}
        {step}
      </span>
    ))}
  </p>
);

/* ---------------- tabs ---------------- */

const Daily = ({ daily }) => {
  const [at, setAt] = useState(null);
  const most = Math.max(1, ...daily.map((d) => d.sessions));
  const total = daily.reduce((sum, d) => sum + d.sessions, 0);
  const day = at == null ? null : daily[at];

  const onKeyDown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity }[e.key];
    if (!step || !daily.length) return;
    e.preventDefault();
    setAt((i) => Math.min(daily.length - 1, Math.max(0, (i ?? daily.length) + step)));
  };

  return (
    <section className="an-card">
      <div className="an-card-head">
        <p className="an-label">by day</p>
        <p className="an-readout" aria-live="polite">
          {day
            ? `${dayjs(day.day).format("ddd, MMM D")} · ${plural(day.sessions, "visit")}, ${day.visitors} ${day.visitors === 1 ? "person" : "people"}`
            : `${(total / Math.max(1, daily.length)).toFixed(1)} a day · best ${total ? most : 0}`}
        </p>
      </div>
      <div
        className={clsx("an-days", day && "picking")}
        tabIndex={0}
        aria-label="Visits by day. The arrow keys move from day to day."
        onKeyDown={onKeyDown}
        onBlur={() => setAt(null)}
        onMouseLeave={() => setAt(null)}
      >
        {daily.map((d, i) => (
          <span key={d.day} className={clsx(i === at && "on")} onMouseEnter={() => setAt(i)}>
            <i style={{ "--h": `${(d.sessions / most) * 100}%` }} />
          </span>
        ))}
      </div>
      {daily.length > 0 && (
        <div className="an-axis">
          <span>{dayjs(daily[0].day).format("MMM D")}</span>
          <span>{dayjs(daily.at(-1).day).format("MMM D")}</span>
        </div>
      )}
    </section>
  );
};

const Overview = ({ days, me, onNarrow }) => {
  const { data, error, stale } = useReport(scoped(`/api/tel/overview?days=${days}`, me));
  const funnel = useReport(scoped(`/api/tel/funnel?days=${days}`, me));
  const projects = useReport(scoped(`/api/tel/events?days=${days}&name=project_open`, me));
  const links = useReport(scoped(`/api/tel/events?days=${days}&name=link_click`, me));
  if (!data) return <Waiting error={error} />;

  const before = data.previous;
  const was = `the ${days} days before`;
  const shareBefore = (part) => (before?.sessions ? percent(before[part], before.sessions) : null);

  return (
    <Report stale={stale || funnel.stale || projects.stale || links.stale}>
      <p className="an-period">
        Last {days} days{before && `, against the ${days} before`}
      </p>
      <div className="an-figures">
        <Figure
          icon={Footprints}
          accent="#f08a2d"
          label="visits"
          value={data.sessions.toLocaleString()}
          change={<Change now={data.sessions} then={before?.sessions} good was={was} />}
          note={
            data.mine
              ? `${data.visitors} people · ${data.mine} ${me ? "of them yours" : "of yours hidden"}`
              : `${data.visitors} people`
          }
        />
        <Figure
          icon={Timer}
          accent="#5eb0ef"
          label="time each"
          value={spell(data.avg_duration_ms)}
          change={<Change now={data.avg_duration_ms} then={before?.avg_duration_ms} good was={was} />}
          note={`${data.events.toLocaleString()} events`}
        />
        <Figure
          icon={DoorOpen}
          accent="#a78bfa"
          label="left at once"
          value={`${percent(data.bounced, data.sessions)}%`}
          change={
            <Change
              now={percent(data.bounced, data.sessions)}
              then={shareBefore("bounced")}
              good={false}
              points
              was={was}
            />
          }
          note={plural(data.bounced, "visit")}
        />
        <Figure
          icon={Smartphone}
          accent="#5fd39b"
          label="on a phone"
          value={`${percent(data.on_phone, data.sessions)}%`}
          change={
            <Change now={percent(data.on_phone, data.sessions)} then={shareBefore("on_phone")} points was={was} />
          }
          note={`crawlers ${data.bots}`}
        />
      </div>

      <Daily daily={data.daily} />

      {projects.data && links.data && (
        <div className="an-grid">
          <Ranked
            title="projects opened"
            of={data.sessions}
            rows={projects.data.events.map((e) => ({
              key: e.target,
              label: PROJECT_NAMES[e.target] ?? e.target,
              count: e.sessions,
            }))}
            onPick={(row) => onNarrow({ by: "project", value: row.key, label: row.label, days })}
          />
          <Ranked
            title="links followed"
            of={data.sessions}
            rows={links.data.events.map((e) => ({ key: e.target, count: e.sessions }))}
            onPick={(row) => onNarrow({ by: "link", value: row.key, days })}
          />
        </div>
      )}

      {funnel.data && (
        <Ranked
          title="how far a visit gets"
          of={funnel.data.landed}
          rows={[
            { key: "landed", count: funnel.data.landed },
            { key: "opened something", count: funnel.data.opened },
            { key: "opened a project", count: funnel.data.project },
            { key: "ran a command", count: funnel.data.terminal },
            { key: "clicked out", count: funnel.data.clicked },
            { key: "wrote a note", count: funnel.data.wrote },
          ]}
        />
      )}
    </Report>
  );
};

const Traffic = ({ days, me, onNarrow }) => {
  const { data, error, stale } = useReport(scoped(`/api/tel/traffic?days=${days}`, me));
  const paths = useReport(scoped(`/api/tel/paths?days=${days}`, me));
  if (!data) return <Waiting error={error} />;

  const by = (name) => (row) => onNarrow({ by: name, value: row.key, days });

  return (
    <Report stale={stale || paths.stale}>
      <div className="an-grid">
        <Ranked title="source" rows={data.sources} onPick={by("source")} />
        <Ranked title="campaign" rows={data.campaigns} onPick={by("campaign")} />
        <Ranked title="printed links" rows={data.refs} onPick={by("ref")} />
        <Ranked title="network" rows={data.orgs} onPick={by("org")} />
        <Ranked title="country" rows={data.countries} onPick={by("country")} />
        <Ranked title="device" rows={data.devices} onPick={by("device")} />
        <Ranked title="browser" rows={data.browsers} onPick={by("browser")} />
        <Ranked title="system" rows={data.systems} onPick={by("os")} />
        {paths.data && (
          <>
            <Ranked title="opened first" rows={paths.data.first} />
            <Ranked title="and then" rows={paths.data.moves} />
          </>
        )}
      </div>
    </Report>
  );
};

/** Everything recorded about one visit, including every event in order. */
const Visit = ({ id, onNarrow }) => {
  const { data, error } = useReport(`/api/tel/visit/${id}`);
  const here = useContext(Here).some((live) => live.id === id);
  if (!data) return <Waiting error={error} />;

  const { visit, events } = data;
  const facts = [
    [
      "came from",
      [visit.utm_source, visit.utm_medium, visit.utm_campaign, visit.ref].filter(Boolean).join(" · "),
    ],
    ["referrer", visit.referrer_host && `${visit.referrer_host}${visit.referrer_path ?? ""}`],
    ["landed on", visit.landing_path],
    ["network", visit.org ?? visit.rdns],
    ["country", visit.country],
    ["browser", [visit.browser, visit.browser_version, visit.os].filter(Boolean).join(" ")],
    [
      "screen",
      visit.viewport_w &&
        `${visit.viewport_w}x${visit.viewport_h} of ${visit.screen_w}x${visit.screen_h} at ${visit.dpr}x`,
    ],
    [
      "set to",
      [
        visit.timezone,
        visit.language,
        visit.prefers_dark ? "dark" : "light",
        visit.reduced_motion ? "less motion" : null,
      ]
        .filter(Boolean)
        .join(" · "),
    ],
  ].filter(([, value]) => value);

  return (
    <Report>
      <header className={clsx("an-hero", here && "here")}>
        <Badge country={visit.country} />
        <div className="min-w-0">
          <h3 className="an-title">
            <Name
              visitorId={visit.visitor_id}
              label={visit.label}
              fallback={visit.org ?? visit.country ?? "unknown"}
              className="truncate"
            />
            {here && <Now />}
          </h3>
          <p className="an-note">
            {visit.visitor_id != null && `visitor #${visit.visitor_id} · `}
            {when(visit.started_at)} · stayed {spell(visit.duration_ms)} · {plural(visit.events, "event")}
            {visit.authed && " · signed in"}
          </p>
          {visit.visitor_visits > 1 && (
            <button
              type="button"
              className="an-link"
              data-t="their visits"
              onClick={() =>
                onNarrow({
                  by: "visitor",
                  value: String(visit.visitor_id),
                  label: visit.label ?? `visitor #${visit.visitor_id}`,
                })
              }
            >
              See all their visits
            </button>
          )}
        </div>
      </header>

      <dl className="an-card an-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <section className="an-card">
        <p className="an-label">what happened</p>
        <ol className="an-timeline">
          {events.map((event) => {
            const said = detail(event);
            return (
              <li key={event.id}>
                <span className="an-at">{offset(event.at, visit.started_at)}</span>
                <span className="an-name">{event.name}</span>
                <span className="an-key">
                  {event.target}
                  {event.target && said && " "}
                  {said && <em>{said}</em>}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
    </Report>
  );
};

const Narrowed = ({ filter, total, onClear }) => (
  <div className="an-filter">
    <p>
      {plural(total, "visit")} {NARROWED[filter.by] ?? "with"} <b>{filter.label ?? filter.value}</b>
      {filter.days && `, last ${filter.days} days`}
    </p>
    <button type="button" aria-label="Show every visit" data-t="every visit" onClick={onClear}>
      <X />
    </button>
  </div>
);

const Visits = ({ me, filter, onOpen, onClear }) => {
  const [limit, setLimit] = useState(VISITS_PAGE);
  const query = new URLSearchParams({ limit });
  if (filter) {
    query.set("by", filter.by);
    query.set("value", filter.value);
    if (filter.days) query.set("days", filter.days);
  }
  const { data, error, stale } = useReport(scoped(`/api/tel/sessions?${query}`, me));
  const here = new Set(useContext(Here).map((visit) => visit.id));
  if (!data) return <Waiting error={error} />;

  const total = data.total ?? data.sessions.length;
  const left = Math.min(total, VISITS_MAX) - data.sessions.length;

  return (
    <Report stale={stale}>
      {filter && <Narrowed filter={filter} total={total} onClear={onClear} />}
      {data.sessions.length ? (
        <ul className="an-list an-visits">
          {data.sessions.map((visit) => (
            <li key={visit.id} className={clsx(here.has(visit.id) && "here")}>
              <button type="button" data-t="visit" onClick={() => onOpen(visit.id)}>
                <Badge country={visit.country} />
                <div className="an-row">
                  <div className="an-visit-top">
                    <span className="an-who">{visit.label ?? visit.org ?? visit.country ?? "unknown"}</span>
                    {here.has(visit.id) && <Now />}
                    {visit.visitor_id != null && <span className="an-tag">#{visit.visitor_id}</span>}
                    {visit.visitor_visits > 1 && <span className="an-tag">visit {visit.visitor_visits}</span>}
                    {visit.mine && <span className="an-tag">you</span>}
                    <span className="an-when">{when(visit.started_at)}</span>
                  </div>
                  <p className="an-note">
                    {[
                      visit.label && visit.org,
                      visit.browser,
                      visit.os,
                      visit.surface,
                      spell(visit.duration_ms),
                      plural(visit.events, "event"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {(visit.utm_source || visit.referrer_host || visit.ref) && (
                    <p className="an-note">
                      via{" "}
                      {[visit.utm_source ?? visit.referrer_host, visit.utm_campaign, visit.ref]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                  {visit.trail && <Trail trail={visit.trail} />}
                </div>
                <ChevronRight className="an-chevron" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="an-empty">{filter ? "none" : "no visits yet"}</p>
      )}
      {left > 0 && (
        <button
          type="button"
          className="an-more"
          data-t="more visits"
          onClick={() => setLimit((n) => Math.min(VISITS_MAX, n + VISITS_PAGE))}
        >
          Show {Math.min(VISITS_PAGE, left)} more
        </button>
      )}
    </Report>
  );
};

const People = ({ me, onNarrow }) => {
  const { data, error, stale } = useReport(scoped("/api/tel/people?limit=60", me));
  const here = new Set(useContext(Here).map((visit) => visit.visitor_id));
  if (!data) return <Waiting error={error} />;
  if (!data.people.length) return <p className="an-empty">nobody yet</p>;

  return (
    <Report stale={stale}>
      <ul className="an-list">
        {data.people.map((person) => {
          const called = person.label ?? `visitor #${person.id}`;
          return (
            <li key={person.id} data-t="person" className={clsx("an-person", here.has(person.id) && "here")}>
              <Badge country={person.country} />
              <div className="an-row">
                <div className="an-visit-top">
                  <Name
                    visitorId={person.id}
                    label={person.label}
                    fallback={person.org ?? person.country ?? "unknown"}
                  />
                  {here.has(person.id) && <Now />}
                  <span className="an-tag">#{person.id}</span>
                  {person.mine && <span className="an-tag">you</span>}
                  <span className="an-when">{when(person.last_seen)}</span>
                </div>
                <p className="an-note">
                  {plural(person.visits, "visit")} · {person.events} events · {spell(person.total_ms)} in total
                </p>
                <p className="an-note">
                  {[
                    person.label && person.org,
                    [person.browser, person.os].filter(Boolean).join(" · "),
                    `first seen ${when(person.first_seen)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  {person.found_by && ` via ${person.found_by}`}
                </p>
              </div>
              <button
                type="button"
                className="an-open"
                aria-label={`Visits by ${called}`}
                onClick={() => onNarrow({ by: "visitor", value: String(person.id), label: called })}
              >
                <ChevronRight className="an-chevron" />
              </button>
            </li>
          );
        })}
      </ul>
    </Report>
  );
};

const Events = ({ days, me, onNarrow }) => {
  const [kind, setKind] = useAppState("analytics", "kind", null);
  const named = kind ? `&name=${encodeURIComponent(kind)}` : "";
  const { data, error, stale } = useReport(scoped(`/api/tel/events?days=${days}${named}`, me));
  if (!data) return <Waiting error={error} />;

  const kinds = data.names ?? [];
  const chips = [
    { name: null, count: kinds.reduce((sum, k) => sum + k.count, 0) },
    ...kinds,
    // picked over another range, where it did not happen
    ...(kind && !kinds.some((k) => k.name === kind) ? [{ name: kind, count: 0 }] : []),
  ];
  const most = Math.max(1, ...data.events.map((e) => e.count));

  return (
    <Report stale={stale}>
      {kinds.length > 0 && (
        <div className="an-chips" role="group" aria-label="Which events">
          {chips.map((chip) => (
            <button
              key={chip.name ?? "all"}
              type="button"
              data-t="event kind"
              aria-pressed={chip.name === kind}
              className={clsx(chip.name === kind && "on")}
              onClick={() => setKind(chip.name)}
            >
              {chip.name ?? "all"}
              <span>{chip.count.toLocaleString()}</span>
            </button>
          ))}
        </div>
      )}

      {data.events.length ? (
        <section className="an-card">
          <p className="an-label">{kind ? `every ${kind}, most common first` : "every event, most common first"}</p>
          <ul className="an-rows an-events">
            {data.events.map((event) => (
              <li key={`${event.name}:${event.target}`}>
                <button
                  type="button"
                  data-t="report row"
                  onClick={() =>
                    onNarrow({
                      by: "event",
                      value: `${event.name}:${event.target}`,
                      label: [event.name, event.target].filter(Boolean).join(" "),
                      days,
                    })
                  }
                >
                  <span className="an-fill" style={{ "--fill": `${(event.count / most) * 100}%` }} />
                  <span className="an-name">{event.name}</span>
                  <span className="an-key">{event.target}</span>
                  <span className="an-count">{event.count.toLocaleString()}</span>
                  <span className="an-share">{plural(event.sessions, "visit")}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="an-empty">nothing recorded yet</p>
      )}
    </Report>
  );
};

/**
 * A click as a blob of heat. Drawing in `lighter` means two clicks in the same
 * place add up, which is the whole point of a heatmap.
 */
const paintHeat = (ctx, points, width, height) => {
  const radius = Math.max(12, Math.round(Math.min(width, height) / 22));
  ctx.globalCompositeOperation = "lighter";

  for (const point of points) {
    const x = point.x * width;
    const y = point.y * height;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, "rgba(255, 150, 70, 0.9)");
    glow.addColorStop(0.4, "rgba(255, 110, 35, 0.4)");
    glow.addColorStop(1, "rgba(255, 90, 20, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = "source-over";
};

/** The menu bar and the dock, so a dot on the small map has something to sit against. */
const paintChrome = (ctx, width, height) => {
  ctx.fillStyle = "rgb(255 255 255 / 0.12)";
  ctx.fillRect(0, 0, width, height * 0.035);

  const dockWidth = width * 0.29;
  const dockHeight = height * 0.062;
  ctx.beginPath();
  ctx.roundRect((width - dockWidth) / 2, height - dockHeight * 1.5, dockWidth, dockHeight, dockHeight / 2);
  ctx.fill();
};

/** The phone layout's status bar and dock. */
const paintPhone = (ctx, width, height) => {
  ctx.fillStyle = "rgb(255 255 255 / 0.12)";
  ctx.fillRect(0, 0, width, height * 0.05);

  const dockHeight = height * 0.1;
  ctx.beginPath();
  ctx.roundRect(width * 0.04, height - dockHeight - height * 0.02, width * 0.92, dockHeight, width * 0.08);
  ctx.fill();
};

/** The desktop at a small size, over the current wallpaper, so nothing is hidden behind this window. */
const Minimap = ({ points, phone }) => {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const paint = () => {
      const box = canvas.getBoundingClientRect();
      if (!box.width) return;
      const width = (canvas.width = Math.round(box.width));
      const height = (canvas.height = Math.round(box.height));
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, width, height);
      (phone ? paintPhone : paintChrome)(ctx, width, height);
      paintHeat(ctx, points, width, height);
    };

    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [points, phone]);

  return (
    <canvas
      ref={ref}
      className={clsx("an-map", phone && "phone")}
      style={{
        aspectRatio: phone ? `${PHONE.w} / ${PHONE.h}` : `${window.innerWidth} / ${window.innerHeight}`,
      }}
    />
  );
};

/** The same clicks at full size, over the desktop they were aimed at. */
const Overlay = ({ points }) => {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;

    const paint = () => {
      const width = (canvas.width = window.innerWidth);
      const height = (canvas.height = window.innerHeight);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, width, height);
      paintHeat(ctx, points, width, height);
    };

    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [points]);

  return createPortal(<canvas ref={ref} className="an-heatmap" aria-hidden="true" />, document.body);
};

const Heatmap = ({ days, me }) => {
  const [saved, setSurface] = useAppState("analytics", "surface", "desktop");
  const surface = SURFACES.includes(saved) ? saved : "desktop";
  const { data, error, stale } = useReport(scoped(`/api/tel/heatmap?days=${days}&surface=${surface}`, me));
  const [over, setOver] = useState(false);
  if (!data) return <Waiting error={error} />;

  const counts = new Map();
  for (const point of data.points) {
    const key = point.target || "somewhere else";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const targets = [...counts]
    .map(([key, count]) => ({ key, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  const desktop = surface === "desktop";

  return (
    <Report stale={stale}>
      <section className="an-card">
        <div className="an-card-head">
          <p className="an-who">{plural(data.points.length, "click")}</p>
          <div className="an-tools">
            <div className="an-seg" role="group" aria-label="Which layout">
              {SURFACES.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === surface}
                  className={clsx(name === surface && "on")}
                  onClick={() => setSurface(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            {desktop && (
              <button
                type="button"
                role="switch"
                aria-checked={over}
                className="an-toggle"
                onClick={() => setOver(!over)}
              >
                show over the desktop
                <span className={clsx("cc-switch", over && "on")}>
                  <span />
                </span>
              </button>
            )}
          </div>
        </div>
        <Minimap points={data.points} phone={!desktop} />
      </section>

      <Ranked title="most clicked" rows={targets} of={data.points.length} />

      {over && desktop && <Overlay points={data.points} />}
    </Report>
  );
};

const RATINGS = { good: "good", fair: "needs work", poor: "poor" };

/** A measure with its rating in words, so the colour is never the only sign. */
const Vital = ({ value, limits, show }) => {
  if (value == null) return <span className="an-vital">none</span>;
  const rating = !limits ? null : value <= limits[0] ? "good" : value <= limits[1] ? "fair" : "poor";
  return (
    <span className={clsx("an-vital", rating)}>
      {show(value)}
      {rating && <em>{RATINGS[rating]}</em>}
    </span>
  );
};

const Health = ({ days, me, onNarrow }) => {
  const { data, error, stale } = useReport(scoped(`/api/tel/health?days=${days}`, me));
  if (!data) return <Waiting error={error} />;

  return (
    <Report stale={stale}>
      <section className="an-card">
        <div className="an-card-head">
          <p className="an-label">how fast it loads</p>
          <p className="an-readout">at the 75th percentile</p>
        </div>
        {data.vitals.length ? (
          <table className="an-vitals">
            <thead>
              <tr>
                <td />
                {VITALS.map((vital) => (
                  <th key={vital.key} scope="col">
                    {vital.name}
                  </th>
                ))}
                <th scope="col">visits</th>
              </tr>
            </thead>
            <tbody>
              {data.vitals.map((row) => (
                <tr key={row.surface}>
                  <th scope="row">{row.surface}</th>
                  {VITALS.map((vital) => (
                    <td key={vital.key}>
                      <Vital value={row[vital.key]} limits={vital.limits} show={vital.show} />
                    </td>
                  ))}
                  <td>{row.samples.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="an-empty">nothing measured yet</p>
        )}
      </section>

      <section className="an-card">
        <p className="an-label">errors</p>
        {data.errors.length ? (
          <ul className="an-rows an-errors">
            {data.errors.map((err) => (
              <li key={`${err.source}:${err.message}`}>
                <button
                  type="button"
                  data-t="error"
                  onClick={() =>
                    onNarrow({ by: "error", value: err.message, label: err.message || "an error", days })
                  }
                >
                  <span className="an-key">
                    <b>{err.message || "no message"}</b>
                    <em>{[err.source, `last ${when(err.last_at)}`].filter(Boolean).join(" · ")}</em>
                  </span>
                  <span className="an-count">{err.count.toLocaleString()}</span>
                  <span className="an-share">{plural(err.sessions, "visit")}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="an-empty">no errors in the last {days} days</p>
        )}
      </section>
    </Report>
  );
};

/* ---------------- the window ---------------- */

const Live = () => {
  const here = useContext(Here);
  const doing = [
    ...new Set(
      here
        .filter((visit) => visit.doing)
        .map((visit) => (visit.label ? `${visit.label}: ${visit.doing}` : visit.doing))
    ),
  ].slice(0, 3);

  return (
    <div className={clsx("an-live", here.length && "on")}>
      <p>
        <i /> {here.length ? `${here.length} here now` : "nobody here now"}
      </p>
      {doing.length > 0 && <p className="an-doing">{doing.join(", ")}</p>}
    </div>
  );
};

const Analytics = () => {
  const isOpen = useWindowStore((state) => state.windows.analytics.isOpen);
  const isMinimized = useWindowStore((state) => state.windows.analytics.isMinimized);
  const signedIn = useAuthStore((state) => state.status === "authed");
  const [savedTab, setTab] = useAppState("analytics", "tab", "Overview");
  const [savedDays, setDays] = useAppState("analytics", "days", 30);
  const [me, setMe] = useAppState("analytics", "me", false);
  const [visitId, setVisitId] = useAppState("analytics", "visit", null);
  const [filter, setFilter] = useAppState("analytics", "filter", null);
  const [history, setHistory] = useAppState("analytics", "history", []);
  const [scroll, setScroll] = useAppState("analytics", "scroll", 0);
  const tab = TABS.includes(savedTab) ? savedTab : "Overview";
  const days = RANGES.includes(savedDays) ? savedDays : 30;
  const ready = isOpen && signedIn;
  const changes = useChanges(ready, !isMinimized, me);
  const here = useHere(ready, me, changes);
  const bodyRef = useRef(null);

  // a view opens at the top, except after a reload or on the way back to it
  const view = JSON.stringify([tab, visitId, filter]);
  const landing = useRef({ view, top: scroll });
  useEffect(() => {
    const body = bodyRef.current;
    if (!ready || !body) return;
    return scrollWhenReady(body, landing.current.view === view ? landing.current.top : 0);
  }, [ready, view]);

  const saveScroll = useRef(null);
  const onScroll = (e) => {
    const top = Math.round(e.currentTarget.scrollTop);
    clearTimeout(saveScroll.current);
    saveScroll.current = setTimeout(() => {
      landing.current = { view, top };
      setScroll(top);
    }, 250);
  };

  const arrive = (next, top = 0) => {
    clearTimeout(saveScroll.current);
    landing.current = { view: JSON.stringify([next.tab, next.visit, next.filter]), top };
    setScroll(top);
    setTab(next.tab);
    setVisitId(next.visit);
    setFilter(next.filter);
  };

  // a report row, a person or a visit opens over what is showing, and back returns to it
  const go = (next) => {
    const top = Math.round(bodyRef.current?.scrollTop ?? 0);
    setHistory((past) => [...past, { tab, visit: visitId, filter, top }].slice(-HISTORY_MAX));
    arrive({ tab, visit: null, filter: null, ...next });
  };

  const back = () => {
    const last = history.at(-1);
    if (!last) return;
    setHistory(history.slice(0, -1));
    arrive(last, last.top);
  };

  const show = (name) => {
    setHistory([]);
    arrive({ tab: name, visit: null, filter: null });
  };

  const narrow = (next) => go({ tab: "Visits", filter: next });

  // Escape goes back too, when this is the window in front
  useEffect(() => {
    if (!ready || !history.length) return;
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (e.target.closest?.("input, textarea, [contenteditable]")) return;
      const { windows } = useWindowStore.getState();
      const self = windows.analytics;
      const front =
        !self.isMinimized &&
        Object.values(windows).every((w) => !w.isOpen || w.isMinimized || w.zIndex <= self.zIndex);
      if (front) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!isOpen || !signedIn) {
    return (
      <>
        <div id="window-header">
          <WindowControls target="analytics" />
          <h2>Analytics</h2>
        </div>
        <div className="an-body">
          <p className="an-empty">Sign in from the terminal to read this.</p>
        </div>
      </>
    );
  }

  // the range only changes reports that cover a stretch of days
  const ranged = !visitId && !["Visits", "People"].includes(tab);

  return (
    <>
      <div id="window-header">
        <WindowControls target="analytics" />
        <div className="finder-nav">
          <button
            type="button"
            className="an-back"
            aria-label="Back"
            disabled={!history.length}
            onClick={back}
          >
            <ChevronLeft />
          </button>
        </div>
        <h2>{visitId ? "Visit" : tab}</h2>
        <div className={clsx("an-range", !ranged && "idle")}>
          {RANGES.map((range) => (
            <button
              key={range}
              type="button"
              aria-pressed={range === days}
              className={clsx(range === days && "on")}
              onClick={() => setDays(range)}
            >
              {range}d
            </button>
          ))}
        </div>
      </div>

      <Changes.Provider value={changes}>
        <Here.Provider value={here}>
          <div className="an-frame">
            <div className="sidebar an-tabs">
              {SECTIONS.map((section) => (
                <div key={section.name}>
                  <h3>{section.name}</h3>
                  {section.tabs.map(({ name, icon: Icon }) => (
                    <button
                      key={name}
                      type="button"
                      aria-current={name === tab ? "page" : undefined}
                      className={clsx(name === tab && "on")}
                      onClick={() => show(name)}
                    >
                      <Icon />
                      {name}
                    </button>
                  ))}
                </div>
              ))}
              <button
                type="button"
                role="switch"
                aria-checked={me}
                className="an-me"
                onClick={() => setMe(!me)}
              >
                include my visits
                <span className={clsx("cc-switch", me && "on")}>
                  <span />
                </span>
              </button>
              <Live />
            </div>

            <div className="an-body" ref={bodyRef} onScroll={onScroll}>
              {visitId ? (
                <Visit id={visitId} onNarrow={narrow} />
              ) : (
                <>
                  {tab === "Overview" && <Overview days={days} me={me} onNarrow={narrow} />}
                  {tab === "Traffic" && <Traffic days={days} me={me} onNarrow={narrow} />}
                  {tab === "Visits" && (
                    <Visits
                      key={JSON.stringify(filter)}
                      me={me}
                      filter={filter}
                      onOpen={(id) => go({ tab, visit: id, filter })}
                      onClear={() => arrive({ tab, visit: null, filter: null })}
                    />
                  )}
                  {tab === "People" && <People me={me} onNarrow={narrow} />}
                  {tab === "Events" && <Events days={days} me={me} onNarrow={narrow} />}
                  {tab === "Heatmap" && <Heatmap days={days} me={me} />}
                  {tab === "Health" && <Health days={days} me={me} onNarrow={narrow} />}
                </>
              )}
            </div>
          </div>
        </Here.Provider>
      </Changes.Provider>
    </>
  );
};

export default WindowWrapper(Analytics, "analytics", { min: { w: 580, h: 380 } });
