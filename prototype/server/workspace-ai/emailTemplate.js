// A clean, professional e-mail layout (inline styles only, so every mail app shows it the same way).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BRAND = "#7A1F23";

export function render({ orgName, heading, intro, rows = [], body = "", note = "", button, footer = "" }) {
  const rowHtml = rows.filter((r) => r && r[1]).map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#64748B;font-size:13px;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-size:14px;color:#1E293B">${esc(v)}</td></tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;background:#F6F1EA;font-family:Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F6F1EA;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:${BRAND};padding:18px 28px;color:#fff;font-size:17px;font-weight:600;letter-spacing:.2px">${esc(orgName)}</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 10px;font-size:21px;color:${BRAND};font-family:Georgia,serif">${esc(heading)}</h1>
<p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155">${esc(intro)}</p>
${note ? `<div style="margin:0 0 18px;padding:12px 14px;background:#FFF8E5;border-left:3px solid #C9A227;font-size:14px;color:#334155;white-space:pre-wrap">${esc(note)}</div>` : ""}
${rowHtml ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 18px">${rowHtml}</table>` : ""}
${body ? `<div style="margin:0 0 20px;padding:16px;background:#FAF7F2;border:1px solid #E7DCCB;border-radius:10px;font-family:Georgia,serif;font-size:14px;line-height:1.65;color:#1E293B;white-space:pre-wrap">${esc(body)}</div>` : ""}
${button ? `<p style="margin:6px 0 0"><a href="${esc(button.url)}" style="display:inline-block;background:${BRAND};color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;font-weight:600">${esc(button.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 28px;background:#FAF7F2;color:#94A3B8;font-size:12px;line-height:1.5">${esc(footer || "Sent through MeetIntel, the meeting management workspace.")}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [heading, "", intro, note ? `\n${note}` : "", rows.filter((r) => r && r[1]).map(([k, v]) => `${k}: ${v}`).join("\n"), body ? `\n${body}` : "", button ? `\n${button.label}: ${button.url}` : "", "", footer || "Sent through MeetIntel."].filter((x) => x !== undefined).join("\n");
  return { html, text };
}
