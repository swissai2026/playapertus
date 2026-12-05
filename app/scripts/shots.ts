/**
 * Screenshots of pages in every site style, for visual review.
 *
 *   bun scripts/shots.ts [--styles fete,retro] [--schemes light,dark] [--pages /,/data] [--out /tmp/shots] [--phone] [--host http://localhost:5173]
 */
import { chromium } from "playwright";
import { STYLE_IDS } from "../src/shared/look";
import { parseArgs } from "./args";
import { startTestServer } from "./test-server";

const args = parseArgs();

const base = args.get("host") ?? (await startTestServer({ copyDevData: true })).base;
const styles = (args.get("styles") ?? STYLE_IDS.join(",")).split(",");
const schemes = (args.get("schemes") ?? "light").split(",");
const pages = (args.get("pages") ?? "/").split(",");
const out = args.get("out") ?? "/tmp/shots";
const phone = args.has("phone");
const locale = args.get("locale") ?? "en";

const browser = await chromium.launch();
const context = await browser.newContext({
	viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
	deviceScaleFactor: phone ? 2 : 1,
	reducedMotion: "reduce",
});
const page = await context.newPage();
page.on("pageerror", (e) => console.error("page error:", e.message));
page.on("console", (m) => m.type() === "error" && console.error("console:", m.text()));

for (const style of styles) {
	for (const scheme of schemes) {
		await page.goto(base);
		await page.evaluate(
			([s, c, l]) => {
				const key = "apertus-party";
				const current = JSON.parse(localStorage.getItem(key) ?? "{}");
				localStorage.setItem(
					key,
					JSON.stringify({ ...current, style: s, scheme: c, locale: l, name: current.name || "Tester", onboarded: true, sound: false }),
				);
			},
			[style, scheme, locale],
		);
		for (const path of pages) {
			await page.goto(base + path, { waitUntil: "networkidle" });
			await page.waitForTimeout(600);
			if (args.has("full")) {
				// Cards animate in when scrolled into view; walk the page once so the full screenshot shows them.
				for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += 600) {
					await page.evaluate((top) => window.scrollTo(0, top), y);
					await page.waitForTimeout(60);
				}
				await page.evaluate(() => window.scrollTo(0, 0));
				await page.waitForTimeout(400);
			}
			const file = `${out}/${style}-${scheme}${path.replaceAll("/", "_") || "_home"}${phone ? "-phone" : ""}.png`;
			await page.screenshot({ path: file, fullPage: args.has("full") });
			console.log(file);
		}
	}
}
await browser.close();
