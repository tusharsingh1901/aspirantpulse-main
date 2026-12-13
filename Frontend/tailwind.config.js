/** @type {import('tailwindcss').Config} */

const token = (name) => `color-mix(in oklab, var(${name}) calc(<alpha-value> * 100%), transparent)`;

const mix = (name, toward, amount) =>
  `color-mix(in oklab, color-mix(in oklab, var(${name}) ${amount}%, var(${toward})) calc(<alpha-value> * 100%), transparent)`;

const neutral = {
  50: token("--color-paper"),
  100: token("--color-paper-2"),
  200: token("--color-rule"),
  300: token("--color-rule-2"),
  400: token("--color-muted"),
  500: token("--color-muted"),
  600: mix("--color-muted", "--color-ink", 55),
  700: token("--color-ink-2"),
  800: token("--color-ink-2"),
  900: token("--color-ink"),
  950: token("--color-ink"),
};

const family = (name) => ({
  50: mix(name, "--color-cotton", 8),
  100: mix(name, "--color-cotton", 14),
  200: mix(name, "--color-cotton", 26),
  300: mix(name, "--color-cotton", 42),
  400: mix(name, "--color-cotton", 75),
  500: token(name),
  600: token(name),
  700: mix(name, "--color-ink", 82),
  800: mix(name, "--color-ink", 68),
  900: mix(name, "--color-ink", 55),
  950: mix(name, "--color-ink", 40),
});

const ink = family("--color-ink-2");
const success = family("--color-success");
const error = family("--color-error");
const warn = family("--color-warn");

module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        white: token("--color-cotton"),
        black: token("--color-board"),
        paper: {
          DEFAULT: token("--color-paper"),
          2: token("--color-paper-2"),
          3: token("--color-paper-3"),
        },
        cotton: token("--color-cotton"),
        board: { DEFAULT: token("--color-board"), type: token("--color-board-type") },
        rule: { DEFAULT: token("--color-rule"), 2: token("--color-rule-2") },
        muted: token("--color-muted"),
        accent: { DEFAULT: token("--color-accent"), 2: token("--color-accent-2") },
        focus: token("--color-focus"),
        navy: {
          DEFAULT: token("--color-board"),
          hover: token("--color-ink-2"),
          muted: token("--color-muted"),
          line: token("--color-rule"),
        },
        primary: {
          DEFAULT: token("--color-ink"),
          hover: token("--color-ink-2"),
          light: token("--color-paper-2"),
          50: token("--color-paper-2"),
          100: token("--color-paper-3"),
          600: token("--color-ink"),
          700: token("--color-ink-2"),
        },
        secondary: { DEFAULT: token("--color-muted"), light: token("--color-paper-2") },
        ink: { DEFAULT: token("--color-ink"), 2: token("--color-ink-2"), muted: token("--color-muted") },
        surface: {
          DEFAULT: token("--color-cotton"),
          muted: token("--color-paper"),
          soft: token("--color-paper-2"),
        },
        border: { DEFAULT: token("--color-rule") },
        success: { DEFAULT: token("--color-success"), light: mix("--color-success", "--color-cotton", 12) },
        warning: { DEFAULT: token("--color-warn"), light: mix("--color-warn", "--color-cotton", 12) },
        danger: { DEFAULT: token("--color-error"), light: mix("--color-error", "--color-cotton", 10) },
        slate: neutral,
        gray: neutral,
        zinc: neutral,
        neutral,
        stone: neutral,
        blue: ink,
        sky: ink,
        indigo: ink,
        cyan: ink,
        violet: ink,
        purple: ink,
        teal: ink,
        fuchsia: ink,
        pink: error,
        emerald: success,
        green: success,
        lime: success,
        red: error,
        rose: error,
        amber: warn,
        orange: warn,
        yellow: warn,
      },
      fontFamily: {
        sans: ["var(--font-body)"],
        display: ["var(--font-display)"],
        mono: ["var(--font-outlier)"],
      },
      borderRadius: {
        card: "var(--radius-card)",
        button: "var(--radius-stock)",
        input: "var(--radius-input)",
        pill: "var(--radius-pill)",
      },
      boxShadow: {
        card: "var(--shadow-card)",
        "card-hover": "var(--shadow-card)",
        float: "var(--shadow-float)",
        soft: "var(--shadow-card)",
        glow: "none",
        stock: "var(--edge-stock), var(--cast-stock)",
      },
      backgroundImage: {
        "gradient-hero": "none",
        "gradient-ai": "none",
        "gradient-auth": "none",
        "gradient-brand": "none",
        "gradient-brand-hover": "none",
        "gradient-text": "none",
      },
      fontSize: {
        hero: ["var(--text-3xl)", { lineHeight: "1.08", letterSpacing: "var(--tracking-display)", fontWeight: "600" }],
        section: ["var(--text-xl)", { lineHeight: "1.2", letterSpacing: "var(--tracking-display)", fontWeight: "600" }],
      },
      maxWidth: {
        app: "var(--container)",
      },
      transitionDuration: {
        micro: "var(--dur-micro)",
        short: "var(--dur-short)",
      },
      transitionTimingFunction: {
        out: "var(--ease-out)",
      },
    },
  },
  plugins: [],
};
