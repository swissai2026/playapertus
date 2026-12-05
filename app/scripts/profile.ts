/**
 * Counts React component renders while a real game plays, on a phone and on the big screen.
 * Needs a dev server (production builds carry no render flags), e.g.
 *
 *   TIME_SCALE=4 FAKE_APERTUS=1 npx vite --port 5197
 *   bun scripts/profile.ts --host http://localhost:5197 [--game bluff] [--bots 3]
 *
 * A hook installed before the page loads walks every React commit and counts the
 * components whose function ran. Output is the busiest components per step:
 * lobby, each game phase, a burst of reactions, and the big screen throughout.
 * With --findings it profiles the findings page on made-up data instead: load, hovering the map,
 * picking and clearing a canton, switching the map metric.
 */
import { spawn } from "node:child_process";
import { chromium, type Page } from "playwright";
import type { FindingsData } from "../src/shared/api";
import { CANTONS } from "../src/shared/cantons";
import { REASONS, TOPICS } from "../src/shared/evidence";
import { GAMES, type GameId } from "../src/shared/games";
import { pick } from "../src/shared/locale";
import { parseArgs } from "./args";

const args = parseArgs();
const base = args.get("host") ?? "http://localhost:5197";
const game = (args.get("game") ?? "bluff") as GameId;
const bots = Number(args.get("bots") ?? 3);
const top = Number(args.get("top") ?? 8);

type Counts = { commits: number; renders: Record<string, number> };

const HOOK = () => {
	const state = { commits: 0, renders: {} as Record<string, number> };
	(window as unknown as { __profile: typeof state }).__profile = state;
	const nameOf = (type: unknown): string => {
		const t = type as { displayName?: string; type?: unknown; render?: unknown } | null;
		if (!t) return "?";
		if (typeof t === "function")
			return (t as { displayName?: string; name: string }).displayName || (t as { name: string }).name || "anonymous";
		return t.displayName || nameOf(t.type ?? t.render);
	};
	const visit = (fiber: { tag: number; flags: number; subtreeFlags: number; type: unknown; child: unknown; sibling: unknown } | null) => {
		for (let f = fiber; f; f = f.sibling as typeof fiber) {
			const ran = (f.flags & 1) !== 0;
			if (ran && [0, 11, 14, 15].includes(f.tag)) {
				const name = nameOf(f.type);
				state.renders[name] = (state.renders[name] ?? 0) + 1;
			}
			if (ran || f.subtreeFlags & 1) visit(f.child as typeof fiber);
		}
	};
	(window as unknown as { __REACT_DEVTOOLS_GLOBAL_HOOK__: unknown }).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
		supportsFiber: true,
		renderers: new Map(),
		inject(renderer: unknown) {
			(this as { renderers: Map<number, unknown> }).renderers.set(1, renderer);
			return 1;
		},
		onCommitFiberRoot(_id: number, root: { current: never }) {
			state.commits++;
			visit(root.current);
		},
		onCommitFiberUnmount() {},
		onPostCommitFiberRoot() {},
		checkDCE() {},
	};
};

const snapshot = (page: Page): Promise<Counts> =>
	page.evaluate(() => structuredClone((window as never as { __profile: Counts }).__profile));

function diff(a: Counts, b: Counts): Counts {
	// A full reload (another agent saving a file) restarts the counters.
	if (b.commits < a.commits) return b;
	const renders: Record<string, number> = {};
	for (const [k, v] of Object.entries(b.renders)) if (v - (a.renders[k] ?? 0) > 0) renders[k] = v - (a.renders[k] ?? 0);
	return { commits: b.commits - a.commits, renders };
}

function report(label: string, seconds: number, d: Counts) {
	const total = Object.values(d.renders).reduce((s, n) => s + n, 0);
	const busiest = Object.entries(d.renders)
		.sort((x, y) => y[1] - x[1])
		.slice(0, top)
		.map(([k, v]) => `${k} ${v}`)
		.join(", ");
	console.log(
		`${label.padEnd(26)} ${seconds.toFixed(1).padStart(5)}s  commits ${String(d.commits).padStart(4)}  renders ${String(total).padStart(5)}  | ${busiest}`,
	);
}

