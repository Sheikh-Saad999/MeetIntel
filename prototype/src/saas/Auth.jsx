import React, { useState } from "react";
import { supabase } from "./supabase.js";
import { NAVY, GOLD, Field, Button, ErrorBox, inputCls } from "./ui.jsx";

const POINTS = [
  "Schedule meetings and build agendas",
  "Multi-level approvals with time-stamped audit trail",
  "AI transcription, minutes and decision support",
  "Set up for your own sector, departments and branding",
];

export default function Auth({ invited = false, initialMode = "signup", onBack }) {
  const [mode, setMode] = useState(initialMode); // signup | login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const sendReset = async (e) => {
    e.preventDefault();
    setError(""); setNotice(""); setBusy(true);
    try {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
      if (err) throw err;
      setNotice("If that address has an account, a link to choose a new password is on its way. Check your inbox and spam folder.");
    } catch (err) { setError(err.message || "Could not send the link. Please try again."); }
    setBusy(false);
  };

  const submit = async (e) => {
    if (mode === "forgot") return sendReset(e);
    e.preventDefault();
    setError("");
    setNotice("");
    if (password.length < 8) return setError("Use a password of at least 8 characters.");
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({ email: email.trim(), password });
        if (err) throw err;
        if (!data.session) setNotice("Account created. Check your email and click the confirmation link, then log in.");
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (err) throw err;
      }
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2" style={{ background: "#FBF7F2" }}>
      <div className="hidden md:flex flex-col justify-center px-14 text-white" style={{ background: NAVY }}>
        <div className="text-3xl font-serif mb-2">MeetIntel</div>
        <p className="text-white/70 mb-8 max-w-sm">Meeting management with AI, for any organization.</p>
        <ul className="space-y-3 max-w-sm">
          {POINTS.map((p) => (
            <li key={p} className="flex gap-2 text-sm text-white/90">
              <span style={{ color: GOLD }}>●</span> {p}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm p-8 w-full max-w-sm">
          {onBack && <button type="button" className="text-xs text-slate-400 mb-3" onClick={onBack}>← Back to home</button>}
          <h1 className="text-xl font-serif mb-1" style={{ color: NAVY }}>
            {mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : "Welcome back"}
          </h1>
          <p className="text-xs text-slate-400 mb-5">
            {mode === "signup" ? "You will set up your company in the next step." : mode === "forgot" ? "Enter your e-mail and we will send you a link." : "Log in to your workspace."}
          </p>
          {invited && <div className="rounded-lg px-3 py-2 text-xs mb-3" style={{ background: "#F6EFDC", color: "#8A6D1F" }}>You have been invited to join a company. Create your account (or log in) to continue.</div>}
          <ErrorBox onDismiss={() => setError("")}>{error}</ErrorBox>
          {notice && <div className="rounded-lg px-3 py-2 text-sm mb-3" style={{ background: "#E4F2EA", color: "#2E7D5B" }}>{notice}</div>}
          <Field label="Work email">
            <input className={inputCls} type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          </Field>
          {mode !== "forgot" && (
            <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
              <input className={inputCls} type="password" required autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          )}
          <Button className="w-full mt-1" disabled={busy || !email || (mode !== "forgot" && !password)} type="submit">
            {busy ? "Please wait…" : mode === "signup" ? "Sign up" : mode === "forgot" ? "Send reset link" : "Log in"}
          </Button>
          {mode === "login" && <button type="button" className="text-xs mt-3 block mx-auto text-slate-500 underline" onClick={() => { setMode("forgot"); setError(""); setNotice(""); }}>Forgot your password?</button>}
          <button type="button" className="text-xs mt-3 block mx-auto text-slate-500 underline" onClick={() => { setMode(mode === "signup" ? "login" : mode === "forgot" ? "login" : "signup"); setError(""); setNotice(""); }}>
            {mode === "signup" ? "Already have an account? Log in" : mode === "forgot" ? "Back to log in" : "New here? Create an account"}
          </button>
        </form>
      </div>
    </div>
  );
}

// Shown when someone arrives from the "reset your password" e-mail: they are signed in for this one step only.
export function SetPassword({ onDone }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (a.length < 8) return setError("Use a password of at least 8 characters.");
    if (a !== b) return setError("The two passwords are not the same.");
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password: a });
    setBusy(false);
    if (err) return setError(err.message || "Could not change the password. Please open the link in the e-mail again.");
    onDone();
  };
  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: "#FBF7F2" }}>
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-sm p-8 w-full max-w-sm">
        <h1 className="text-xl font-serif mb-1" style={{ color: NAVY }}>Choose a new password</h1>
        <p className="text-xs text-slate-400 mb-5">You will go straight to your workspace afterwards.</p>
        <ErrorBox onDismiss={() => setError("")}>{error}</ErrorBox>
        <Field label="New password" hint="At least 8 characters."><input className={inputCls} type="password" required autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></Field>
        <Field label="Type it again"><input className={inputCls} type="password" required autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></Field>
        <Button className="w-full mt-1" disabled={busy || !a || !b} type="submit">{busy ? "Please wait…" : "Save new password"}</Button>
      </form>
    </div>
  );
}
