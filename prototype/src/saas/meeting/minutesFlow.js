import { supabase } from "../supabase.js";

// ---------- helpers shared by the meeting page, the summary tab and the minutes tab ----------

export const MIN_LINES = 3;
export const MIN_WORDS = 30;

// Is there enough said to be worth an AI summary? (stops a 2-second test recording from using the allowance)
export function enoughToSummarize(lines) {
  if (!Array.isArray(lines) || lines.length < MIN_LINES) return false;
  const words = lines.reduce((n, l) => n + String(l.english || l.original || "").trim().split(/\s+/).filter(Boolean).length, 0);
  return words >= MIN_WORDS;
}

// Reads the "ACTION ITEMS" section of the minutes text, so that what is added to Follow-ups is what the reviewer approved
// (not what the AI first wrote). Understands "- task | Owner: name | Due: date" and plain "- task" lines.
export function parseActionItems(text) {
  const out = [];
  let inside = false;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (/^action items?\s*:?\s*$/i.test(line)) { inside = true; continue; }
    if (!inside) continue;
    if (!line) { if (out.length) break; else continue; }       // a blank line after the list ends the section
    if (/^[A-Z][A-Z \-/&]{3,}:?$/.test(line)) break;           // the next heading in capitals
    const m = line.match(/^[-•*]\s*(.+)$/);
    if (!m) { if (/^[A-Za-z][\w ]{1,30}:$/.test(line)) break; continue; }
    const parts = m[1].split(/\s*\|\s*/);
    const item = parts[0].trim();
    if (!item) continue;
    let owner = "", due = "";
    for (const p of parts.slice(1)) {
      const o = p.match(/^owner\s*:\s*(.+)$/i); if (o) owner = o[1].trim();
      const d = p.match(/^due\s*:\s*(.+)$/i); if (d) due = d[1].trim();
    }
    out.push({ item: item.slice(0, 300), owner, due });
  }
  return out.slice(0, 30);
}

// Adds action items to Follow-ups. The title the database will hold is compared, so doing it twice adds nothing the second time.
export async function addActionItems(orgId, meetingId, items, source = "ai") {
  const have = await supabase.from("action_items").select("title").eq("meeting_id", meetingId);
  if (have.error) throw have.error;
  const known = new Set((have.data || []).map((x) => x.title.trim().toLowerCase()));
  const fresh = [];
  for (const a of items || []) {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(a.due || "");
    const title = a.due && !iso ? `${a.item} (due: ${a.due})` : a.item;
    const key = title.trim().toLowerCase();
    if (!title.trim() || known.has(key)) continue;
    known.add(key);
    fresh.push({ org_id: orgId, meeting_id: meetingId, title, owner_name: a.owner || null, due_date: iso ? a.due : null, source });
  }
  if (!fresh.length) return 0;
  const { error } = await supabase.from("action_items").insert(fresh);
  if (error) throw error;
  return fresh.length;
}

export const MINUTES_COLS = "minutes, minutes_updated_at, minutes_status, minutes_source, minutes_approved_by_name, minutes_approved_at";
export const toMinutes = (r) => ({
  text: r?.minutes || "", at: r?.minutes_updated_at || null,
  status: r?.minutes_status || (r?.minutes?.trim() ? "draft" : "none"),   // an older database has no status column: treat any text as a draft
  source: r?.minutes_source || null, approvedBy: r?.minutes_approved_by_name || null, approvedAt: r?.minutes_approved_at || null,
});
export const EMPTY_MINUTES = toMinutes(null);

// Saves the minutes text (update first, insert if the meeting has no record yet) and returns the stored state.
export async function saveMinutesText({ orgId, meetingId, text, source }) {
  const cols = "minutes_updated_at, minutes_status, minutes_source";
  const patch = source ? { minutes: text, minutes_source: source } : { minutes: text };
  const upd = await supabase.from("meeting_records").update(patch).eq("meeting_id", meetingId).select(cols);
  if (upd.error) throw upd.error;
  let row = upd.data?.[0];
  if (!row) {
    const ins = await supabase.from("meeting_records").insert({ meeting_id: meetingId, org_id: orgId, ...patch }).select(cols);
    if (ins.error) throw ins.error;
    row = ins.data?.[0];
  }
  return { at: row?.minutes_updated_at || new Date().toISOString(), status: row?.minutes_status || (text.trim() ? "draft" : "none"), source: row?.minutes_source || source || null };
}

// Approve or reopen: runs inside the database, which checks who is allowed and that the reviewer saw the latest text.
export async function reviewMinutes(meetingId, action, seenAt = null) {
  const { data, error } = await supabase.rpc("review_minutes", { p_meeting: meetingId, p_action: action, p_seen_at: seenAt });
  if (error) throw error;
  return toMinutes(data);
}
