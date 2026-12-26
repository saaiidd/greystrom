// The Greystrom logo as data, copied from tools/greystrom_logo_export.py (the master generator).
// The wordmark and icon components draw from this, so the website logo is the same pixels as the master files.
export const LOGO_FONT: Record<string, string[]> = {
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
};

export const DITHER_LIGHT = "#e3e8ee";
export const DITHER_MID = "#8b97a6";
export const DITHER_DARK = "#5b6573";
export const STEEL = "#c3ccd6";
export const SILVER_HI = "#eef2f7";

export type Cell = { x: number; y: number; c: string };

/** One wordmark letter's lit pixels, coloured with the exporter's dither using the letter's global x offset. */
export function wordmarkLetter(ch: string, index: number): Cell[] {
  const cells: Cell[] = [];
  LOGO_FONT[ch].forEach((row, ry) => {
    [...row].forEach((v, rx) => {
      if (v !== "1") return;
      const gx = index * 6 + rx, gy = ry;
      let c: string;
      if (ry < 2) c = DITHER_LIGHT;
      else if (ry < 4) c = (gx + gy + 4) % 2 ? DITHER_LIGHT : DITHER_MID;
      else c = (gx + gy + 4) % 2 ? DITHER_MID : DITHER_DARK;
      cells.push({ x: rx, y: ry, c });
    });
  });
  return cells;
}

/** The 13x13 icon: square frame + G, detail pixels in bright silver. */
export function iconCells(): Cell[] {
  const n = 13;
  const g = new Map<string, string>();
  for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]]) g.set(`${x},${y}`, STEEL);
  LOGO_FONT.G.forEach((row, ry) => [...row].forEach((v, rx) => { if (v === "1") g.set(`${4 + rx},${3 + ry}`, STEEL); }));
  for (const [x, y] of [[12, 12], [11, 12], [12, 11], [7, 6], [8, 6]]) g.set(`${x},${y}`, SILVER_HI);
  return [...g].map(([k, c]) => { const [x, y] = k.split(",").map(Number); return { x, y, c }; });
}

/** Cells → one <path> d-string per colour (row runs merged), like the exporter. */
export function pathsByColour(cells: Cell[]): { fill: string; d: string }[] {
  const by = new Map<string, Set<string>>();
  for (const { x, y, c } of cells) { if (!by.has(c)) by.set(c, new Set()); by.get(c)!.add(`${x},${y}`); }
  const out: { fill: string; d: string }[] = [];
  for (const [fill, set] of [...by].sort()) {
    const ys = [...set].map((k) => +k.split(",")[1]);
    const xs = [...set].map((k) => +k.split(",")[0]);
    let d = "";
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      for (let x = Math.min(...xs); x <= Math.max(...xs); ) {
        if (set.has(`${x},${y}`)) { const x0 = x; while (set.has(`${x},${y}`)) x++; d += `M${x0} ${y}h${x - x0}v1h-${x - x0}z`; }
        else x++;
      }
    }
    out.push({ fill, d });
  }
  return out;
}

export const WORD = "GREYSTROM";
