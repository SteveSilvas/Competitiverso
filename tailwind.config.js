const { colors } = require("./src/theme/colors");

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Fundos e superfícies -> bg-space-bg, bg-space-deep, bg-surface, border-border
        space: {
          deep: colors.spaceDeep,
          bg: colors.spaceBg,
          surface: colors.surface,
          border: colors.border,
        },
        surface: colors.surface,
        border: colors.border,
        // Tons pastéis -> bg-pastel-mint, text-pastel-lavender, ...
        pastel: {
          mint: colors.pastelMint,
          lavender: colors.pastelLavender,
          peach: colors.pastelPeach,
          sky: colors.pastelSky,
          rose: colors.pastelRose,
          coral: colors.pastelCoral,
          lilac: colors.pastelLilac,
        },
        // Tabuleiro de xadrez -> bg-board-light, bg-board-dark
        board: {
          light: colors.boardLight,
          dark: colors.boardDark,
        },
        // Tipografia -> text-text-primary, text-text-secondary
        text: {
          primary: colors.textPrimary,
          secondary: colors.textSecondary,
        },
      },
    },
  },
  plugins: [],
};
