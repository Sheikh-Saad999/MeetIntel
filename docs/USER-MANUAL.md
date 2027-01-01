# MeetIntel: user manual

## First time
1. **Sign up** with an email and password.
2. **Create your company**: name, sector, details and logo, choose a plan, and confirm your departments (a template for your sector is suggested).
3. The **Overview** page shows a *Getting started* checklist. Each step ticks itself when you complete it.

## Everyday use
- **Meetings**: schedule a meeting (title, department, date and time, mode, chair). Open it to reach its *meeting room*.
- **Agenda**: add agenda items to a meeting. Each item goes through your approval chain.
- **Approvals**: the person for the current stage approves or rejects. Every decision is time-stamped. The pipeline chart shows where items wait longest.
- **Meeting room** tabs:
  - *Transcript*: start live transcription (speak English, Urdu or Roman Urdu), or paste notes.
  - *AI summary*: generate the overview, decisions, action items, concerns and tone; add action items to Follow-ups.
  - *Minutes*: the AI drafts the minutes when the meeting ends, a person reviews and approves them (see below); copy or print them.
  - *Files*: drop Word, Excel, PDF, CSV, text or image files. The AI reads each one.
  - *Video call*: start a call and share the invite link; everyone's voice is transcribed under their name.
- **Follow-ups**: every action item with owner, due date and status. Click a status to move it forward.
- **Archive**: search all meetings, decisions, documents and follow-ups, in any word order.
- **Decision support**: describe a proposal and see precedents and conflicts before you submit it.
- **Ask AI**: ask anything about past meetings, minutes and files, in English or Roman Urdu. The ✨ button at the bottom right works on every page.
- **Members**: create invite links; assign who approves at which stage.
- **Settings**: plan and usage, departments, approval chain, company profile.

## Minutes: the AI drafts, a person approves
1. **Finish the meeting.** Stop the recording or the video call (or press **✓ Finish meeting**). The transcript is saved, then the AI writes the summary and a draft of the minutes by itself. A very short recording is skipped so that no AI request is wasted, and minutes that a person already wrote are never overwritten.
2. **Review.** The Minutes tab shows an **AI draft** banner. Read it and correct anything that is wrong. You can also regenerate it.
3. **Approve.** An admin, or the person who scheduled the meeting, presses **Approve minutes**. Optionally the action items in the approved text are added to Follow-ups. The minutes are now the **official record** and are locked; the approver's name and time are stored.
4. **Reopen** (admin or the approver) if a correction is needed; the minutes become a draft again. The history under the minutes lists every approval and reopening.
- Awaiting minutes show on the Overview ("Needs your attention") and as a chip on the Meetings list.
- If two people edit at once, approving is refused until the approver reloads and reads the latest text.

## Reminders and admins
- **Minutes missing:** a meeting that has ended (two hours after its start time, not cancelled, within the last 30 days) with no minutes shows a red *Minutes missing* chip on the Meetings list, a line under "Needs your attention" on the Overview (for admins and for the person who scheduled it), and a red banner on the meeting with a **Finish meeting** button.
- **Several admins:** on the Members page an admin can press **Make admin** or **Remove admin**. A company can have up to 5 admins and always keeps at least one. Admins can approve minutes, invite people, schedule and cancel meetings, and manage members.

## E-mail to everyone, in one click
- **Approved minutes:** once minutes are approved, the admin or the person who scheduled the meeting presses **E-mail the approved minutes to everyone**. One message goes to every member, with the approver's name. Draft minutes can never be e-mailed.
- **Meeting notice:** on an upcoming meeting, **✉ E-mail invite** sends the date, time, mode and chair with a link that opens that meeting. Choose **Everyone** or **One person** (any member of your company).
- **Invitations:** Members → *Invite people by e-mail*: paste up to 10 addresses and press **Send**. Each person gets their own one-time link; failed addresses are listed.
- Each message can carry a short note. Replies go to the person who pressed the button. A company can send up to 200 e-mails per day.
- **Setup (admin, once, free):** Settings → *E-mail notifications* shows the steps: a Gmail account with an App password, saved in Vercel as `GMAIL_USER` and `GMAIL_APP_PASSWORD`. *Send me a test e-mail* checks it.

## Agenda files and follow-ups per meeting (v29)
- A meeting has no "mode" any more: every meeting is run online. Nothing to choose when scheduling.
- **Agenda → Attach files:** add PDF, Word, Excel, CSV, text or image files to an agenda item before you submit it. They belong to that item and that meeting, the AI reads them, and **Ask AI** can answer from them later. The Files tab of the meeting shows them too.
- **Follow-ups → Meeting:** pick one meeting to see only its follow-ups. In a meeting, **☑ Follow-ups** opens the list already filtered. Follow-ups are created automatically when minutes are approved (AI drafts them from the meeting) and can be edited by a person.

## Reminders, removing people, forgotten passwords (v30)
- **Reminders:** on the Overview, when meetings ended without minutes or drafts wait for approval, an admin sees **Send reminders**. One e-mail goes to each person who owes something (the person who scheduled the meeting; admins for drafts), listing their meetings with a link. Nothing is sent automatically; the admin decides when.
- **Remove a member:** Members → **Remove** next to a person (admins only, not yourself). They lose access at once; their meetings and follow-ups stay; they can be invited again.
- **Forgot your password:** Log in → **Forgot your password?** → enter your e-mail → open the link we send → choose a new password. (In Supabase: Authentication → URL Configuration → Site URL must be your site address.)
- **Ask AI** now also knows follow-ups and approved minutes, so "which follow-ups are still pending?" works.
- **If the AI is busy** (live transcription or video call), the app tries again by itself, keeps any speech it could not write down, and offers **Try again now**.
- Department-level permissions are not built yet (roles are Admin and Member, plus the approver stage).

## Changing the sector (v32)
Settings → Company profile → **Sector** → pick a sector → **Change sector** (admins only). Only the label changes; your departments, approval chain and meetings stay as they are.

## Look (v31)
The first page now has a light 3D picture: meeting cards floating over a sound wave that leans as you move the mouse. On the Overview, the three summary cards lean slightly when you hover. Both stop on devices set to reduce motion, and on touch screens.

## Direct link to a meeting
Every meeting has its own address. Press **🔗 Copy link** inside the meeting (or in the Meetings list) and paste it in WhatsApp or anywhere. The person logs in and lands on that meeting. Only members of your company can open it.

## The first page
A visitor first sees the MeetIntel home page: a short animated walkthrough of one meeting from start to finish, the features, and the plans. **Get started free** opens sign-up, **Log in** opens the login form. People with an invite link or a meeting link go straight to the form. The older demo screens are no longer shown; the workspace itself is the product.

## Plans and pricing
Open **Plans and billing**. Free ($0): 3 departments, 5 members, 20 AI actions and 60 transcription minutes a month. Pro ($49 a month, about PKR 13,700; $490 a year, 2 months free): 10 departments, 25 members, 500 AI actions, 1,200 minutes. Enterprise (from $199 a month, custom quote): unlimited departments and members, custom limits, onboarding. To upgrade an admin chooses a plan, reviews the order (dollars and rupees), and confirms. **Payment is a demo**: nothing is charged and the plan switches on directly; the live product will take payment first (bank transfer or invoice, JazzCash or Easypaisa, later cards).

## Good to know
- The AI only uses your company's own records and always shows its sources.
- Do not upload confidential documents while the AI runs on a free-tier key.
- Old `.doc` and `.xls` files must be saved as `.docx` / `.xlsx` first. The limit is 10 MB per file.