function fakeFindings(): FindingsData {
	const agg = (i: number) => ({ n: 20 + ((i * 7) % 60), score: ((i * 37) % 100) / 100 });
	const day = 86_400_000;
	return {
		simulated: 0,
		totals: { rounds: 1234, score: 0.52, cantons: 26 },
		byCanton: CANTONS.map((c, i) => ({ canton: c.code, ...agg(i) })),
		byTopic: TOPICS.map((topic, i) => ({ topic, ...agg(i) })),
		lenses: [],
		byReason: REASONS.map((reason, i) => ({ reason, n: 3 + i })),
		byLanguage: ["fr", "de", "it", "rm"].map((language, i) => ({ language, ...agg(i) })),
		byModel: [{ model: "apertus", first: 0, ...agg(1) }],
		byLevel: [{ level: "medium", ...agg(1) }],
		compare: [{ model: "apertus", level: "medium", first: 0, ...agg(1) }],
		timeline: Array.from({ length: 42 }, (_, i) => ({ t: Date.now() - (42 - i) * day, ...agg(i) })),
		slips: [],
		nailed: [],
		contributors: CANTONS.map((c, i) => ({ canton: c.code, n: 1 + i })),
		cantonTopic: CANTONS.flatMap((c, i) => TOPICS.map((topic, j) => ({ canton: c.code, topic, ...agg(i + j) }))),
		placements: CANTONS.slice(0, 12).map((c, i) => ({ from: c.code, to: CANTONS[(i * 5) % 26]?.code ?? "ZH", n: 3 + i })),
		inference: {
			calls: 900,
			failed: 3,
			promptTokens: 1e6,
			completionTokens: 2e5,
			reasoningTokens: 0,
			cachedTokens: 0,
			avgLatency: 900,
			p50Latency: 800,
			p95Latency: 2400,
			retries: 5,
			byPurpose: [],
			byModel: [],
		},
	};
}

async function findings() {
	const browser = await chromium.launch();
	const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
	await context.addInitScript(HOOK);
	await context.addInitScript(
		(s) => localStorage.setItem("apertus-party", s),
		JSON.stringify({ onboarded: true, sound: false, locale: "en" }),
	);
	let fetched = 0;
	await context.route("**/api/findings*", (route) => {
		fetched++;
		if (args.has("log")) console.log("  findings request", new Date().toISOString().slice(17, 23));
		return route.fulfill({ json: fakeFindings() });
	});
	const page = await context.newPage();
	let mark: Counts = { commits: 0, renders: {} };
	let markAt = Date.now();
	const step = async (label: string) => {
		const now = await snapshot(page);
		report(`findings ${label}`, (Date.now() - markAt) / 1000, diff(mark, now));
		mark = now;
		markAt = Date.now();
	};
	await page.goto(`${base}/findings`);
	await page.waitForSelector("svg path[role=button]");
	await page.waitForTimeout(2500);
	await step("load");
	await page.waitForTimeout(Number(args.get("idle") ?? 0) * 1000);
	await step("idle");
	const paths = page.locator("svg path[role=button]");
	const count = await paths.count();
	for (let i = 0; i < Math.min(count, 12); i++)
		await paths
			.nth(i)
			.hover()
			.catch(() => {});
	await step("hover 12 cantons");
	await paths
		.nth(3)
		.click()
		.catch(() => {});
	await page.waitForTimeout(600);
	await step("pick canton");
	await page
		.getByRole("button", { name: /close/i })
		.first()
		.click()
		.catch(() => {});
	await page.waitForTimeout(600);
	await step("clear canton");
	await page
		.getByRole("radio", { name: /per capita|100/i })
		.first()
		.click()
		.catch(() => {});
	await page.waitForTimeout(600);
	await step("switch metric");
	console.log(`findings requests: ${fetched}`);
	await browser.close();
}

