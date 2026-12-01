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
      fontFamily: { titre: ["Georgia", "serif"] },
    },
  },
  plugins: [],
};
