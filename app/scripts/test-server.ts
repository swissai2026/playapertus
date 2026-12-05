/**
 * A dev server with its own fresh local database, so test runs never write
 * into the data people browse in development.
 */
import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";

const STATE_DIR = ".wrangler/e2e";

export async function startTestServer(port = 5174): Promise<{ base: string; stop: () => void }> {
	rmSync(STATE_DIR, { recursive: true, force: true });
	const migrate = spawnSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", STATE_DIR], {
		stdio: "ignore",
	});
	if (migrate.status !== 0) throw new Error("could not prepare the test database");
	const server = spawn("npx", ["vite", "--port", String(port), "--strictPort", "--bypass-lock"], {
		env: { ...process.env, STATE_DIR },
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
