import type { Config } from "tailwindcss";

// Tokens follow the KLUTCH Dashboard design deck (November 2026): a navy
// sidebar and header, white rounded cards on a cool light ground, and the
// brand's orange, blue and lime from the logo swooshes.
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      // Short screens, such as Windows laptops at 125–150% display scaling:
      // the sidebar tightens so its art keeps its size. "shorter" comes after
      // "short", so it wins where both apply.
      screens: {
        short: { raw: "(max-height: 760px)" },
        shorter: { raw: "(max-height: 640px)" },
      },
      colors: {
        // Surfaces and text, as CSS variables (globals.css)
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        elevated: "rgb(var(--elevated) / <alpha-value>)",
        content: "rgb(var(--content) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        faint: "rgb(var(--faint) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",

        // Text-safe semantic colours (4.5:1 on white)
        accent: "rgb(var(--accent) / <alpha-value>)",
        good: "rgb(var(--good) / <alpha-value>)",
        warn: "rgb(var(--warn) / <alpha-value>)",
        bad: "rgb(var(--bad) / <alpha-value>)",

        // Fills for marks, icons and borders
        hue: {
          blue: "rgb(var(--hue-blue) / <alpha-value>)",
          orange: "rgb(var(--hue-orange) / <alpha-value>)",
          lime: "rgb(var(--hue-lime) / <alpha-value>)",
          green: "rgb(var(--hue-green) / <alpha-value>)",
          red: "rgb(var(--hue-red) / <alpha-value>)",
          amber: "rgb(var(--hue-amber) / <alpha-value>)",
          purple: "rgb(var(--hue-purple) / <alpha-value>)",
        },

        // Fixed brand colours from the deck
        klutch: {
          navy: "#011835", // header and sidebar
          "navy-2": "#0B2550", // table headers, dark tiles
          "navy-3": "#12306A",
          blue: "#006CF6", // primary buttons, active nav
          "blue-hover": "#0058D1",
          orange: "#FF8900",
          lime: "#B3F000",
        },
      },
      boxShadow: {
        card: "0 1px 2px rgba(11, 37, 80, 0.06), 0 6px 18px -6px rgba(11, 37, 80, 0.10)",
        modal: "0 24px 64px -16px rgba(1, 24, 53, 0.55)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      transitionTimingFunction: {
        brand: "cubic-bezier(.22,.61,.36,1)",
        "brand-out": "cubic-bezier(.16,1,.3,1)",
      },
      keyframes: {
        "pulse-dot": {
          "0%,100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.4", transform: "scale(0.82)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "grow-bar": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
      },
      animation: {
        "pulse-dot": "pulse-dot 1.6s ease-in-out infinite",
        "fade-up": "fade-up 0.3s cubic-bezier(.16,1,.3,1) both",
        "grow-bar": "grow-bar 0.7s cubic-bezier(.16,1,.3,1) both",
      },
    },
  },
  plugins: [],
} satisfies Config;
