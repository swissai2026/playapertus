/**
 * Plays full games in a real browser (phone viewport, or --desktop) as the host, with
 * headless bots filling each room, and screenshots every phase. With --a11y,
 * each phase is also audited for WCAG AA; any violation fails the run.
 * One fresh server with its own database serves every game unless --host names one
 * (the test server runs timers 4x faster with canned Apertus replies; see test-server.ts).
 * Several games run concurrently, each in its own browser context, party and bots,
 * writing to ${out}/${game}/. A single game writes straight to ${out}.
 * Exits non-zero if any game failed or any accessibility violation was found.
 *
 *   bun scripts/e2e.ts [--game impostor | bluff,cliche | all] [--bots 2] [--style fete] [--scheme dark]
 *                      [--screen] [--tv 1280x720] [--locale fr] [--out /tmp/e2e] [--a11y] [--desktop] [--walk] [--motion]
 *                      [--host http://localhost:5173]
 *
 * Entrance animations are skipped (reduced motion) unless --motion.
 * --walk scrolls the whole /me page first so every card has animated in before its screenshot.
 * FAKE_APERTUS=0 and TIME_SCALE=1 in the environment play against the real model in real time.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { type Browser, chromium, type Page } from "playwright";
import { de } from "../src/client/i18n/de";
import { en } from "../src/client/i18n/en";
import { fr } from "../src/client/i18n/fr";
import { it } from "../src/client/i18n/it";
import { canton } from "../src/shared/cantons";
import { GAME_IDS, GAMES, type GameId } from "../src/shared/games";
import { isLocale, pick } from "../src/shared/locale";
import { parseArgs } from "./args";
import { audit, settle } from "./axe";
import { startTestServer } from "./test-server";

interface Options {
	base: string;
	bots: number;
	style: string;
	scheme: string;
	out: string;
	locale: "en" | "fr" | "de" | "it";
	a11y: boolean;
	desktop: boolean;
	screen: boolean;
	/** Viewport of the TV screen, as WIDTHxHEIGHT. */
	tv: { width: number; height: number };
	walk: boolean;
	/** Play entrance animations in full instead of asking the browser for reduced motion. */
	motion: boolean;
	/** Prefix every log line with the game, so concurrent games stay readable. */
	tag: boolean;
}

interface Outcome {
	game: GameId;
	ok: boolean;
	violations: number;
	missed?: number;
	error?: string;
	seconds: number;
}

function tvSize(arg: string | undefined): { width: number; height: number } {
	const [width, height] = (arg ?? "1920x1080").split("x").map(Number);
	return { width: width || 1920, height: height || 1080 };
}

const bots: ChildProcess[] = [];
// The bots belong to this run: a failed step must not leave them playing on.
process.on("exit", () => {
	for (const b of bots) b.kill();
});

