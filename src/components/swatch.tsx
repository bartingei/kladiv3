const colours: Record<string, string> = {
  beige: "#e3d3b4", black: "#111111", blue: "#2f5fb3", brown: "#6f4a2c", cream: "#f6efdc", gold: "#d4a72c", green: "#2d7a46", grey: "#8b8b8b", khaki: "#a59a6a", "light blue": "#a9cbe8", maroon: "#6d1f2c",
  mint: "#a5dfc8", navy: "#1f2b4d", olive: "#6a6b35", orange: "#ec7c23", pink: "#ee9ab5", purple: "#6c4796", red: "#c4262e", silver: "#c3c6ca", tan: "#c79f6d", teal: "#1f7c80", white: "#ffffff", yellow: "#f0ca3a",
};

/** A dot in the colour that a name describes. A name it does not know gets no small dot, and its first letters in a large one. */
export function Swatch({ colour, large = false }: { colour: string; large?: boolean }) {
  const value = colours[colour.trim().toLowerCase()];
  if (large) return <span aria-hidden="true" className="grid size-5 place-items-center rounded-full border border-ink/35 text-[0.5625rem] font-bold" style={{ background: value }}>{value ? null : colour.trim().slice(0, 2)}</span>;
  return value ? <span aria-hidden="true" className="mr-2 inline-block size-4 shrink-0 rounded-full border border-ink/30" style={{ background: value }} /> : null;
}
