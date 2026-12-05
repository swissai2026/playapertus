import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		react(),
		babel({ presets: [reactCompilerPreset()] }),
		tailwindcss(),
		cloudflare({ persistState: process.env.STATE_DIR ? { path: process.env.STATE_DIR } : true }),
	],
	server: { host: true },
	// Game timers speed up on the test server; real play always runs at 1.
	// The test server can also answer for Apertus instantly with canned replies.
	define: {
		__TIME_SCALE__: JSON.stringify(Number(process.env.TIME_SCALE ?? 1)),
		__FAKE_APERTUS__: JSON.stringify(process.env.FAKE_APERTUS === "1"),
	},
	// Fonts stay separate files: cached on their own and fetched only by the style that uses them.
	build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
	// A second server (tests) keeps its own dependency cache next to its own state.
	cacheDir: process.env.STATE_DIR ? "node_modules/.vite-e2e" : undefined,
});
