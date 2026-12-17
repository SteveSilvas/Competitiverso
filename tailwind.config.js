/** @type {import('tailwindcss').Config} */
module.exports = {
	darkMode: "class",
	content: ["./src/**/*.{js,jsx,ts,tsx}"],
	presets: [require("nativewind/preset")],
	theme: {
		extend: {
			colors: {
				space: {
					deep: "#111318",
					bg: "#1D222D",
					surface: "#262D3D",
					border: "#364056",
				},
				pastel: {
					mint: "#B5EAD7",
					lavender: "#C7CEEA",
					coral: "#F4A29E",
					sky: "#A2D2FF",
					lilac: "#DCD3FF",
				},
			},
		},
	},
	plugins: [],
};