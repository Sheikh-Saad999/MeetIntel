# MeetIntel: architecture

MeetIntel is a multi-tenant cloud service for managing meetings with AI. Many companies use the same application, and each company can only ever see its own data.

## The layers

| Layer | What it is | What it does |
|---|---|---|
| Web app | React + Vite + Tailwind (runs in the browser) | All screens: meetings, agenda, approvals, follow-ups, archive, AI |
| Hosting and functions | Vercel (static site + 11 serverless functions) | Serves the app; runs the AI operations in `/api/workspace-ai` |
| Login | Supabase Auth (email + password) | Sign up, log in, invite members |
| Database | Supabase Postgres (Mumbai) with Row Level Security | Stores every company's data; the database itself enforces who may see what |
| File storage | Supabase Storage (private bucket) | Uploaded Word, Excel, PDF and image files, one folder per company |
| AI | Google Gemini API | Transcription (English + Roman Urdu), summaries, document reading, question answering |
| Video | LiveKit Cloud | Video calls with an invite link; each participant's audio is transcribed separately |

## Why one company cannot see another's data

Every table has an `org_id` column. Row Level Security policies in Postgres allow a signed-in user to read or write a row only if they are a member of that row's company. The server functions that call the AI read the database **with the user's own login token**, never a master key, so even a bug in server code cannot cross company boundaries. Uploaded files live in `documents/<company-id>/…` and storage policies apply the same rule.

## Plans and limits

Free, Pro and Enterprise plans limit departments, members, AI actions per month and live-transcription minutes. The limits are enforced inside the database (`consume_ai`, department trigger), not only in the interface. Payment is simulated.

## AI operations (`/api/workspace-ai`)

| Operation | Input | Output |
|---|---|---|
| `transcribe` | one audio segment | speaker-labelled lines in Roman Urdu and English |
| `summarize` | a meeting | overview, key points, decisions, action items, concerns, tone |
| `index-document` | an uploaded file | extracted text and a short summary |
| `ask` | a question (optionally one meeting) | an answer with citations to real meetings and files |
| `decision-support` | a proposal | precedents, conflicts, risks and a recommended route |

All of them use only the company's own records, cite their sources, and refuse to cite anything that is not in the records they were given.

## Data model (main tables)

`organizations`, `memberships`, `departments`, `approval_stages`, `meetings`, `agenda_items`, `approval_decisions`, `meeting_records` (transcript, AI summary, formal minutes), `documents`, `action_items`, `invites`, `ai_usage`, `plans`, `sectors`.


## Minutes review (schema part 5, `schema_version()` = 5)
- `meeting_records` gains `minutes_status` (`none` / `draft` / `approved`), `minutes_source` (`ai` / `manual`), `minutes_approved_by`, `minutes_approved_by_name`, `minutes_approved_at`. The browser has **no column grant** for the status or approval fields; a trigger sets the status when the text changes, and only `review_minutes()` (SECURITY DEFINER) can approve or reopen.
- `review_minutes(meeting, 'approve' | 'reopen', seen_at)`: approve needs an admin or the meeting's creator, and the caller passes the version they read (`seen_at`), so text edited by someone else meanwhile cannot be approved unseen. Reopen needs an admin or the approver. Every action is written to `minutes_events` (read-only for members).
- Approved text is locked by the trigger: editing it raises an error until it is reopened.
- Flow in the browser (`MeetingRoom.jsx`): when a recording or call ends and the last segment is transcribed, the transcript is saved and `prepareMinutes()` runs: AI summary (one AI action) then the minutes text (`minutesText`). Automatic runs are skipped for transcripts under 3 lines or 30 words and when a person has already written minutes. Nothing is approved automatically.

## Admin roles (schema part 6, `schema_version()` = 6)
- `set_member_role(org, user, 'admin' | 'member')` (SECURITY DEFINER, admins only). Members cannot change their own role (no update grant on `memberships`). It locks the admin rows, refuses to remove the last admin, and caps a company at 5 admins.
- "Minutes missing" is computed in the browser (`meeting/minutesStatus.js`): a scheduled meeting that started more than 2 hours ago, within 30 days, with no minutes record. On an older database (no status column) nothing is flagged.

