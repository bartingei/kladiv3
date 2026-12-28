/** By place in the list of categories, so a category keeps its colour whatever sells. */
const categoryColours = [
  "var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)", "var(--color-chart-5)", "var(--color-chart-6)", "var(--color-chart-7)",
];
export const REST = "var(--color-chart-rest)";
export const categoryColour = (slot: number | null) => (slot ? categoryColours[slot - 1] : undefined) ?? REST;

/** In the order they are drawn, which was checked for colour blindness. Gold needs dark text on it. */
export const methodColours = [
  { id: "mpesa", colour: "var(--color-chart-1)" }, { id: "cash", colour: "var(--color-chart-2)", darkText: true }, { id: "card", colour: "var(--color-chart-3)" }, { id: "demo", colour: "#626872" },
] as const;
