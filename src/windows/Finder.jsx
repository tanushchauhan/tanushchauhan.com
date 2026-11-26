import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import clsx from "clsx";
import WindowWrapper from "#hoc/WindowWrapper.jsx";
import { WindowControls } from "#components";
import AppIcon from "#components/AppIcon.jsx";
import { derefData, locations, parentOf, refFor } from "#constants";
import useWindowStore, { FINDER_KEYS, useAppState } from "#store/window.js";
import useAuthStore from "#store/auth.js";
import { openFile } from "../utils/files.js";

const Finder = ({ windowKey }) => {
  const { windows, openWindow, openFinderWindow, quickLook, setQuickLook } = useWindowStore();
  const signedIn = useAuthStore((state) => state.status === "authed");
  const activeLocation = windows[windowKey].data ?? locations.work;

  // with no history, Back goes to the enclosing folder. It is kept as references,
  // like the window's own folder, so it can be saved.
  const [saved, setSaved] = useAppState(windowKey, "history", { back: [], forward: [] });
  const resolve = (list) => list.map(derefData).filter(Boolean);
  const history = { back: resolve(saved.back), forward: resolve(saved.forward) };
  const setHistory = (next) =>
    setSaved((h) => {
      const current = { back: resolve(h.back), forward: resolve(h.forward) };
      const { back, forward } = typeof next === "function" ? next(current) : next;
      return { back: back.map(refFor), forward: forward.map(refFor) };
    });
  const isOpen = windows[windowKey].isOpen;
  useEffect(() => {
    if (!isOpen) setHistory({ back: [], forward: [] });
  }, [isOpen]);
  const backTo = history.back.at(-1) ?? parentOf(activeLocation.id);
  const forwardTo = history.forward.at(-1);

  const navigateTo = (item) => {
    if (item.id === activeLocation.id) return;
    setHistory((h) => ({ back: [...h.back, activeLocation], forward: [] }));
    openWindow(windowKey, item);
  };

  const goBack = () => {
    if (!backTo) return;
    setHistory((h) => ({
      back: h.back.slice(0, -1),
      forward: [...h.forward, activeLocation],
    }));
    openWindow(windowKey, backTo);
  };

  const goForward = () => {
    if (!forwardTo) return;
    setHistory((h) => ({
      back: [...h.back, activeLocation],
      forward: h.forward.slice(0, -1),
    }));
    openWindow(windowKey, forwardTo);
  };

  const openItem = (item) => {
    if (item.kind === "folder") return navigateTo(item);
    if (item.kind === "app") {
      if (item.owner && !signedIn) return;
      if (item.location) return openFinderWindow(locations[item.location]);
      return openWindow(item.app);
    }
    openFile(item, openWindow);
  };

  // click selects, double-click opens, Space peeks
  const items = activeLocation.children ?? [];
  const [selectedId, setSelectedId] = useState(null);
  const selected = items.find((item) => item.id === selectedId) ?? null;
  useEffect(() => setSelectedId(null), [activeLocation.id]);

  // only the frontmost window takes keys
  const isFront =
    isOpen &&
    !windows[windowKey].isMinimized &&
    Object.values(windows).every(
      (w) => !w.isOpen || w.isMinimized || w.zIndex <= windows[windowKey].zIndex
    );
  const previewing = quickLook?.windowKey === windowKey;
  useEffect(() => {
    if (useWindowStore.getState().quickLook?.windowKey === windowKey) setQuickLook(null);
  }, [isOpen, activeLocation.id, windowKey, setQuickLook]);

  useEffect(() => {
    if (!isFront) return;
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea, [contenteditable]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === " " && selected) {
        e.preventDefault();
        if (previewing) return setQuickLook(null);
        const icon = document.querySelector(`#${windowKey} ul.content li.selected :is(.app-icon, img)`);
        const r = icon?.getBoundingClientRect();
        setQuickLook({
          item: selected,
          windowKey,
          origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null,
        });
        return;
      }
      if (e.key === "Enter" && selected) {
        e.preventDefault();
        setQuickLook(null);
        openItem(selected);
        return;
      }
      // up and down move a row of the grid; with a peek open, the preview follows
      const grid = document.querySelector(`#${windowKey} ul.content`);
      const columns = grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 1;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }[e.key];
      if (step && items.length) {
        e.preventDefault();
        const at = items.findIndex((item) => item.id === selectedId);
        const row = (i) => Math.floor(i / columns);
        let to = at + step;
        if (at === -1) to = step > 0 ? 0 : items.length - 1;
        else if (Math.abs(step) === 1) to = (to + items.length) % items.length;
        else if (to < 0) to = at;
        // nothing directly below: the last item, if there is a row below at all
        else if (to >= items.length) to = row(at) < row(items.length - 1) ? items.length - 1 : at;
        const next = items[to];
        setSelectedId(next.id);
        if (previewing) setQuickLook({ item: next, windowKey });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const renderList = (name, items) => (
    <div>
      <h3>{name}</h3>
      <ul>
        {items.map((item) => (
          <li
            key={item.id}
            className={clsx(
              item.id === activeLocation.id ? "active" : "not-active"
            )}
            onClick={() => navigateTo(item)}
          >
            <AppIcon icon={item.icon} className="w-4" alt={item.name} />
            <p>{item.name}</p>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <>
      <div id="window-header">
        <WindowControls target={windowKey} />
        <div className="finder-nav">
          <button type="button" aria-label="Back" disabled={!backTo} onClick={goBack}>
            <ChevronLeft />
          </button>
          <button type="button" aria-label="Forward" disabled={!forwardTo} onClick={goForward}>
            <ChevronRight />
          </button>
        </div>
        <h2>{activeLocation.name}</h2>
        <Search className="icon ml-auto" />
      </div>

      <div className="finder-body">
        <div className="sidebar">
          {renderList("Favorites", Object.values(locations))}
          {renderList("Projects", locations.work.children)}
        </div>

        <div className="finder-main">
          <ul className="content" onClick={(e) => e.target === e.currentTarget && setSelectedId(null)}>
            {items.map((item) => (
              <li
                key={item.id}
                className={clsx(item.id === selectedId && "selected")}
                onClick={() => {
                  setSelectedId(item.id);
                  if (previewing) setQuickLook({ item, windowKey });
                }}
                onDoubleClick={() => {
                  setQuickLook(null);
                  openItem(item);
                }}
              >
                <AppIcon
                  icon={item.icon}
                  alt={item.name}
                  className={clsx(item.kind === "link" && "link-chip")}
                />
                <p>{item.name}</p>
              </li>
            ))}
          </ul>

          <p className="finder-status">
            {selected ? (
              <>
                <b>{selected.name}</b> selected · double-click to open · Space to preview
              </>
            ) : (
              `${items.length} item${items.length === 1 ? "" : "s"}`
            )}
          </p>
        </div>
      </div>
    </>
  );
};

const FinderWindows = FINDER_KEYS.map((key) => {
  const Bound = (props) => <Finder {...props} windowKey={key} />;
  Bound.displayName = `Finder(${key})`;
  return WindowWrapper(Bound, key, { min: { w: 520, h: 320 } });
});

export default FinderWindows;