## E-mail (schema part 7, `schema_version()` = 7)
- `POST /api/workspace-ai?op=email` (kinds `minutes`, `meeting`, `invites`, `test`) and `op=email-status`, inside the existing dispatcher (Vercel Hobby allows 12 functions). Mail goes out through Gmail SMTP (`nodemailer`), configured by `GMAIL_USER` and `GMAIL_APP_PASSWORD`; optional `APP_URL` sets the link in the mails.
- Safety: the server uses the caller's own token. Minutes and notices go only to the company's members (one BCC message); minutes must be approved; invitations are admin-only, 10 per request, each with its own code from `create_invite`. `log_email()` (SECURITY DEFINER) decides who may send, records every send in `email_log` and refuses more than 200 recipients per company per rolling 24 hours.
- Pricing page (`Billing.jsx`) reads limits and USD prices from the `plans` table; rupee amounts use a fixed display rate. Plan changes use `change_plan` (payment is simulated).

## v28: meeting links, e-mail to one person, home page
- Meeting address: `https://<app>/#/meeting/<id>`. `Workspace.jsx` reads it at start and on `hashchange` and keeps the address bar in step with the page. The hash survives login. E-mails link to it.
- `op=email` accepts `to` (one e-mail) for `minutes` and `meeting`; the server accepts it only if the address belongs to a member of that company, then sends one normal message instead of the BCC group message. The same `log_email` rules apply.
- `Landing.jsx` is the public home page (no data calls). Motion is CSS only and disabled under `prefers-reduced-motion`. `SaaSRoot.jsx` shows it before `Auth`; invite and meeting links skip it.

## v29
- `meeting/fileUpload.js`: one place for allowed types, size limit and storing a document (storage object + `documents` row with optional `agenda_item_id`). Used by the meeting Files tab and the Agenda page; the Agenda page then calls `index-document` so the AI can answer from the file.
- Meeting mode removed from the UI and from e-mails (column `meetings.mode` kept, new rows get `Online`).
- Follow-ups page filters by `meeting_id`; `MeetingRoom` opens it pre-filtered via `goTo("followups", meetingId)`.

## v30 (schema part 8, `schema_version()` = 8)
- `remove_member(p_org, p_user)`: admin only, never yourself, deletes the membership row only (the auth account stays; the person can join another company). `email_log.kind` also allows `reminders`; `log_email` treats it as admin-only.
- `op=email` kind `reminders`: finds this company's past meetings (2 hours to 30 days old, still scheduled) without minutes or with draft minutes, groups them per person and sends one e-mail each (max 20 people), through `log_email`. No cron job: it runs only when an admin presses the button (the server never holds a service key).
- Password reset: `supabase.auth.resetPasswordForEmail` and, on return (`type=recovery`), the `SetPassword` screen calls `updateUser`.
- `callGemini`: each model gets only part of the time budget so a hanging model cannot use it all; a second pass retries a busy service; unknown failures say "code NNN". `ask.js` adds follow-ups and approved minutes to the context.
- Live transcription and the video call retry busy (5xx/429) answers, keep audio that failed, and catch up automatically once a later piece succeeds.

## v31 (look and feel only; no database change, schema stays at 8)
- `HeroScene.jsx`: landing-page 3D scene made with CSS 3D transforms only (no WebGL, no library). Three cards and a badge sit at different depths over a maroon-to-gold sound wave; the stage leans toward the mouse (pointer events, `requestAnimationFrame`), animations pause when the scene is off-screen, and touch devices and `prefers-reduced-motion` get a still version.
- `icons.jsx`: one set of line icons (`Ico`, `IcoText`, `FileIco`) replaces every emoji in the signed-in screens; the sidebar has an icon per page.
- `useTilt.js` + `Card tilt`: a 5-degree mouse-only lean, used on the three Overview summary cards only.
- `Card` now has a crisp 1px warm border instead of a soft shadow.

## v32 (schema part 9, `schema_version()` = 9)
- `change_sector(p_org, p_sector_id)`: admin only, the sector must exist, and only `organizations.sector_id` changes (departments, approval chain, meetings and minutes are untouched). The app cannot update `sector_id` directly; it only goes through this function.
- Settings, Company profile card: a Sector dropdown with a **Change sector** button (admins). Members see the sector but cannot change it.
