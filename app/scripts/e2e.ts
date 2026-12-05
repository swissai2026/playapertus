/**
 * Plays a full game in a real browser (phone viewport, or --desktop) as the host, with
 * headless bots filling the room, and screenshots every phase. With --a11y,
 * each phase is also audited for WCAG AA; any violation fails the run.
 * Runs on a fresh server with its own database unless --host names one.
 *
 *   bun scripts/e2e.ts [--game impostor] [--bots 2] [--style fete] [--scheme dark] [--screen] [--locale fr] [--out /tmp/e2e] [--a11y] [--desktop] [--host http://localhost:5173]
 */
import { spawn } from "node:child_process";
import { chromium, type Page } from "playwright";
import { de } from "../src/client/i18n/de";
import { en } from "../src/client/i18n/en";
import { fr } from "../src/client/i18n/fr";
import { it } from "../src/client/i18n/it";
import { canton } from "../src/shared/cantons";
import { GAMES, type GameId } from "../src/shared/games";
import { isLocale, pick } from "../src/shared/locale";
import { parseArgs } from "./args";
import { audit } from "./axe";
import { startTestServer } from "./test-server";

const args = parseArgs();

// Against a given server, or a fresh isolated one so test rounds stay out of the dev data.
const base = args.get("host") ?? (await startTestServer()).base;
const game = (args.get("game") ?? "impostor") as GameId;
const bots = Number(args.get("bots") ?? 2);
const style = args.get("style") ?? "fete";
const scheme = args.get("scheme") ?? "light";
const out = args.get("out") ?? "/tmp/e2e";
const locale = args.get("locale") ?? "en";
if (!isLocale(locale)) throw new Error(`unknown locale ${locale}`);
const t = { en, fr, de, it }[locale];

