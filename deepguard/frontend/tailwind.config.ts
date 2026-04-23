import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        deepblack: "#0A0A0F",
        surface: "#1C1C1E",
        // Card color from spec
        card: "#151D2E",
        accent: {
          red: "#FF2D55",
          green: "#34C759",
          yellow: "#FFCC00",
          teal: "#2DD4BF",
          blue: "#3B82F6",
          purple: "#A855F7",
          coral: "#FB7185",
        },
        text: {
          primary: "#EAF0F6",
          secondary: "#7A8899",
          muted: "#4B5563",
        },
      },
      keyframes: {
        "bar-fill": {
          "0%": { width: "0%" },
          "100%": { width: "var(--bar-width)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 8px rgba(255, 45, 85, 0.3)" },
          "50%": { boxShadow: "0 0 20px rgba(255, 45, 85, 0.6)" },
        },
      },
      animation: {
        "bar-fill": "bar-fill 0.8s ease-out forwards",
        "fade-up": "fade-up 0.5s ease-out forwards",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
