/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Vert profond et tons pierre : ils font ressortir la couleur chaude du bois.
        vert: { 900: "#14302a", 700: "#1f4a3c", 500: "#5d6b64" },
        pierre: { 100: "#eceee8", 300: "#d8dcd3" },
        ivoire: "#f7f6f2",
        or: "#b8893a",
        piVert: "#2f7d4f",
      },
      keyframes: {
        inLeft: { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(0)" } },
        inRight: { from: { transform: "translateX(100%)" }, to: { transform: "translateX(0)" } },
        outRight: { from: { transform: "translateX(0)" }, to: { transform: "translateX(100%)" } },
        outLeft: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-100%)" } },
      },
      animation: {
        inLeft: "inLeft 700ms ease-in-out both",
        inRight: "inRight 700ms ease-in-out both",
        outRight: "outRight 700ms ease-in-out both",
        outLeft: "outLeft 700ms ease-in-out both",
      },
      fontFamily: { titre: ["Georgia", "serif"] },
    },
  },
  plugins: [],
};