export async function playGame(browser: Browser, game: GameId, options: Options): Promise<Outcome> {
	const started = Date.now();
	const { base, style, scheme, locale } = options;
	const out = options.tag ? `${options.out}/${game}` : options.out;
	const t = { en, fr, de, it }[locale];
	const log = (...parts: unknown[]) => console.log(...(options.tag ? [`[${game}]`, ...parts] : parts));
	let violations = 0;
	let missed = 0;
	const contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
	let page: Page | null = null;
	let botProcess: ChildProcess | null = null;
	try {
		// The host plays on a phone, or on a laptop with --desktop.
		const reducedMotion = options.motion ? "no-preference" : "reduce";
		const phone = await browser.newContext(
			options.desktop
				? { viewport: { width: 1440, height: 900 }, reducedMotion }
				: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion },
		);
		contexts.push(phone);
		page = await phone.newPage();
		const host = page;
		host.on("pageerror", (e) => console.error(`[${game}] page error:`, e.message));
		host.on("console", (m) => m.type() === "error" && console.error(`[${game}] console:`, m.text()));

		await phone.addInitScript(
			([s, c, l]) =>
				localStorage.setItem(
					"apertus-party",
					JSON.stringify({ style: s, scheme: c, locale: l, name: "Ana", canton: "VD", onboarded: true, sound: false, musicOn: false }),
				),
			[style, scheme, locale],
		);
		await host.goto(base);
		await host.getByRole("button", { name: t.home.create }).click({ timeout: 10_000 });
		await host.waitForURL(/\/p\/[A-Z]{4}/);
		const code = host.url().match(/\/p\/([A-Z]{4})/)?.[1] as string;
		log("party", code);

		let screen: Page | null = null;
		if (options.screen) {
			const tv = await browser.newContext({ viewport: options.tv, reducedMotion });
			contexts.push(tv);
			screen = await tv.newPage();
			await tv.addInitScript(
				([s, c]) => localStorage.setItem("apertus-party", JSON.stringify({ style: s, scheme: c, sound: false, musicOn: false })),
				[style, scheme],
			);
			await screen.goto(`${base}/p/${code}?screen=1`);
		}

		// The browser must join first so it hosts; bots otherwise race it and one of them hosts.
		const lobby = host.locator('[data-swap="lobby"]');
		await lobby.getByText(t.party.youAreHost).waitFor({ timeout: 30_000 });
		const startButton = lobby.getByRole("button", { name: new RegExp(`^${t.party.start}`, "i") }).last();

		botProcess = spawn(
			"bun",
			["scripts/bots.ts", "--code", code, "--players", String(options.bots), "--game", game, "--host", new URL(base).host, "--fast"],
			{ stdio: "ignore" },
		);
		bots.push(botProcess);

		let shot = 0;
		/** Violations already reported, so a phase that repeats each round reports once. */
		const reported = new Set<string>();
		const audited = new Map<string, number>();
		const check = async (name: string) => {
			// A phase that repeats each round is audited for its first two rounds only.
			const n = (audited.get(name) ?? 0) + 1;
			audited.set(name, n);
			if (n > 2) return;
			for (const [view, p] of [
				["phone", host],
				["tv", screen],
			] as const) {
				if (!p) continue;
				for (const f of await audit(p)) {
					const key = `${view} ${f.rule} ${f.target}`;
					if (reported.has(key)) continue;
					reported.add(key);
					log(`  a11y [${view} ${name}] ${f.rule}: ${f.help}\n    ${f.html}`);
				}
			}
		};
		/** Screenshot once nothing is still animating in. */
		const shoot = async (name: string) => {
			shot += 1;
			const file = `${out}/${String(shot).padStart(2, "0")}-${name}.png`;
			await settle(host).catch(() => {});
			await host.screenshot({ path: file });
			if (screen) {
				await settle(screen).catch(() => {});
				await screen.screenshot({ path: file.replace(".png", "-tv.png") });
			}
			log(`${((Date.now() - started) / 1000).toFixed(1)}s`, file);
		};
		/** Audits run after the host has moved, so they never eat into a phase's time. */
		const audit_ = async (name: string) => {
			if (options.a11y) await check(name);
		};
		/** A move belongs to one phase: if it ended first, the miss is logged and play goes on. */
		const move = async (name: string, phase: string, step: () => Promise<unknown>): Promise<boolean> => {
			try {
				if ((await stageOf()) !== phase) throw new Error("the phase had already changed");
				await step();
				return true;
			} catch (e) {
				missed += 1;
				log(`  missed ${name}: ${String(e).split("\n")[0]}`);
				return false;
			}
		};
		const stageOf = async () =>
			(await host
				.locator("[data-swap]")
				.first()
				.getAttribute("data-swap")
				.catch(() => null)) ?? "";

		// Everyone is in the room once the host sees one avatar per bot plus their own.
		await host
			.waitForFunction((n) => document.querySelectorAll("li img, li svg[role=img]").length >= n + 1, options.bots, { timeout: 20_000 })
			.catch(() => {});
		await host.locator("button[aria-pressed]", { hasText: pick(GAMES[game].name, locale) }).click({ timeout: 5000 });
		await shoot("lobby");
		await audit_("lobby");
		await startButton.click({ timeout: 5000 });
		// From here on every action waits seconds, not the default 30: phases are short.
		host.setDefaultTimeout(3000);
		// A full page load mid-game is the dev server reloading after a source edit, not the game.
		host.on("framenavigated", (f) => f === host.mainFrame() && log("  page navigated:", new URL(f.url()).pathname));

		const seen = new Set<string>();
		let boards = 0;
		const deadline = Date.now() + 4 * 60_000;
		let finished = false;
		/** One look at the screen: do whatever the current phase asks of the host. Returns true at the podium. */
		const tick = async (): Promise<boolean> => {
			const current = await stageOf();
			// The lobby stays mounted while it fades out; its game cards are not a vote.
			if (current === "lobby" || current === "") return false;
			const ready = host.getByRole("button", { name: t.howTo.ready });
			if (current === "intro" && !seen.has("intro") && (await ready.count())) {
				seen.add("intro");
				await shoot("intro");
				await move("ready", current, () => ready.click());
				await audit_("intro");
				return false;
			}
			const textarea = host.locator("textarea");
			if (await textarea.isVisible()) {
				const key = `write-${await host.locator(".label").first().textContent()}`;
				if (!seen.has(key)) {
					seen.add(key);
					await shoot("write");
					const sent = await move("write", current, async () => {
						await textarea.fill(game === "cliche" ? "slow" : "chuis à la bourre, commande-moi une bière stp");
						await host.getByRole("button", { name: t.party.send }).click();
						await textarea.waitFor({ state: "hidden" });
					});
					if (sent) await shoot("sent");
					await audit_(sent ? "sent" : "write");
				}
				return false;
			}
			if (await host.locator("select").isVisible()) {
				const key = `guess-${current}`;
				if (!seen.has(key)) {
					seen.add(key);
					await shoot("guess");
					await move("guess", current, async () => {
						await host.getByRole("button", { name: pick(canton("BE").name, locale) }).click();
						await host.getByRole("button", { name: t.games.wherefrom.lockIn }).click();
					});
					await audit_("guess");
				}
				return false;
			}
			const cards = host.locator("button.card:not([disabled])");
			if ((await cards.count()) > 1 && !(await host.locator(".ring-pop").count())) {
				const key = `vote-${await host.locator(".label").first().textContent()}`;
				if (!seen.has(key)) {
					seen.add(key);
					await shoot("vote");
					await move("vote", current, () => cards.first().click());
					await audit_("vote");
				}
				return false;
			}
			if (current.endsWith("-reveal")) {
				const key = `reveal-${current}`;
				if (!seen.has(key)) {
					seen.add(key);
					// The first reveal of the game gets one flag with a reason, which the big screen counts.
					if (!seen.has("flagged")) {
						seen.add("flagged");
						const flagged = await move("flag", current, async () => {
							await host.getByRole("button", { name: t.flag.button }).click();
							await host.getByRole("button", { name: t.flag.reasons.meaning }).click();
							await host.getByRole("button", { name: t.flag.on }).waitFor();
							if (screen) await screen.getByText(t.flag.count(1)).waitFor({ timeout: 3000 });
						});
						await shoot(flagged ? "flagged" : "reveal");
						if (flagged) await audit_("flagged");
					} else await shoot("reveal");
					await audit_("reveal");
				}
			}
			// The scoreboard lasts a second or two on the test server: both views are shot at once, without waiting
			// for animations, and a shot only counts if the board was still up. Two boards are kept and audited.
			if (current.endsWith("-scores") && !seen.has(current) && boards < 2) {
				seen.add(current);
				const file = `${out}/${String(shot + 1).padStart(2, "0")}-scores.png`;
				const tv = file.replace(".png", "-tv.png");
				await Promise.all([host.screenshot({ path: file }), screen?.screenshot({ path: tv })]);
				if ((await stageOf()) === current) {
					shot += 1;
					boards += 1;
					log(`${((Date.now() - started) / 1000).toFixed(1)}s`, file);
					await audit_("scores");
				} else {
					rmSync(file, { force: true });
					rmSync(tv, { force: true });
					log("  the scoreboard ended before its screenshot");
				}
			}
			if (await host.getByRole("button", { name: t.party.playAgain }).count()) {
				await shoot("podium");
				await audit_("podium");
				return true;
			}
			return false;
		};
		while (Date.now() < deadline) {
			await host.waitForTimeout(150);
			try {
				if (await tick()) {
					finished = true;
					break;
				}
			} catch (e) {
				// A phase that ended under a read of the page: look again.
				log(`  skipped a tick: ${String(e).split("\n")[0]}`);
			}
		}
		if (!finished) throw new Error("the game did not reach the podium in time");

		// The host's own page afterwards: their contributions should be there.
		host.setDefaultTimeout(15_000);
		// A dev-server reload can abort the first navigation; once more settles it.
		await host.goto(`${base}/me`).catch(() => host.goto(`${base}/me`));
		await host.waitForLoadState("networkidle", { timeout: 10_000 });
		if (options.walk) {
			// Cards animate in when scrolled into view; walk the page once so the full screenshot shows them.
			for (let y = 0; y < (await host.evaluate(() => document.body.scrollHeight)); y += 600) {
				await host.evaluate((top) => window.scrollTo(0, top), y);
				await host.waitForTimeout(60);
			}
		}
		await settle(host);
		const me = `${out}/${String(shot + 1).padStart(2, "0")}-me.png`;
		await host.screenshot({ path: me, fullPage: true });
		log(me);
		violations = reported.size;
		if (options.a11y) log(`${violations} accessibility violations`);
		if (missed) log(`${missed} missed moves`);
		return { game, ok: violations === 0, violations, missed, seconds: (Date.now() - started) / 1000 };
	} catch (error) {
		const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
		await page?.screenshot({ path: `${out}/failed.png` }).catch(() => {});
		return { game, ok: false, violations, missed, error: message, seconds: (Date.now() - started) / 1000 };
	} finally {
		botProcess?.kill();
		for (const c of contexts) await c.close().catch(() => {});
	}
}

