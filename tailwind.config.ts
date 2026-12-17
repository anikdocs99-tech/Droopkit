import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--dk-border))",
        input: "hsl(var(--dk-input))",
        ring: "hsl(var(--dk-ring))",
        background: "hsl(var(--dk-background))",
        foreground: "hsl(var(--dk-foreground))",
        primary: {
          DEFAULT: "hsl(var(--dk-primary))",
          foreground: "hsl(var(--dk-primary-foreground))"
        },
        secondary: {
          DEFAULT: "hsl(var(--dk-secondary))",
          foreground: "hsl(var(--dk-secondary-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--dk-destructive))",
          foreground: "hsl(var(--dk-destructive-foreground))"
        },
        success: {
          DEFAULT: "hsl(var(--dk-success))",
          foreground: "hsl(var(--dk-success-foreground))"
        },
        info: {
          DEFAULT: "hsl(var(--dk-info))",
          foreground: "hsl(var(--dk-info-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--dk-muted))",
          foreground: "hsl(var(--dk-muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--dk-accent))",
          foreground: "hsl(var(--dk-accent-foreground))"
        },
        popover: {
          DEFAULT: "hsl(var(--dk-popover))",
          foreground: "hsl(var(--dk-popover-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--dk-card))",
          foreground: "hsl(var(--dk-card-foreground))"
        }
      },
      borderRadius: {
        lg: "var(--dk-radius)",
        md: "calc(var(--dk-radius) - 2px)",
        sm: "calc(var(--dk-radius) - 4px)"
      },
      boxShadow: {
        soft: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 8px 24px -12px rgb(15 23 42 / 0.12)"
      },
      keyframes: {
        "dk-fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" }
        },
        "dk-zoom-in": {
          from: { opacity: "0", transform: "scale(0.97)" },
          to: { opacity: "1", transform: "scale(1)" }
        },
        "dk-slide-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" }
        }
      },
      animation: {
        "dk-fade-in": "dk-fade-in 160ms ease-out",
        "dk-zoom-in": "dk-zoom-in 180ms ease-out",
        "dk-slide-up": "dk-slide-up 220ms ease-out both"
      }
    }
  },
  plugins: []
};

export default config;
