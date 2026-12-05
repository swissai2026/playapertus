/**
 * A dev server with its own local database, so test runs never write into
 * the data people browse in development. The database starts empty, or as a
 * copy of the development data for audits that need pages full of content.
 * Each run takes a free port and its own database, so runs in parallel never
 * share state. Timers run TIME_SCALE (default 4) times faster and Apertus is
 * faked unless FAKE_APERTUS=0, e.g. `FAKE_APERTUS=0 TIME_SCALE=1 bun scripts/e2e.ts`.
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";
import { createServer } from "node:net";

const DEV_STATE_DIR = ".wrangler/state";

/** A port nothing listens on right now. */
function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const probe = createServer();
		probe.once("error", reject);
		probe.listen(0, () => {
			const address = probe.address();
			probe.close(() => (address && typeof address === "object" ? resolve(address.port) : reject(new Error("no free port"))));
		});
	});
}

export async function startTestServer({ port = 0, copyDevData = false } = {}): Promise<{ base: string; stop: () => void }> {
	const chosen = port || (await freePort());
	const stateDir = `.wrangler/e2e/${chosen}`;
	rmSync(stateDir, { recursive: true, force: true });
	if (copyDevData && existsSync(DEV_STATE_DIR)) cpSync(DEV_STATE_DIR, stateDir, { recursive: true });
	const migrate = spawnSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", stateDir], {
		encoding: "utf8",
	});
	if (migrate.status !== 0)
		throw new Error(`could not prepare the test database: ${migrate.error?.message ?? migrate.stderr.trim().split("\n").at(-1)}`);
	const server = spawn("npx", ["vite", "--port", String(chosen), "--strictPort", "--bypass-lock"], {
		// Game timers run faster and Apertus answers from canned replies, so a test game waits for neither;
		// FAKE_APERTUS=0 plays against the real model, TIME_SCALE=1 in real time.
		env: { ...process.env, STATE_DIR: stateDir, TIME_SCALE: process.env.TIME_SCALE ?? "4", FAKE_APERTUS: process.env.FAKE_APERTUS ?? "1" },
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
		rmSync(stateDir, { recursive: true, force: true });
	};
	process.on("exit", stop);
	// The script ends when its own work ends; the exit hook then stops the server.
	server.unref();
	const base = `http://localhost:${chosen}`;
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
