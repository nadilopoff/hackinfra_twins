import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["'Inter'", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        display: ["'Inter'", "system-ui", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "var(--canvas)",
        "map-well": "var(--map-well)",
        "side-lane": "var(--side-lane)",
        "diagram-bg": "var(--diagram-bg)",
        ink: "var(--ink)",
        "ink-body": "var(--ink-body)",
        "ink-muted": "var(--ink-muted)",
        hairline: "var(--hairline)",
        "hairline-mid": "var(--hairline-mid)",
        "hairline-strong": "var(--hairline-strong)",
        indigoBrand: {
          DEFAULT: "var(--indigo)",
          hover: "var(--indigo-hover)",
          light: "var(--indigo-light)",
          bright: "var(--indigo-bright)",
          glow: "var(--indigo-glow)",
        },
        vermilion: "var(--vermilion)",
        orangeHeat: "var(--orange-heat)",
        amberSignal: "var(--amber)",
        greenSignal: "var(--green)",
      },
    },
  },
  plugins: [],
};

export default config;
