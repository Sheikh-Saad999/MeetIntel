import { supabase } from "../supabase.js";

// Shared by the meeting's Files tab and the Agenda page, so a file is stored, listed and read by the AI the same way everywhere.
export const MAX_BYTES = 10 * 1024 * 1024;
export const TYPES = {
  pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", csv: "text/csv", txt: "text/plain",
  md: "text/markdown", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
};
export const ACCEPT = ".pdf,.docx,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg";
export const ext = (name) => String(name).toLowerCase().split(".").pop();
export const fmtSize = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Returns an error sentence when the file cannot be accepted, otherwise null. */
export function fileProblem(file) {
  if (!TYPES[ext(file.name)]) return `“${file.name}”: this file type is not supported. Use PDF, Word (.docx), Excel (.xlsx), CSV, text or an image. (Old .doc and .xls files: save them as .docx / .xlsx first.)`;
  if (file.size > MAX_BYTES) return `“${file.name}” is larger than 10 MB.`;
  return null;
}

/** Stores the file and its row. Throws an Error with a readable message. Returns the new document id. */
export async function storeDocument({ orgId, meetingId, agendaItemId = null, file }) {
  const safe = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 80);
  const path = `${orgId}/${crypto.randomUUID()}-${safe}`;
  const up = await supabase.storage.from("documents").upload(path, file, { contentType: TYPES[ext(file.name)], upsert: false });
  if (up.error) throw new Error(up.error.message);
  const ins = await supabase.from("documents").insert({ org_id: orgId, meeting_id: meetingId, agenda_item_id: agendaItemId, name: file.name, mime_type: TYPES[ext(file.name)], size_bytes: file.size, storage_path: path }).select("id").single();
  if (ins.error) { await supabase.storage.from("documents").remove([path]); throw new Error(ins.error.message); }
  return ins.data.id;
}