const browser = await chromium.launch();
// The host plays on a phone, or on a laptop with --desktop.
const phone = await browser.newContext(
	args.has("desktop") ? { viewport: { width: 1440, height: 900 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 },
);
const page = await phone.newPage();
page.on("pageerror", (e) => console.error("page error:", e.message));
page.on("console", (m) => m.type() === "error" && console.error("console:", m.text()));

await page.goto(base);
await page.evaluate(
	([s, c, l]) =>
		localStorage.setItem(
			"apertus-party",
			JSON.stringify({ style: s, scheme: c, locale: l, name: "Ana", canton: "VD", onboarded: true, sound: false }),
		),
	[style, scheme, locale],
);
await page.goto(base);
await page.getByRole("button", { name: t.home.create }).click();
await page.waitForURL(/\/p\/[A-Z]{4}/);
const code = page.url().match(/\/p\/([A-Z]{4})/)?.[1] as string;
console.log("party", code);

let screen: Page | null = null;
if (args.has("screen")) {
	const tv = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
	screen = await tv.newPage();
	await screen.goto(base);
	await screen.evaluate(
		([s, c]) => localStorage.setItem("apertus-party", JSON.stringify({ style: s, scheme: c, sound: false })),
		[style, scheme],
	);
	await screen.goto(`${base}/p/${code}?screen=1`);
}

// The browser must join first so it hosts; bots otherwise race it and one of them hosts.
const startButton = page.getByRole("button", { name: new RegExp(`^${t.party.start}`, "i") }).last();
await startButton.waitFor({ timeout: 30_000 });

const botProcess = spawn(
	"bun",
	["scripts/bots.ts", "--code", code, "--players", String(bots), "--game", game, "--host", new URL(base).host],
	{ stdio: "inherit" },
);
// The bots belong to this run: a failed step must not leave them playing on.
process.on("exit", () => botProcess.kill());

let shot = 0;
async function capture(name: string) {
	shot += 1;
	const file = `${out}/${String(shot).padStart(2, "0")}-${name}.png`;
	await page.screenshot({ path: file });
	if (screen) await screen.screenshot({ path: file.replace(".png", "-tv.png") });
	console.log(file);
	if (args.has("a11y")) await check(name);
}

/** Violations already reported, so a phase that repeats each round reports once. */
const reported = new Set<string>();
async function check(name: string) {
	for (const [view, p] of [
		["phone", page],
		["tv", screen],
	] as const) {
		if (!p) continue;
		for (const f of await audit(p)) {
			const key = `${view} ${f.rule} ${f.target}`;
			if (reported.has(key)) continue;
			reported.add(key);
			console.log(`  a11y [${view} ${name}] ${f.rule}: ${f.help}\n    ${f.html}`);
		}
	}
}

await page
	.waitForFunction((n) => document.querySelectorAll("li img, li svg[role=img]").length >= n + 1, bots, { timeout: 20_000 })
	.catch(() => {});
await page.waitForTimeout(800);
await page.locator("button[aria-pressed]", { hasText: pick(GAMES[game].name, locale) }).click();
await capture("lobby");
await startButton.click();

const seen = new Set<string>();
const deadline = Date.now() + 8 * 60_000;
while (Date.now() < deadline) {
	await page.waitForTimeout(700);
	const current =
		(await page
			.locator("[data-swap]")
			.first()
			.getAttribute("data-swap")
			.catch(() => null)) ?? "";
	const ready = page.getByRole("button", { name: t.howTo.ready });
	if (current === "intro" && !seen.has("intro") && (await ready.count())) {
		seen.add("intro");
		await page.waitForTimeout(1500);
		await capture("intro");
		await ready.click();
		continue;
	}
	const textarea = page.locator("textarea");
	if (await textarea.isVisible().catch(() => false)) {
		const key = `write-${await page.locator(".label").first().textContent()}`;
		if (!seen.has(key)) {
			seen.add(key);
			await capture("write");
			await textarea.fill(game === "cliche" ? "slow" : "chuis à la bourre, commande-moi une bière stp");
			await page.getByRole("button", { name: t.party.send }).click();
			await page.waitForTimeout(400);
			await capture("sent");
		}
		continue;
	}
	const select = page.locator("select");
	if (await select.isVisible().catch(() => false)) {
		const key = `guess-${current}`;
		if (!seen.has(key)) {
			seen.add(key);
			await page.getByRole("button", { name: pick(canton("BE").name, locale) }).click({ timeout: 5000 });
			await page.waitForTimeout(300);
			await capture("guess");
			await page.getByRole("button", { name: t.games.wherefrom.lockIn }).click();
		}
		continue;
	}
	const options = page.locator("button.card:not([disabled])");
	if ((await options.count()) > 1 && !(await page.locator(".ring-pop").count())) {
		const key = `vote-${await page.locator(".label").first().textContent()}`;
		if (!seen.has(key)) {
			seen.add(key);
			await capture("vote");
			await options.first().click();
		}
		continue;
	}
	const stage =
		(await page
			.locator("[data-swap]")
			.first()
			.getAttribute("data-swap")
			.catch(() => null)) ?? "";
	if (stage.endsWith("-reveal")) {
		const key = `reveal-${stage}`;
		if (!seen.has(key)) {
			seen.add(key);
			await page.waitForTimeout(3500);
			await capture("reveal");
		}
	}
	if (await page.getByRole("button", { name: t.party.playAgain }).count()) {
		await page.waitForTimeout(2500);
		await capture("podium");
		break;
	}
}

// The host's own page afterwards: their contributions should be there.
await page.goto(`${base}/me`);
await page.waitForTimeout(1500);
// Cards animate in when scrolled into view; walk the page once so the full screenshot shows them.
for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) {
	await page.evaluate((top) => window.scrollTo(0, top), y);
	await page.waitForTimeout(150);
}
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/${String(shot + 1).padStart(2, "0")}-me.png`, fullPage: true });
console.log(`${out}/${String(shot + 1).padStart(2, "0")}-me.png`);
await browser.close();
if (args.has("a11y")) console.log(`${reported.size} accessibility violations`);
process.exit(reported.size ? 1 : 0);
