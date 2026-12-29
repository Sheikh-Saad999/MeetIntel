// A meeting has no end time, so it counts as over a little after it was meant to start.
export const GRACE_MS = 2 * 3600e3;
export const WINDOW_MS = 30 * 864e5;   // older meetings are not nagged about

// Past meetings (not cancelled) that still have no minutes at all. `statusById` maps meeting id -> minutes status
// for the meetings that have some (draft or approved); pass null when the database cannot say (older schema), so nothing is flagged by mistake.
export function missingMinutes(meetings, statusById, now = Date.now()) {
  if (!statusById) return [];
  return (meetings || []).filter((m) => {
    const t = Date.parse(m.scheduled_at);
    return m.status === "scheduled" && t < now - GRACE_MS && t > now - WINDOW_MS && !statusById[m.id];
  });
}
export const isOver = (m, now = Date.now()) => m.status === "scheduled" && Date.parse(m.scheduled_at) < now - GRACE_MS;
