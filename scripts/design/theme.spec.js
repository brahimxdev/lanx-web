import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file) => readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");

const colorsIn = (file) =>
  Object.fromEntries(
    [...read(file).matchAll(/--color-([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [
      name,
      hex,
    ]),
  );

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

const surfacePairs = (colors) =>
  Object.keys(colors)
    .filter((name) => name.endsWith("-foreground"))
    .map((name) => [name, name.replace(/-foreground$/, "")]);

const TEXT_PAIRS = [
  ["foreground", "background"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["link", "background"],
  ["link", "card"],
  ["destructive", "card"],
];

const EDGE_PAIRS = [
  ["input", "card"],
  ["input", "background"],
  ["ring", "background"],
];

const [appRules, authRules] = read("design-system/lanx/MASTER.md")
  .replace(/^The generator.*$/m, "")
  .split(/^(?=## Auth theme$)/m);

describe.each([
  {
    theme: "app",
    colors: colorsIn("src/shared/ui/theme.css"),
    rules: appRules,
    textPairs: [
      ["foreground", "sidebar"],
      ["muted-foreground", "sidebar"],
      ["muted-foreground", "border"],
    ],
    edgePairs: [],
  },
  {
    theme: "auth",
    colors: colorsIn("src/shared/ui/auth-theme.css"),
    rules: authRules,
    textPairs: [["foreground", "muted"]],
    edgePairs: [
      ["input", "muted"],
      ["ring", "card"],
    ],
  },
])("$theme theme", ({ colors, rules, textPairs, edgePairs }) => {
  it.each([...surfacePairs(colors), ...TEXT_PAIRS, ...textPairs])(
    "%s on %s is readable",
    (text, surface) => {
      expect(contrast(colors[text], colors[surface])).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each([...EDGE_PAIRS, ...edgePairs])("%s stands out on %s", (edge, surface) => {
    expect(contrast(colors[edge], colors[surface])).toBeGreaterThanOrEqual(3);
  });

  it("uses the same colours as MASTER.md", () => {
    const hexes = (text) =>
      [...new Set(text.toLowerCase().match(/#[0-9a-f]{6}/g))].toSorted((a, b) =>
        a.localeCompare(b),
      );
    expect(hexes(rules)).toEqual(hexes(Object.values(colors).join(" ")));
  });
});
