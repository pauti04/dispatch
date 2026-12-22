/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["var(--font-head)"],
        serif: ["var(--font-body)"],
        sans: ["var(--font-sans)"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      colors: {
        paper: "#eeeae0",
        ink: { DEFAULT: "#1b1a17", dim: "#3a3731" },
        muted: "#5d584d",
        spot: "#8f1d14",
        rule: "#aaa495",
      },
    },
  },
  plugins: [],
};
