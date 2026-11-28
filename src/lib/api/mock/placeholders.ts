/**
 * Neutral, non-intimate placeholder illustrations for the demo workspace.
 * Seeded items use blob keys like "seed:portrait"; files.url() renders them here.
 */

const svg = (w: number, h: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;

function portrait(o: {
  bg: [string, string];
  skin: string;
  hair: string;
  cloth: string;
  edit?: boolean;
  frame?: boolean;
}) {
  const edit = o.edit
    ? `<rect x="205" y="215" width="190" height="175" rx="40" fill="#c9a48f" opacity=".55"/>
       <rect x="205" y="250" width="190" height="6" fill="#fff" opacity=".35"/>
       <rect x="205" y="318" width="190" height="4" fill="#000" opacity=".18"/>`
    : "";
  const frame = o.frame
    ? `<rect width="600" height="64" fill="#fafafa"/><circle cx="36" cy="32" r="16" fill="#d4d4d4"/>
       <rect x="62" y="22" width="150" height="10" rx="5" fill="#a3a3a3"/><rect x="62" y="38" width="90" height="8" rx="4" fill="#d4d4d4"/>
       <rect y="686" width="600" height="64" fill="#fafafa"/><rect x="24" y="708" width="220" height="10" rx="5" fill="#a3a3a3"/>`
    : "";
  return svg(
    600,
    750,
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${o.bg[0]}"/><stop offset="1" stop-color="${o.bg[1]}"/></linearGradient></defs>
     <rect width="600" height="750" fill="url(#g)"/>
     <circle cx="470" cy="140" r="70" fill="#fff" opacity=".18"/>
     <path d="M80 750c12-160 100-240 220-240s208 80 220 240z" fill="${o.cloth}"/>
     <rect x="262" y="400" width="76" height="90" rx="30" fill="${o.skin}"/>
     <ellipse cx="300" cy="310" rx="102" ry="118" fill="${o.skin}"/>
     <path d="M300 182c-86 0-132 58-132 134 0 44 10 76 22 98-6-68 30-140 110-140s116 72 110 140c12-22 22-54 22-98 0-76-46-134-132-134z" fill="${o.hair}"/>
     <path d="M210 560c30 30 60 44 90 44s60-14 90-44" stroke="#fff" stroke-opacity=".25" stroke-width="8" fill="none"/>
     ${edit}${frame}`,
  );
}

function chat(lines: { me?: boolean; w: number; red?: boolean }[], header = "Unknown") {
  let y = 130;
  const bubbles = lines
    .map((l) => {
      const h = 58;
      const x = l.me ? 600 - 40 - l.w : 40;
      const fill = l.me ? "#262626" : l.red ? "#fde2e1" : "#f1f1f1";
      const ink = l.me ? "#737373" : l.red ? "#e5a5a2" : "#c4c4c4";
      const out = `<rect x="${x}" y="${y}" width="${l.w}" height="${h}" rx="22" fill="${fill}"/>
        <rect x="${x + 20}" y="${y + 18}" width="${l.w - 60}" height="9" rx="4.5" fill="${ink}"/>
        <rect x="${x + 20}" y="${y + 34}" width="${(l.w - 60) * 0.6}" height="8" rx="4" fill="${ink}" opacity=".7"/>`;
      y += h + 22;
      return out;
    })
    .join("");
  return svg(
    600,
    1000,
    `<rect width="600" height="1000" fill="#ffffff"/>
     <rect width="600" height="96" fill="#fafafa"/><rect y="95" width="600" height="1" fill="#e5e5e5"/>
     <circle cx="62" cy="48" r="24" fill="#d4d4d4"/>
     <text x="100" y="44" font-family="system-ui, sans-serif" font-size="20" fill="#171717">${header}</text>
     <rect x="100" y="56" width="90" height="8" rx="4" fill="#d4d4d4"/>
     ${bubbles}
     <rect x="24" y="920" width="552" height="56" rx="28" fill="#f4f4f5"/>`,
  );
}

function profile() {
  return svg(
    600,
    900,
    `<rect width="600" height="900" fill="#fff"/>
     <rect width="600" height="70" fill="#fafafa"/><rect x="24" y="26" width="160" height="16" rx="8" fill="#a3a3a3"/>
     <circle cx="110" cy="190" r="76" fill="#e7e1da"/>
     <circle cx="110" cy="176" r="34" fill="#c8a690"/><path d="M58 250c8-36 28-50 52-50s44 14 52 50z" fill="#3f4a5a"/>
     <rect x="220" y="150" width="90" height="14" rx="7" fill="#525252"/><rect x="340" y="150" width="90" height="14" rx="7" fill="#525252"/><rect x="460" y="150" width="90" height="14" rx="7" fill="#525252"/>
     <rect x="220" y="176" width="70" height="10" rx="5" fill="#d4d4d4"/><rect x="340" y="176" width="70" height="10" rx="5" fill="#d4d4d4"/><rect x="460" y="176" width="70" height="10" rx="5" fill="#d4d4d4"/>
     <rect x="40" y="300" width="240" height="16" rx="8" fill="#171717"/>
     <rect x="40" y="330" width="380" height="10" rx="5" fill="#a3a3a3"/><rect x="40" y="350" width="300" height="10" rx="5" fill="#a3a3a3"/>
     <rect x="40" y="390" width="520" height="40" rx="10" fill="#171717"/>
     ${[0, 1, 2]
       .map(
         (c) =>
           [0, 1].map((r) => `<rect x="${40 + c * 176}" y="${460 + r * 176}" width="168" height="168" fill="${["#e7e1da", "#dfe4ea", "#e4e7df"][(c + r) % 3]}"/>`).join(""),
       )
       .join("")}`,
  );
}

function group() {
  const person = (x: number, s: number, skin: string, cloth: string) =>
    `<ellipse cx="${x}" cy="${360 - 40 * s}" rx="${46 * s}" ry="${54 * s}" fill="${skin}"/>
     <path d="M${x - 90 * s} 620c8-110 44-170 ${90 * s}-170s82 60 ${90 * s} 170z" fill="${cloth}"/>`;
  return svg(
    800,
    600,
    `<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e7d8"/><stop offset="1" stop-color="#e9cfb8"/></linearGradient></defs>
     <rect width="800" height="600" fill="url(#w)"/>
     ${[120, 260, 400, 540, 680].map((x, i) => person(x, i === 2 ? 1.15 : 1, ["#c9a48f", "#b98f78", "#d4b39d", "#a77d66", "#caa38b"][i], ["#7a2e3a", "#2f4858", "#b8860b", "#4a5d4a", "#5b3a6b"][i])).join("")}`,
  );
}

function headshot() {
  return portrait({ bg: ["#dfe4ea", "#c6cfd9"], skin: "#c8a690", hair: "#2b2b2b", cloth: "#2f3b4c" });
}

function video() {
  return svg(
    960,
    540,
    `<defs><linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d9e0"/><stop offset="1" stop-color="#e5c3a6"/></linearGradient></defs>
     <rect width="960" height="540" fill="url(#v)"/>
     ${[120, 260, 700, 830].map((x, i) => `<circle cx="${x}" cy="${90 + (i % 2) * 40}" r="${26 + i * 3}" fill="${["#f5b3c3", "#ffd28a", "#a7d3f2", "#c5e3b5"][i]}" opacity=".8"/>`).join("")}
     <ellipse cx="480" cy="250" rx="80" ry="94" fill="#caa38b"/>
     <path d="M330 540c10-120 70-180 150-180s140 60 150 180z" fill="#6b4c7a"/>
     <rect x="380" y="400" width="200" height="90" rx="10" fill="#fff" opacity=".85"/>
     <rect x="380" y="380" width="200" height="26" rx="6" fill="#f472b6" opacity=".7"/>`,
  );
}

function searchPage() {
  return svg(
    800,
    600,
    `<rect width="800" height="600" fill="#fff"/>
     <rect x="40" y="30" width="480" height="44" rx="22" fill="#f4f4f5"/>
     ${Array.from({ length: 8 })
       .map((_, i) => `<rect x="${40 + (i % 4) * 182}" y="${110 + Math.floor(i / 4) * 230}" width="170" height="200" rx="8" fill="${["#e7e1da", "#dfe4ea", "#ead9d9", "#e4e7df"][i % 4]}"/>`)
       .join("")}`,
  );
}

const REGISTRY: Record<string, () => string> = {
  portrait: () => portrait({ bg: ["#efe2d3", "#e2cdb8"], skin: "#c9a48f", hair: "#2a201c", cloth: "#1f2937" }),
  "portrait-edit": () =>
    portrait({ bg: ["#e9d6d0", "#d7b9ad"], skin: "#c49a86", hair: "#2a201c", cloth: "#7f1d1d", edit: true }),
  "portrait-repost": () =>
    portrait({ bg: ["#e9d6d0", "#d7b9ad"], skin: "#c49a86", hair: "#2a201c", cloth: "#7f1d1d", edit: true, frame: true }),
  headshot,
  profile,
  wedding: group,
  video,
  search: searchPage,
  chat: () =>
    chat([{ w: 360 }, { w: 300 }, { me: true, w: 260 }, { w: 400 }, { me: true, w: 220 }], "Riya (friend)"),
  "chat-threat": () =>
    chat([{ w: 380, red: true }, { w: 420, red: true }, { me: true, w: 200 }, { w: 340, red: true }], "unknown.sender.demo"),
  "chat-threat2": () =>
    chat([{ w: 420, red: true }, { w: 300, red: true }, { w: 380, red: true }], "unknown.sender.demo"),
};

export function placeholderSvg(key: string): string {
  const make = REGISTRY[key.replace(/^seed:/, "")] ?? REGISTRY.search;
  return make();
}

export const SVG_DATA_PREFIX = "data:image/svg+xml;charset=utf-8,";

export function placeholderDataUrl(key: string): string {
  return SVG_DATA_PREFIX + encodeURIComponent(placeholderSvg(key));
}
