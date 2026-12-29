import React, { useState } from "react";
import { supabase } from "./supabase.js";
import { useWorkspace } from "./context.jsx";
import { useAiUsage } from "./aiClient.js";
import { Card, Button, Chip, useToast, UsageMeter, limitText, NAVY, GOLD } from "./ui.jsx";

// ---- pricing display (the limits and USD prices come from the plans table in the database) ----
const PKR_PER_USD = 280;                               // approximate, for display only
const YEARLY_MONTHS = 10;                              // pay for 10 months, get 12
const pkr = (usd) => `≈ PKR ${(Math.round((usd * PKR_PER_USD) / 100) * 100).toLocaleString("en-US")}`;
const usd = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
const GREEN = "#2E7D5B";

const COMMON = ["Meetings, agenda, approvals and follow-ups", "AI summary and minutes, reviewed by a person", "Ask AI across your own meetings and files", "Video meetings with live transcript", "One-click e-mail to your whole team"];
const EXTRA = {
  free: [],
  pro: ["Priority e-mail support"],
  enterprise: ["Onboarding and training for your team", "A dedicated support contact"],
};
const TAGLINE = { free: "Try it with a small team", pro: "For a growing organization", enterprise: "For large institutions and groups" };

const STEPS = [
  ["Choose a plan", "Pick monthly or yearly. Yearly gives 2 months free."],
  ["Review the order", "You see the exact amount, in dollars and rupees, before anything happens."],
  ["Pay", "Bank transfer or invoice, JazzCash or Easypaisa. Card payments are coming next."],
  ["It switches on", "Your plan upgrades at once, your data stays as it is, and the invoice is e-mailed."],
];
const FAQ = [
  ["Can I cancel or change my plan?", "Yes. An admin can move to another plan at any time. Your meetings, minutes and files are kept. When you move to a smaller plan, its limits apply from then on."],
  ["What happens if we use up the AI actions?", "Everything else keeps working. AI actions (summaries, Ask AI, reading files) pause until the next month, or until you upgrade. Your usage is always shown at the top of this page."],
  ["What counts as one AI action?", "One summary, one question to Ask AI, one decision-support request or one file read counts as one action. Live transcription is counted in minutes."],
  ["Who can change the plan?", "Only company admins. Members can see the plans and the usage."],
  ["Is my data private?", "Each company's data is separated in the database, and only its members can open it. See the privacy notes in the user manual."],
];

function planFeatures(p) {
  const f = [];
  f.push(p.max_departments == null ? "Unlimited departments" : `Up to ${p.max_departments} departments`);
  f.push(p.max_members == null ? "Unlimited members" : `Up to ${p.max_members} members`);
  f.push(p.ai_queries_per_month == null ? "Custom AI actions" : `${p.ai_queries_per_month.toLocaleString("en-US")} AI actions per month`);
  f.push(p.transcribe_minutes_per_month == null ? "Custom live transcription" : `${p.transcribe_minutes_per_month.toLocaleString("en-US")} minutes of live transcription per month`);
  return f;
}

