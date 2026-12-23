import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#09090B",
        "obsidian-elevated": "#111114",
        alabaster: "#F7F6F2",
        vermilion: "#E85D2A",
        sage: "#2F6F5E",
        background: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        "surface-subtle": "var(--bg-subtle)",
        foreground: "var(--fg-primary)",
        muted: "var(--fg-muted)",
        hairline: "var(--border-hairline)",
        accent: "var(--accent-primary)",
        streak: "var(--accent-secondary)",
      },
      fontFamily: {
        serif: ["var(--font-instrument-serif)", "Georgia", "serif"],
        sans: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        editorial: "-0.025em",
      },
    },
  },
  plugins: [],
};

export default config;
