// The original DSU demo modules (Notion-backed) are only for signed-in users of a company that has been
// marked legacy_demo. Without this guard anyone on the internet could call those endpoints.
const cfg = () => ({
  url: (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim().replace(/\/$/, ""),
  key: (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "").trim(),
});

/** Returns true when the request may continue; otherwise sends the error response and returns false. */
export async function requireDemo(req, res) {
  const { url, key } = cfg();
  const token = String(req.headers?.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!url || !key) { res.status(500).json({ error: "The server is not connected to the database." }); return false; }
  if (!token) { res.status(401).json({ error: "Please sign in to use the demo workspace." }); return false; }
  const headers = { apikey: key, Authorization: `Bearer ${token}` };
  try {
    const who = await fetch(`${url}/auth/v1/user`, { headers });
    if (!who.ok) { res.status(401).json({ error: "Your session has expired. Please sign in again." }); return false; }
    // Row Level Security only shows the user's own company, so this finds it only if it is the demo company
    const org = await fetch(`${url}/rest/v1/organizations?select=id&legacy_demo=eq.true&limit=1`, { headers });
    const rows = org.ok ? await org.json() : [];
    if (!Array.isArray(rows) || rows.length === 0) { res.status(403).json({ error: "The demo workspace is not enabled for your company." }); return false; }
    return true;
  } catch {
    res.status(502).json({ error: "Could not verify your login. Please try again." });
    return false;
  }
}