async function main() {
	if (args.has("findings")) return findings();
	const browser = await chromium.launch();
	const settings = JSON.stringify({ name: "Ana", canton: "VD", onboarded: true, sound: false, locale: "en", known: [game] });
	const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
	await phone.addInitScript(HOOK);
	await phone.addInitScript((s) => localStorage.setItem("apertus-party", s), settings);
	const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
	await tv.addInitScript(HOOK);
	await tv.addInitScript((s) => localStorage.setItem("apertus-party", s), settings);
	const host = await phone.newPage();
	const screen = await tv.newPage();
	host.on("pageerror", (e) => console.error("page error:", e.message));

	await host.goto(base);
	await host.getByRole("button", { name: /party/i }).first().click();
	await host.waitForURL(/\/p\/[A-Z]{4}/);
	const code = host.url().match(/\/p\/([A-Z]{4})/)?.[1] as string;
	await screen.goto(`${base}/p/${code}?screen=1`);
	const start = host.getByRole("button", { name: /^start/i }).last();
	await start.waitFor({ timeout: 30_000 });

	const botProcess = spawn(
		"bun",
		["scripts/bots.ts", "--code", code, "--players", String(bots), "--game", game, "--host", new URL(base).host, "--fast"],
		{ stdio: "ignore" },
	);
	process.on("exit", () => botProcess.kill());
	await host
		.waitForFunction((n) => document.querySelectorAll("li svg[role=img], li img").length >= n + 1, bots, { timeout: 20_000 })
		.catch(() => {});
	await host.waitForTimeout(1500);

	const stageOf = () =>
		host
			.locator("[data-swap]")
			.first()
			.getAttribute("data-swap")
			.catch(() => null);

	const hostStart = await snapshot(host);
	const screenStart = await snapshot(screen);
	let mark = hostStart;
	let markAt = Date.now();
	const step = async (label: string) => {
		const now = await snapshot(host);
		report(`phone ${label}`, (Date.now() - markAt) / 1000, diff(mark, now));
		mark = now;
		markAt = Date.now();
	};

	await host.locator("button[aria-pressed]", { hasText: pick(GAMES[game].name, "en") }).click();
	await step("lobby");
	await start.click();

	let last = "";
	let reacted = false;
	const end = Date.now() + 3 * 60_000;
	while (Date.now() < end) {
		await host.waitForTimeout(200);
		const current = (await stageOf()) ?? "";
		if (current !== last && last !== "") await step(last);
		if (current !== last) console.log("  stage", current);
		last = current;
		const ready = host.getByRole("button", { name: /ready|got it|let's go/i });
		if (current === "intro" && (await ready.count()))
			await ready
				.first()
				.click({ timeout: 2000 })
				.catch(() => {});
		const textarea = host.locator("textarea");
		if (await textarea.isVisible().catch(() => false))
			await textarea
				.fill("chuis à la bourre")
				.then(() => textarea.press("Enter"))
				.catch(() => {});
		if (!reacted && current.includes("-2-")) {
			reacted = true;
			const before = await snapshot(host);
			const at = Date.now();
			const buttons = host.getByRole("toolbar").getByRole("button");
			for (let i = 0; i < 10; i++) {
				await buttons
					.nth(i % 5)
					.click({ timeout: 1000 })
					.catch(() => {});
				await host.waitForTimeout(100);
			}
			report("phone 10 reactions", (Date.now() - at) / 1000, diff(before, await snapshot(host)));
			mark = await snapshot(host);
			markAt = Date.now();
		}
		if (current === "podium") {
			await host.waitForTimeout(2500);
			break;
		}
	}
	await step(last || "end");
	report("screen whole game", 0, diff(screenStart, await snapshot(screen)));
	botProcess.kill();
	await browser.close();
}

await main();
