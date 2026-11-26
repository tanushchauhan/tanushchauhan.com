import { parentOf } from "../constants/index.js";
import { track } from "./telemetry.js";

export const isLink = (item) => ["fig", "url"].includes(item.fileType) && Boolean(item.href);

/** A folder directly inside Projects is one of the projects, and worth its own event. */
export const trackFolder = (location) => {
  if (!location?.id) return;
  const project = parentOf(location.id)?.id === "work";
  track(project ? "project_open" : "folder_open", location.id);
};

export const openFile = (item, openWindow) => {
  if (isLink(item)) {
    track("link_click", hostOf(item.href), { from: item.id ?? null });
    return window.open(item.href, "_blank", "noopener,noreferrer");
  }
  track("file_open", item.id ?? item.name ?? null, { type: item.fileType });
  openWindow(`${item.fileType}File`, item.data);
};

const hostOf = (href) => {
  try {
    return new URL(href, location.origin).host;
  } catch {
    return null;
  }
};
