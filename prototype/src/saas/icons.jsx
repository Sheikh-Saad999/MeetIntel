import React from "react";

// One small set of clean line icons (same stroke, same corners) used instead of emojis across the signed-in app.
// Each icon is a list of SVG path strings on a 24x24 grid. Icons are decorative: the words next to them carry the meaning.
const P = {
  cal: ["M4 6h16v14H4z", "M4 10h16", "M8 3v4M16 3v4"],
  clip: ["M20 11.5l-8.2 8.2a5 5 0 0 1-7-7l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.8 1.8 0 0 1-2.5-2.5L15 7"],
  user: ["M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M4.5 20a7.5 7.5 0 0 1 15 0"],
  spark: ["M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z", "M18 16l.8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8z"],
  mail: ["M3 6h18v12H3z", "M3 7l9 6 9-6"],
  link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"],
  mic: ["M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z", "M5 11a7 7 0 0 0 14 0", "M12 18v3"],
  micoff: ["M3 3l18 18", "M9 9v2a3 3 0 0 0 5 2.2", "M15 9.5V6a3 3 0 0 0-5.6-1.5", "M5 11a7 7 0 0 0 11 5.7", "M12 18v3"],
  alert: ["M12 4l9 16H3z", "M12 10v4", "M12 17h.01"],
  clock: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 7v5l3 2"],
  doc: ["M7 3h8l4 4v14H7z", "M15 3v4h4", "M10 12h6M10 16h6"],
  note: ["M5 4h14v16H5z", "M9 9h6M9 13h6M9 17h3"],
  check: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M8.5 12.2l2.5 2.5 4.5-5"],
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z", "M20 20l-4-4"],
  compass: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M15.5 8.5l-2 5-5 2 2-5z"],
  scale: ["M12 4v16", "M7 20h10", "M5 7h14", "M5 7l-2.5 6a3 3 0 0 0 5 0z", "M19 7l-2.5 6a3 3 0 0 0 5 0z"],
  table: ["M4 5h16v14H4z", "M4 10h16M4 15h16M10 5v14"],
  image: ["M4 5h16v14H4z", "M4 16l5-5 4 4 3-3 4 4", "M9 9.5h.01"],
  chat: ["M4 5h16v11H9l-5 4z"],
  refresh: ["M20 11a8 8 0 0 0-14.5-4", "M4 4v4h4", "M4 13a8 8 0 0 0 14.5 4", "M20 20v-4h-4"],
  speak: ["M4 6h16v10H9l-4 3.5V16H4z", "M8 10h8"],
  smile: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M8.5 14a4 4 0 0 0 7 0", "M9 10h.01M15 10h.01"],
  meh: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9 15h6", "M9 10h.01M15 10h.01"],
  think: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9 15.5c1-1 2.6-1.3 4-.6", "M9 10h.01M15 10h.01"],
  home: ["M4 11l8-7 8 7", "M6 10v10h12V10", "M10 20v-6h4v6"],
  list: ["M9 6h11M9 12h11M9 18h11", "M4 6h.01M4 12h.01M4 18h.01"],
  tasks: ["M9 6h11M9 12h11M9 18h11", "M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17"],
  box: ["M4 8h16v12H4z", "M3 4h18v4H3z", "M10 12h4"],
  users: ["M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M2.5 20a6.5 6.5 0 0 1 13 0", "M16 4.5a3.5 3.5 0 0 1 0 6.5", "M18 14a6 6 0 0 1 3.5 6"],
  card: ["M3 6h18v12H3z", "M3 10h18", "M7 15h3"],
  gear: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19 12l2-1-2-3.5-2.2.6a7 7 0 0 0-1.6-.9L14.8 5h-4l-.4 2.2a7 7 0 0 0-1.6.9L6.6 7.5 4.6 11l2 1a7 7 0 0 0 0 1.8l-2 1.2 2 3.5 2.2-.7a7 7 0 0 0 1.6.9l.4 2.3h4l.4-2.3a7 7 0 0 0 1.6-.9l2.2.7 2-3.5-2-1.2c.1-.6.1-1.2 0-1.8z"],
  video: ["M3 6h12v12H3z", "M15 10l6-3.5v11L15 14"],
  frown: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M8.5 16.5a4 4 0 0 1 7 0", "M9 10h.01M15 10h.01"],
};

export function Ico({ name, size = 16, className = "", strokeWidth = 1.8, style }) {
  const paths = P[name] || P.doc;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={`inline-block shrink-0 align-[-0.2em] ${className}`} style={style}>
      {paths.map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
}

// Icon followed by text, with an even gap. Use for buttons and short labels.
export function IcoText({ name, children, size = 16, className = "" }) {
  return <span className={`inline-flex items-center gap-1.5 ${className}`}><Ico name={name} size={size} />{children}</span>;
}

// Small icon for a file type, tinted in the app palette.
const FILE_ICON = { pdf: ["doc", "#B23A2E"], docx: ["doc", "#8A6D1F"], xlsx: ["table", "#2E7D5B"], csv: ["table", "#2E7D5B"], txt: ["note", "#6B4A42"], md: ["note", "#6B4A42"], png: ["image", "#81181C"], jpg: ["image", "#81181C"], jpeg: ["image", "#81181C"] };
export function FileIco({ ext, size = 20 }) {
  const [n, c] = FILE_ICON[ext] || ["clip", "#6B4A42"];
  return <Ico name={n} size={size} style={{ color: c }} />;
}
