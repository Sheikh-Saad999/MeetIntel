// One-click e-mail to everyone in the company: approved minutes, a meeting notice, or invitation links.
//   POST /api/workspace-ai?op=email         { orgId, kind: "minutes" | "meeting" | "invites" | "reminders" | "test", meetingId?, to?, note?, emails?, stage? }
//   (for "minutes" / "meeting", `to` = one member's e-mail address; leave it out to send to every member)
//   POST /api/workspace-ai?op=email-status  { orgId }   -> is sending set up, and how many e-mails are left today
//
// Who may send is decided by the DATABASE (log_email), which also keeps a log and a daily limit. Minutes and notices can only go to
// the company's own members, so this cannot be used to send mail to strangers; invitations are admin-only and limited to 10 at a time.
import { HttpError, op, isUuid } from "./auth.js";
import { sendMail, isConfigured, explainMailError, senderAddress } from "./mailer.js";
import { render } from "./emailTemplate.js";

const MAX_NOTE = 600;
const EMAIL_RE = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/;
const baseUrl = (req) => (process.env.APP_URL || `https://${req.headers?.["x-forwarded-host"] || req.headers?.host || "omadms-repo.vercel.app"}`).replace(/\/$/, "");
const when = (iso) => { try { return new Date(iso).toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Karachi" }) + " (Pakistan time)"; } catch { return String(iso || ""); } };
const NOT_SET_UP = "E-mail is not set up yet. An admin can turn it on in Settings → E-mail notifications.";

async function org(ctx) {
  const o = await ctx.json(`/rest/v1/organizations?select=name&id=eq.${ctx.orgId}`);
  return o?.[0]?.name || "Your company";
}
async function memberEmails(ctx) {
  const rows = await ctx.json(`/rest/v1/memberships?select=email&org_id=eq.${ctx.orgId}`);
  return [...new Set((rows || []).map((r) => String(r.email || "").trim().toLowerCase()).filter((e) => EMAIL_RE.test(e)))];
}
const dbRefusal = async (fn) => {                                   // the database's own words (limits, permissions) reach the person
  try { return await fn(); } catch (e) {
    if (e instanceof HttpError && e.detail) throw new HttpError(e.status === 403 ? 403 : 429, e.detail);
    throw e;
  }
};

export const emailStatus = op(async (ctx, body, res) => {
  if (ctx.role !== "admin") throw new HttpError(403, "Only an admin can see the e-mail settings.");
  let sentToday = 0;
  try {
    const rows = await ctx.json(`/rest/v1/email_log?select=recipients&org_id=eq.${ctx.orgId}&created_at=gte.${encodeURIComponent(new Date(Date.now() - 864e5).toISOString())}`);
    sentToday = (rows || []).reduce((n, r) => n + (r.recipients || 0), 0);
  } catch { /* an older database has no log yet */ }
  return res.status(200).json({ configured: isConfigured(), sender: isConfigured() ? senderAddress() : null, sentToday, dailyLimit: 200 });
});

export default op(async (ctx, body, res, req) => {
  const kind = body.kind;
  if (!["minutes", "meeting", "invites", "reminders", "test"].includes(kind)) throw new HttpError(400, "Unknown kind of e-mail.");
  if (!isConfigured()) throw new HttpError(503, NOT_SET_UP);
  const note = String(body.note || "").trim().slice(0, MAX_NOTE);
  const orgName = await org(ctx);
  const sender = ctx.user.email || "";
  const link = baseUrl(req);

  if (kind === "test") {                                           // lets an admin check the setup: sends only to themselves
    if (ctx.role !== "admin") throw new HttpError(403, "Only an admin can send a test e-mail.");
    if (!EMAIL_RE.test(sender)) throw new HttpError(400, "Your account has no e-mail address.");
    const { html, text } = render({ orgName, heading: "E-mail is working", intro: "This is a test message from MeetIntel. Minutes, meeting notices and invitations will now reach your team in the same way.", button: { label: "Open MeetIntel", url: link } });
    try { await sendMail({ fromName: `${orgName} via MeetIntel`, to: sender, subject: "MeetIntel test e-mail", html, text }); } catch (e) { throw new HttpError(502, explainMailError(e)); }
    return res.status(200).json({ sent: 1, failed: [] });
  }

  if (kind === "reminders") {                                      // an admin nudges the people who still owe minutes (no background job: nothing is sent unless an admin asks)
    if (ctx.role !== "admin") throw new HttpError(403, "Only an admin can send reminders.");
    const now = Date.now(), o = ctx.orgId;
    const enc = (ms) => encodeURIComponent(new Date(ms).toISOString());
    const [meetings, records, people] = await Promise.all([
      ctx.json(`/rest/v1/meetings?select=id,title,scheduled_at,created_by&org_id=eq.${o}&status=eq.scheduled&scheduled_at=gte.${enc(now - 30 * 864e5)}&scheduled_at=lt.${enc(now - 2 * 3600e3)}&order=scheduled_at.desc&limit=100`),
      ctx.json(`/rest/v1/meeting_records?select=meeting_id,minutes_status&org_id=eq.${o}&limit=500`),
      ctx.json(`/rest/v1/memberships?select=user_id,email,role&org_id=eq.${o}`),
    ]);
    const status = new Map((records || []).map((r) => [r.meeting_id, r.minutes_status]));
    const emailOf = new Map((people || []).map((p) => [p.user_id, String(p.email || "").trim().toLowerCase()]));
    const admins = (people || []).filter((p) => p.role === "admin").map((p) => String(p.email || "").trim().toLowerCase());
    const me = sender.toLowerCase();
    const todo = new Map();                                        // e-mail -> { missing: [], drafts: [] }
    const add = (to, key, m) => { if (!EMAIL_RE.test(to) || to === me) return; if (!todo.has(to)) todo.set(to, { missing: [], drafts: [] }); todo.get(to)[key].push(m); };
    for (const m of meetings || []) {
      const st = status.get(m.id);
      const owner = emailOf.get(m.created_by);
      if (!st || st === "none") (owner ? [owner] : admins).forEach((to) => add(to, "missing", m));
      else if (st === "draft") [...new Set([owner, ...admins].filter(Boolean))].forEach((to) => add(to, "drafts", m));
    }
    if (!todo.size) return res.status(200).json({ sent: 0, nothing: true });
    const targets = [...todo.keys()].slice(0, 20);
    await dbRefusal(() => ctx.rpc("log_email", { p_org: o, p_kind: "reminders", p_count: targets.length, p_meeting: null }));
    const day = (iso) => String(iso || "").slice(0, 10);
    let count = 0; const failed = [];
    for (const to of targets) {
      const t = todo.get(to);
      const first = t.missing[0] || t.drafts[0];
      const { html, text } = render({
        orgName, heading: "Meeting minutes need your attention",
        intro: "These meetings still need minutes. Open each one, check the AI draft, and approve it.",
        rows: [...t.missing.map((m) => ["Minutes missing", `${m.title} (${day(m.scheduled_at)})`]), ...t.drafts.map((m) => ["Waiting for approval", `${m.title} (${day(m.scheduled_at)})`])],
        note, button: { label: "Open the meeting", url: `${link}/#/meeting/${first.id}` },
        footer: `An admin of ${orgName} sent this reminder from MeetIntel.`,
      });
      try { await sendMail({ fromName: `${orgName} via MeetIntel`, to, subject: "Reminder: meeting minutes need your attention", html, text, replyTo: sender || undefined }); count++; }
      catch (e) { failed.push({ email: to, reason: explainMailError(e) }); }
    }
    return res.status(200).json({ sent: count, failed });
  }

  if (kind === "invites") {
    if (ctx.role !== "admin") throw new HttpError(403, "Only an admin can e-mail invitations.");
    const wanted = [...new Set((Array.isArray(body.emails) ? body.emails : []).map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
    if (!wanted.length) throw new HttpError(400, "Add at least one e-mail address.");
    if (wanted.length > 10) throw new HttpError(400, "You can invite up to 10 people at a time.");
    const bad = wanted.filter((e) => !EMAIL_RE.test(e));
    if (bad.length) throw new HttpError(400, `This does not look like an e-mail address: ${bad[0]}`);
    const stage = body.stage ? Number(body.stage) : null;
    await dbRefusal(() => ctx.rpc("log_email", { p_org: ctx.orgId, p_kind: "invites", p_count: wanted.length, p_meeting: null }));
    const sent = [], failed = [];
    for (let i = 0; i < wanted.length; i += 4) {
      await Promise.all(wanted.slice(i, i + 4).map(async (to) => {
        try {
          const code = await ctx.rpc("create_invite", { p_org: ctx.orgId, p_stage: stage });
          const { html, text } = render({
            orgName, heading: `You are invited to join ${orgName}`,
            intro: `${sender || "A colleague"} invited you to ${orgName}'s meeting workspace: agendas, approvals, AI meeting minutes and follow-ups in one place. The link works once and expires in 7 days.`,
            note, button: { label: "Accept the invitation", url: `${link}/?invite=${code}` },
            footer: "You received this because an admin entered your e-mail address. If you were not expecting it, you can ignore this message.",
          });
          await sendMail({ fromName: `${orgName} via MeetIntel`, to, subject: `${orgName} invited you to join their meeting workspace`, html, text, replyTo: sender || undefined });
          sent.push(to);
        } catch (e) {
          failed.push({ email: to, reason: e instanceof HttpError ? (e.detail || e.message) : explainMailError(e) });
        }
      }));
    }
    return res.status(200).json({ sent: sent.length, failed });
  }

  // minutes / meeting: both go to every member of this company, in one message
  if (!isUuid(body.meetingId)) throw new HttpError(400, "A valid meeting is required.");
  const m = (await ctx.json(`/rest/v1/meetings?select=title,scheduled_at,chair,status,department_id&id=eq.${body.meetingId}`))?.[0];
  if (!m) throw new HttpError(404, "That meeting could not be found.");
  let dept = "";
  if (m.department_id) dept = (await ctx.json(`/rest/v1/departments?select=name&id=eq.${m.department_id}`))?.[0]?.name || "";
  const meetingUrl = `${link}/#/meeting/${body.meetingId}`;      // opens this very meeting after login
  let mail;
  if (kind === "minutes") {
    const r = (await ctx.json(`/rest/v1/meeting_records?select=minutes,minutes_status,minutes_approved_by_name,minutes_approved_at&meeting_id=eq.${body.meetingId}`))?.[0];
    if (!r || r.minutes_status !== "approved") throw new HttpError(409, "Only approved minutes can be e-mailed. Approve them first.");
    mail = render({
      orgName, heading: `Minutes: ${m.title}`,
      intro: "The minutes of this meeting have been reviewed and approved. They are the official record.",
      note, rows: [["Meeting", m.title], ["Date", when(m.scheduled_at)], ["Chair", m.chair], ["Department", dept], ["Approved by", r.minutes_approved_by_name]],
      body: String(r.minutes || "").slice(0, 20000), button: { label: "Open the meeting", url: meetingUrl },
    });
    mail.subject = `Minutes: ${m.title}`;
  } else {
    if (m.status === "cancelled") throw new HttpError(409, "This meeting is cancelled.");
    mail = render({
      orgName, heading: m.title, intro: `${sender || "A colleague"} invites you to this meeting.`,
      note, rows: [["Date", when(m.scheduled_at)], ["Chair", m.chair], ["Department", dept]], button: { label: "Open the meeting", url: meetingUrl },
    });
    mail.subject = `Meeting: ${m.title}`;
  }
  let to = await memberEmails(ctx);
  const one = body.to ? String(body.to).trim().toLowerCase() : "";
  if (one) {                                                         // a single person: must be a member of THIS company
    if (!to.includes(one)) throw new HttpError(400, "That person is not a member of this company.");
    to = [one];
  }
  if (!to.length) throw new HttpError(400, "There is nobody to send this to.");
  if (to.length > 100) throw new HttpError(400, "This company has too many members for one message (100 at most).");
  await dbRefusal(() => ctx.rpc("log_email", { p_org: ctx.orgId, p_kind: kind, p_count: to.length, p_meeting: body.meetingId }));
  try {
    await sendMail(one
      ? { fromName: `${orgName} via MeetIntel`, to: one, subject: mail.subject, html: mail.html, text: mail.text, replyTo: sender || undefined }
      : { fromName: `${orgName} via MeetIntel`, to: senderAddress(), bcc: to, subject: mail.subject, html: mail.html, text: mail.text, replyTo: sender || undefined });
  } catch (e) {
    throw new HttpError(502, explainMailError(e));
  }
  return res.status(200).json({ sent: to.length, failed: [], to: one || null });
});