if (import.meta.main) {
	const args = parseArgs();
	const locale = args.get("locale") ?? "en";
	if (!isLocale(locale)) throw new Error(`unknown locale ${locale}`);
	const choice = args.get("game") ?? "impostor";
	const games = (choice === "all" ? [...GAME_IDS] : choice.split(",")) as GameId[];
	for (const g of games) if (!GAME_IDS.includes(g)) throw new Error(`unknown game ${g}`);

	const started = Date.now();
	// Against a given server, or a fresh isolated one so test rounds stay out of the dev data.
	const base = args.get("host") ?? (await startTestServer()).base;
	console.log(`server ready after ${((Date.now() - started) / 1000).toFixed(1)}s`);
	const browser = await chromium.launch();
	const options: Options = {
		base,
		bots: Number(args.get("bots") ?? 2),
		style: args.get("style") ?? "fete",
		scheme: args.get("scheme") ?? "light",
		out: args.get("out") ?? "/tmp/e2e",
		locale,
		a11y: args.has("a11y"),
		desktop: args.has("desktop"),
		screen: args.has("screen"),
		tv: tvSize(args.get("tv")),
		walk: args.has("walk"),
		motion: args.has("motion"),
		tag: games.length > 1,
	};
	const outcomes = await Promise.all(games.map((g) => playGame(browser, g, options)));
	await browser.close();

	console.log("");
	for (const o of outcomes) {
		const a11y = options.a11y ? `  a11y violations: ${o.violations}` : "";
		console.log(
			`${o.ok ? "ok  " : "FAIL"} ${o.game.padEnd(10)} ${o.seconds.toFixed(1)}s${a11y}  missed moves: ${o.missed}${o.error ? `  ${o.error}` : ""}`,
		);
	}
	console.log(`total ${((Date.now() - started) / 1000).toFixed(1)}s`);
	process.exit(outcomes.every((o) => o.ok) ? 0 : 1);
}
