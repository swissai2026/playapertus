/**
 * A dev server with its own local database, so test runs never write into
 * the data people browse in development. The database starts empty, or as a
 * copy of the development data for audits that need pages full of content.
 * Timers run TIME_SCALE (default 4) times faster and Apertus is faked unless
 * FAKE_APERTUS=0, e.g. `FAKE_APERTUS=0 TIME_SCALE=1 bun scripts/e2e.ts`.
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";

const STATE_DIR = ".wrangler/e2e";
const DEV_STATE_DIR = ".wrangler/state";

export async function startTestServer({ port = 5174, copyDevData = false } = {}): Promise<{ base: string; stop: () => void }> {
	rmSync(STATE_DIR, { recursive: true, force: true });
	if (copyDevData && existsSync(DEV_STATE_DIR)) cpSync(DEV_STATE_DIR, STATE_DIR, { recursive: true });
	const migrate = spawnSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", STATE_DIR], {
		encoding: "utf8",
	});
	if (migrate.status !== 0)
		throw new Error(`could not prepare the test database: ${migrate.error?.message ?? migrate.stderr.trim().split("\n").at(-1)}`);
	const server = spawn("npx", ["vite", "--port", String(port), "--strictPort", "--bypass-lock"], {
		// Game timers run faster and Apertus answers from canned replies, so a test game waits for neither;
		// FAKE_APERTUS=0 plays against the real model, TIME_SCALE=1 in real time.
		env: { ...process.env, STATE_DIR, TIME_SCALE: process.env.TIME_SCALE ?? "4", FAKE_APERTUS: process.env.FAKE_APERTUS ?? "1" },
		stdio: "ignore",
		detached: true,
	});
	// The whole process group: npx starts vite as a child of its own.
	const stop = () => {
		try {
			if (server.pid) process.kill(-server.pid);
		} catch {
			// Already gone.
		}
	};
	process.on("exit", stop);
	// The script ends when its own work ends; the exit hook then stops the server.
	server.unref();
	const base = `http://localhost:${port}`;
	for (const end = Date.now() + 60_000; Date.now() < end; ) {
		if (
			await fetch(base).then(
				(r) => r.ok,
				() => false,
			)
		)
			return { base, stop };
		await new Promise((resolve) => setTimeout(resolve, 300));
	}
	stop();
	throw new Error(`test server did not start on ${base}`);
}
