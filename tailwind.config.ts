import type { Config } from "tailwindcss";

// Tender Register palette. Colour only does jobs: form green = navigation and
// primary actions, manila = the active schedule tab, violet = the
// Recommended stamp, oxide = not recommended / red flags / destructive.
const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "#F4F5F1", // page ground
        sheet: "#FFFFFF", // working surfaces
        ink: {
          DEFAULT: "#1E2433", // body text, matches the logo ink
          2: "#454B5A", // secondary text (8.6:1 on white)
          3: "#5F6575", // tertiary text, labels (5.9:1 on white)
        },
        rule: {
          DEFAULT: "#D5D7CE", // hairlines
          soft: "#E7E8E1",
          strong: "#A9AC9F", // input borders (3:1 against white)
        },
        form: {
          DEFAULT: "#1F5C4A", // green form ink
          dark: "#174536",
          tint: "#E5EFEA",
          on: "#E8F1EC", // text on the green rail
          muted: "#BCD5C8", // secondary text on the rail (5.1:1)
        },
        manila: { DEFAULT: "#D9C38F", ink: "#5C4A1F", soft: "#F3ECDA" },
        stamp: { DEFAULT: "#5B3FA8", tint: "#EFEAF8" },
        oxide: { DEFAULT: "#A93A25", tint: "#FBEEEA" },
        viewed: { DEFAULT: "#2B5797", tint: "#E8EEF7" },
        interview: { DEFAULT: "#8A5A0B", tint: "#F8EFDC" },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      boxShadow: {
        sheet: "0 1px 2px rgba(30, 36, 51, 0.06), 0 4px 12px -4px rgba(30, 36, 51, 0.08)",
        lift: "0 12px 32px -8px rgba(30, 36, 51, 0.28), 0 2px 6px rgba(30, 36, 51, 0.08)",
      },
      keyframes: {
        "stamp-in": {
          "0%": { opacity: "0", transform: "rotate(-8deg) scale(1.35)", filter: "blur(2px)" },
          "60%": { opacity: "1", transform: "rotate(-8deg) scale(0.97)", filter: "blur(0)" },
          "100%": { opacity: "1", transform: "rotate(-8deg) scale(1)" },
        },
        "sheet-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "stamp-in": "stamp-in 420ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "sheet-in": "sheet-in 260ms cubic-bezier(0.16, 1, 0.3, 1) both",
      },
    },
  },
  plugins: [],
};
export default config;
