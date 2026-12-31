import React, { useEffect, useState } from "react";
import App from "../App.jsx";
import { supabase, supabaseConfigured } from "./supabase.js";
import Auth, { SetPassword } from "./Auth.jsx";
import Landing from "./Landing.jsx";
import Onboarding from "./Onboarding.jsx";
import Workspace from "./Workspace.jsx";
import { Splash, Button } from "./ui.jsx";

// Entry point for signed-in users:
//   no session            -> signup / login
//   session, no company   -> onboarding wizard (sector, details, plan, departments)
//   session + company     -> the company workspace
// If the Supabase keys are not set (e.g. before they are added in Vercel) the original app is shown
// unchanged, so nothing breaks.
export default function SaaSRoot() {
  if (!supabaseConfigured) return <App />;
  return <Gate />;
}

// Read once, before the auth library removes the link parameters from the address bar.
const CAME_FROM_RESET_LINK = typeof window !== "undefined" && /type=recovery/.test(`${window.location.hash}${window.location.search}`);
const INVITE_KEY = "meetintel_invite";

// The old demo screens call /api/... with plain fetch(). While they are on screen, attach the login token.
function useDemoFetch(enabled) {
  useEffect(() => {
    if (!enabled) return;
    const original = window.fetch;
    window.fetch = async (input, init = {}) => {
      const url = typeof input === "string" ? input : input?.url || "";
      if (url.startsWith("/api/")) {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) {
          const headers = new Headers(init.headers || (typeof input !== "string" ? input.headers : undefined));
          headers.set("Authorization", `Bearer ${token}`);
          init = { ...init, headers };
        }
      }
      return original(input, init);
    };
    return () => { window.fetch = original; };
  }, [enabled]);
}

// An invite link looks like /?invite=CODE. Keep the code through signup (and tidy the address bar).
function rememberInviteFromUrl() {
  const code = new URLSearchParams(window.location.search).get("invite");
  if (!code) return;
  sessionStorage.setItem(INVITE_KEY, code.trim().toUpperCase());
  const url = new URL(window.location.href);
  url.searchParams.delete("invite");
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
}

function Gate() {
  useState(rememberInviteFromUrl);
  const [session, setSession] = useState(undefined); // undefined = still checking
  const [membership, setMembership] = useState(undefined); // undefined = loading, null = no company yet
  const [loadError, setLoadError] = useState("");
  const [recovering, setRecovering] = useState(CAME_FROM_RESET_LINK);     // arrived from a "reset your password" e-mail
  const [showDemo, setShowDemo] = useState(false);
  useDemoFetch(showDemo);
  // Visitors see the landing page first. Someone with an invite link, or a link to a meeting, goes straight to the sign-in form.
  const [entry, setEntry] = useState(() => {
    if (sessionStorage.getItem(INVITE_KEY)) return "signup";
    return /^#\/meeting\//.test(window.location.hash) ? "login" : null;
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => { if (event === "PASSWORD_RECOVERY") setRecovering(true); setSession(s); });
    return () => data.subscription.unsubscribe();
  }, []);

  const loadMembership = async (uid) => {
    setLoadError("");
    const { data, error } = await supabase
      .from("memberships")
      .select("role, approval_stage, email, organizations(*)")
      .eq("user_id", uid);
    if (error) return setLoadError("Could not load your workspace. Please try again.");
    setMembership(data && data.length ? data[0] : null);
  };

  const uid = session?.user?.id;
  useEffect(() => {
    if (!uid) { setMembership(undefined); setShowDemo(false); return; }
    setMembership(undefined);
    loadMembership(uid);
  }, [uid]);

  const signOut = () => supabase.auth.signOut();

  if (session === undefined) return <Splash>Loading…</Splash>;
  if (session && recovering) return <SetPassword onDone={() => setRecovering(false)} />;
  if (!session) {
    if (!entry) return <Landing onStart={() => setEntry("signup")} onLogin={() => setEntry("login")} />;
    return <Auth invited={!!sessionStorage.getItem(INVITE_KEY)} initialMode={entry} onBack={() => setEntry(null)} />;
  }
  if (loadError) return <Splash><div className="text-center"><p className="mb-3">{loadError}</p><Button onClick={() => loadMembership(uid)}>Try again</Button></div></Splash>;
  if (membership === undefined) return <Splash>Loading your workspace…</Splash>;
  if (membership === null) return <Onboarding inviteCode={sessionStorage.getItem(INVITE_KEY) || ""} onDone={() => { sessionStorage.removeItem(INVITE_KEY); return loadMembership(uid); }} onSignOut={signOut} />;

  if (showDemo && membership.organizations.legacy_demo) {
    return (
      <>
        <App />
        <button
          onClick={() => setShowDemo(false)}
          className="fixed top-3 right-3 z-50 text-xs font-semibold px-3 py-1.5 rounded-full shadow"
          style={{ background: "#fff", color: "#81181C" }}
        >
          ← Workspace
        </button>
      </>
    );
  }

  return (
    <Workspace
      membership={membership}
      userId={uid}
      onChange={() => loadMembership(uid)}
      onSignOut={signOut}
    />
  );
}