export default function Billing() {
  const { org, isAdmin, plan, plans, memberCount, departments, reloadOrg } = useWorkspace();
  const { notify, fail } = useToast();
  const { usage, reload: reloadUsage } = useAiUsage(org.id);
  const [yearly, setYearly] = useState(false);
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);

  const target = plans.find((p) => p.id === choice);
  const price = (p) => Number(p.price_usd_month || 0);
  const perMonth = (p) => (yearly ? (price(p) * YEARLY_MONTHS) / 12 : price(p));
  const due = (p) => (yearly ? price(p) * YEARLY_MONTHS : price(p));
  const upgrading = target && price(target) > price(plan || { price_usd_month: 0 });
  const pct = usage && !usage.unavailable && usage.queries_limit ? Math.round((usage.queries_used / usage.queries_limit) * 100) : null;
  const pro = plans.find((p) => p.id === "pro");

  const activate = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("change_plan", { p_org: org.id, p_plan_id: target.id });
    setBusy(false);
    if (error) return fail(error);
    await reloadOrg();
    await reloadUsage();            // the limits changed, so the meters must too
    setChoice(null);
    notify(`You are now on the ${target.name} plan. (Demo: no payment was taken.)`);
  };

  return (
    <>
      <h1 className="font-serif text-2xl mb-1" style={{ color: NAVY }}>Plans and billing</h1>
      <p className="text-sm text-slate-500 mb-5">Start free. Upgrade when your team grows. You always see the price before you pay.</p>

      <Card title={`You are on the ${plan?.name || ""} plan`} className="mb-5">
        <div className="grid md:grid-cols-2 gap-5">
          <div className="text-sm text-slate-600 space-y-1">
            <div>Departments: <b>{departments.length}</b> / {limitText(plan?.max_departments)}</div>
            <div>Members: <b>{memberCount ?? "…"}</b> / {limitText(plan?.max_members)}</div>
            {plan?.id === "free" && pro && <div className="text-xs mt-2 rounded-lg px-3 py-2" style={{ background: "#FFF8E5", color: "#6B4A42" }}>Pro gives you {Math.round(pro.ai_queries_per_month / plan.ai_queries_per_month)}× the AI actions and {pro.max_members} members, from {usd(perMonth(pro))} a month.</div>}
          </div>
          <div><UsageMeter usage={usage} showMinutes /></div>
        </div>
        {pct != null && pct >= 80 && plan?.id !== "enterprise" && (
          <div className="mt-4 rounded-lg px-3 py-2 text-sm flex items-center gap-3 flex-wrap" style={{ background: "#FBE9E7", color: "#B23A2E" }} role="status">
            <span>You have used {pct}% of this month's AI actions.</span>
            <a href="#plans" className="underline font-semibold">Compare plans</a>
          </div>
        )}
      </Card>

      <div id="plans" className="flex items-center justify-center gap-3 mb-4">
        <span className="text-sm" style={{ color: yearly ? "#94A3B8" : NAVY, fontWeight: yearly ? 400 : 600 }}>Monthly</span>
        <button role="switch" aria-checked={yearly} aria-label="Bill yearly" onClick={() => setYearly(!yearly)} className="relative w-12 h-6 rounded-full transition-colors" style={{ background: yearly ? NAVY : "#CBD5E1" }}>
          <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all" style={{ left: yearly ? "1.5rem" : "0.125rem" }} />
        </button>
        <span className="text-sm" style={{ color: yearly ? NAVY : "#94A3B8", fontWeight: yearly ? 600 : 400 }}>Yearly</span>
        <Chip tone="gold">2 months free</Chip>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        {plans.map((p) => {
          const current = p.id === org.plan_id, popular = p.id === "pro", free = price(p) === 0, ent = p.id === "enterprise";
          return (
            <div key={p.id} className="rounded-2xl bg-white p-5 flex flex-col relative" style={{ border: `2px solid ${popular ? GOLD : current ? NAVY : "#EEE3D3"}`, boxShadow: popular ? "0 6px 24px rgba(201,162,39,.18)" : "none" }} data-plan={p.id}>
              {popular && <span className="absolute -top-3 left-5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style={{ background: GOLD, color: "#fff" }}>Most popular</span>}
              <div className="flex items-center justify-between"><h3 className="font-serif text-xl" style={{ color: NAVY }}>{p.name}</h3>{current && <Chip tone="brand">Current plan</Chip>}</div>
              <p className="text-xs text-slate-500 mt-0.5">{TAGLINE[p.id]}</p>
              <div className="mt-4 min-h-[5.25rem]">
                {free ? <div><span className="text-3xl font-semibold" style={{ color: NAVY }}>$0</span><span className="text-sm text-slate-500"> forever</span></div> : (
                  <div>
                    {ent && <span className="text-sm text-slate-500">from </span>}
                    <span className="text-3xl font-semibold" style={{ color: NAVY }}>{usd(perMonth(p))}</span><span className="text-sm text-slate-500"> / month</span>
                    <div className="text-xs text-slate-500 mt-1">{pkr(perMonth(p))} per month</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{yearly ? `Billed ${usd(due(p))} per year` : "Billed monthly"}{ent ? " · custom quote for larger teams" : ""}</div>
                  </div>
                )}
              </div>
              <ul className="mt-4 space-y-1.5 text-sm text-slate-700 flex-1">
                {planFeatures(p).map((t) => <li key={t} className="flex gap-2"><span style={{ color: GREEN }}>✓</span>{t}</li>)}
                {EXTRA[p.id].map((t) => <li key={t} className="flex gap-2"><span style={{ color: GREEN }}>✓</span>{t}</li>)}
                {COMMON.map((t) => <li key={t} className="flex gap-2 text-slate-500"><span style={{ color: "#94A3B8" }}>✓</span>{t}</li>)}
              </ul>
              <div className="mt-5">
                {current ? <Button kind="soft" className="w-full" disabled>Your current plan</Button> : (
                  <Button kind={popular ? "primary" : "soft"} className="w-full" disabled={!isAdmin} title={isAdmin ? "" : "Only an admin can change the plan"} onClick={() => { setChoice(p.id); setTimeout(() => document.getElementById("order")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50); }}>
                    {price(p) > price(plan || { price_usd_month: 0 }) ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {target && (
        <div id="order" className="mb-6 rounded-2xl bg-white p-6 border-2" style={{ borderColor: NAVY }} role="region" aria-label="Review your order">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="font-serif text-xl" style={{ color: NAVY }}>{upgrading ? `Upgrade to ${target.name}` : `Switch to ${target.name}`}</h2>
              <p className="text-xs text-slate-500 mt-0.5">Review the order, then confirm. Nothing is charged in this demo.</p>
            </div>
            <Chip tone="gold">Demo mode</Chip>
          </div>
          <div className="grid md:grid-cols-2 gap-6 mt-4">
            <div>
              <div className="text-[11px] uppercase tracking-wide text-slate-400 mb-2">Order summary</div>
              <dl className="text-sm space-y-2">
                <div className="flex justify-between"><dt className="text-slate-500">Plan</dt><dd className="font-medium">{target.name}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Billing</dt><dd className="font-medium">{yearly ? "Yearly (2 months free)" : "Monthly"}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Company</dt><dd className="font-medium">{org.name}</dd></div>
                <div className="flex justify-between border-t border-slate-100 pt-2 text-base"><dt className="font-semibold" style={{ color: NAVY }}>Total {yearly ? "per year" : "per month"}</dt><dd className="font-semibold" style={{ color: NAVY }}>{price(target) === 0 ? "$0" : usd(due(target))}</dd></div>
                {price(target) > 0 && <div className="flex justify-between text-xs text-slate-500"><dt>In rupees (approximate)</dt><dd>{pkr(due(target))}</dd></div>}
              </dl>
              {!upgrading && <p className="text-xs text-slate-500 mt-3">Your meetings, minutes and files are kept. The {target.name} limits apply from now on.</p>}
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wide text-slate-400 mb-2">How you will pay</div>
              <ul className="space-y-2 text-sm">
                {[["Bank transfer or invoice", "Available at launch", true], ["JazzCash or Easypaisa", "Available at launch", true], ["Debit or credit card", "Coming next", false]].map(([name, sub, on]) => (
                  <li key={name} className="flex items-center justify-between rounded-lg border px-3 py-2" style={{ borderColor: "#EEE3D3", opacity: on ? 1 : 0.55 }}>
                    <span>{name}</span><span className="text-[11px] text-slate-400">{sub}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-slate-400 mt-2">In the live product you pay first and the plan switches on as soon as the payment is confirmed. In this demo, pressing the button switches it on directly.</p>
            </div>
          </div>
          <div className="flex gap-2 mt-5">
            <Button onClick={activate} disabled={busy}>{busy ? "Working…" : upgrading ? `Activate ${target.name} (demo)` : `Switch to ${target.name}`}</Button>
            <Button kind="soft" onClick={() => setChoice(null)} disabled={busy}>Cancel</Button>
          </div>
        </div>
      )}

      <Card title="How upgrading works" className="mb-6">
        <ol className="grid md:grid-cols-4 gap-4">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <div className="w-7 h-7 rounded-full text-sm font-semibold flex items-center justify-center mb-2" style={{ background: NAVY, color: "#fff" }}>{i + 1}</div>
              <div className="text-sm font-semibold" style={{ color: NAVY }}>{t}</div>
              <div className="text-xs text-slate-500 mt-1">{d}</div>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="Compare plans" className="mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[32rem]">
            <thead>
              <tr className="text-left text-xs text-slate-400"><th className="py-2 font-normal"></th>{plans.map((p) => <th key={p.id} className="py-2 font-semibold" style={{ color: NAVY }}>{p.name}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ["Price per month", (p) => (price(p) === 0 ? "$0" : `${p.id === "enterprise" ? "from " : ""}${usd(perMonth(p))}`)],
                ["Departments", (p) => limitText(p.max_departments)],
                ["Members", (p) => limitText(p.max_members)],
                ["AI actions per month", (p) => (p.ai_queries_per_month == null ? "Custom" : p.ai_queries_per_month.toLocaleString("en-US"))],
                ["Live transcription", (p) => (p.transcribe_minutes_per_month == null ? "Custom" : `${p.transcribe_minutes_per_month.toLocaleString("en-US")} min`)],
                ["All meeting modules", () => "✓"],
                ["Priority support", (p) => (p.id === "free" ? "–" : "✓")],
                ["Onboarding and training", (p) => (p.id === "enterprise" ? "✓" : "–")],
              ].map(([label, f]) => (
                <tr key={label}><td className="py-2.5 text-slate-500">{label}</td>{plans.map((p) => <td key={p.id} className="py-2.5" style={{ color: f(p) === "✓" ? GREEN : undefined }}>{f(p)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-400 mt-3">Prices are in US dollars. Rupee amounts are approximate and use a fixed rate of {PKR_PER_USD} PKR per dollar.</p>
      </Card>

      <Card title="Questions">
        <div className="divide-y divide-slate-100">
          {FAQ.map(([q, a]) => (
            <details key={q} className="py-3 group">
              <summary className="cursor-pointer text-sm font-medium list-none flex items-center justify-between" style={{ color: NAVY }}>{q}<span className="text-slate-400 group-open:rotate-45 transition-transform text-lg leading-none">+</span></summary>
              <p className="text-sm text-slate-600 mt-2">{a}</p>
            </details>
          ))}
        </div>
      </Card>
    </>
  );
}
