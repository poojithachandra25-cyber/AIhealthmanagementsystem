// AI-generated doctor illustrations (Specs/departments.md): shown wherever a doctor has no
// photo, or their photo fails to load. Each picture is generated from the doctor's name, so
// a doctor always gets the same face: skin tone, hair, scrubs colour and glasses vary per name.
// Once the admin provides a real photo, that photo is shown instead.

const SKIN = ['#f9d7b9', '#f1c19b', '#e0a982', '#c68863', '#9c6644', '#6f4630'];
const HAIR = ['#2b1d16', '#4a2f1f', '#6b4423', '#a0714f', '#d4a35b', '#8d8d8d'];
const SCRUBS = ['#2a78d6', '#0f766e', '#6d28d9', '#c2410c', '#be185d', '#1d4ed8'];
const BACKDROP: [string, string][] = [
  ['#dbeafe', '#bfdbfe'],
  ['#dcfce7', '#bbf7d0'],
  ['#ede9fe', '#ddd6fe'],
  ['#ffedd5', '#fed7aa'],
  ['#fce7f3', '#fbcfe8'],
  ['#e0f2fe', '#bae6fd'],
];

/** Small, stable string hash (FNV-1a). */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Hair drawn behind the head (long styles) and on top of it. */
function hairShapes(style: number, color: string): { back: string; front: string } {
  const top = `<path d="M64 92c0-26 16-42 36-42s36 16 36 42c-6-14-18-22-36-22s-30 8-36 22z" fill="${color}"/>`;
  switch (style) {
    case 0: // short
      return { back: '', front: top };
    case 1: // long
      return {
        back: `<path d="M60 92c0-28 18-46 40-46s40 18 40 46v56H60z" fill="${color}"/>`,
        front: top,
      };
    case 2: // bun
      return {
        back: `<circle cx="100" cy="46" r="15" fill="${color}"/>`,
        front: top,
      };
    case 3: // curly
      return {
        back: '',
        front:
          [70, 84, 100, 116, 130]
            .map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 58 : 64}" r="13" fill="${color}"/>`)
            .join('') + `<circle cx="64" cy="78" r="9" fill="${color}"/><circle cx="136" cy="78" r="9" fill="${color}"/>`,
      };
    default: // close crop
      return {
        back: '',
        front: `<path d="M66 86c2-22 16-34 34-34s32 12 34 34c-8-9-20-14-34-14s-26 5-34 14z" fill="${color}"/>`,
      };
  }
}

function buildSvg(name: string): string {
  const h = hash(name.trim().toLowerCase());
  const pick = <T>(list: T[], shift: number) => list[(h >>> shift) % list.length];
  const skin = pick(SKIN, 0);
  const hairColor = pick(HAIR, 3);
  const scrubs = pick(SCRUBS, 6);
  const [bg1, bg2] = pick(BACKDROP, 9);
  const style = (h >>> 12) % 5;
  const glasses = (h >>> 15) % 3 === 0;
  const hair = hairShapes(style, hairColor);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
<rect width="200" height="200" fill="url(#bg)"/>
${hair.back}
<path d="M88 128h24v22H88z" fill="${skin}"/>
<path d="M28 200c2-34 22-52 50-58l22 22 22-22c28 6 48 24 50 58z" fill="#ffffff"/>
<path d="M78 142l22 22 22-22c-4-1-8-2-12-2l-10 12-10-12c-4 0-8 1-12 2z" fill="${scrubs}"/>
<path d="M100 164l-14 36h28z" fill="${scrubs}"/>
<path d="M78 142l22 58-26 0c-2-20-4-38 4-58zM122 142l-22 58 26 0c2-20 4-38-4-58z" fill="#eef2f7"/>
<path d="M82 146c-8 18-6 32 6 38" stroke="#475569" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<path d="M118 146c8 18 6 32-6 38" stroke="#475569" stroke-width="3.5" fill="none" stroke-linecap="round"/>
<circle cx="100" cy="186" r="7" fill="#94a3b8" stroke="#475569" stroke-width="3"/>
<rect x="126" y="170" width="20" height="12" rx="2" fill="${scrubs}" opacity="0.85"/>
<ellipse cx="66" cy="98" rx="6" ry="9" fill="${skin}"/>
<ellipse cx="134" cy="98" rx="6" ry="9" fill="${skin}"/>
<ellipse cx="100" cy="96" rx="34" ry="40" fill="${skin}"/>
${hair.front}
<path d="M83 89q6-4 12 0M105 89q6-4 12 0" stroke="${hairColor}" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle cx="89" cy="99" r="3.6" fill="#1f2937"/><circle cx="111" cy="99" r="3.6" fill="#1f2937"/>
${glasses ? '<g stroke="#334155" stroke-width="2.6" fill="none"><circle cx="89" cy="99" r="9"/><circle cx="111" cy="99" r="9"/><path d="M98 99h4"/></g>' : ''}
<path d="M100 104q-3 8 1 10" stroke="#00000022" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<path d="M90 118q10 8 20 0" stroke="#9f1239" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;
}

const cache = new Map<string, string>();

/** Data URL of the AI-generated illustration for this doctor (stable per name). */
export function aiDoctorImage(name: string): string {
  let url = cache.get(name);
  if (!url) {
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildSvg(name))}`;
    cache.set(name, url);
  }
  return url;
}

/** The doctor's own photo when there is one, otherwise the AI-generated image. */
export const doctorImage = (doctor: { name: string; image: string | null | undefined }) =>
  doctor.image || aiDoctorImage(doctor.name);
