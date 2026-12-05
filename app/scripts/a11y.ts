/**
 * Accessibility audit (axe, WCAG 2.1 AA) of pages in every site style and scheme.
 * Exits non-zero when any violation is found.
 *
 *   bun scripts/a11y.ts [--styles fete,retro] [--schemes light,dark] [--pages /,/findings] [--phone] [--host http://localhost:5173]
 */
import { chromium } from "playwright";
import { STYLE_IDS } from "../src/shared/look";
import { parseArgs } from "./args";
import { audit } from "./axe";
import { startTestServer } from "./test-server";

const args = parseArgs();

const base = args.get("host") ?? (await startTestServer({ copyDevData: true })).base;
const styles = (args.get("styles") ?? STYLE_IDS.join(",")).split(",");
const schemes = (args.get("schemes") ?? "light,dark").split(",");
const pages = (args.get("pages") ?? "/,/findings,/me,/privacy").split(",");
const phone = args.has("phone");

const browser = await chromium.launch();
const context = await browser.newContext({
	viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
	reducedMotion: "reduce",
});
const page = await context.newPage();

/** Same rule and target, across styles: reported once with every place it occurs. */
const found = new Map<string, { help: string; impact: string; where: Set<string>; html: string }>();

for (const style of styles) {
	for (const scheme of schemes) {
		await page.goto(base);
		await page.evaluate(
			([s, c]) =>
				localStorage.setItem(
					"apertus-party",
					JSON.stringify({ style: s, scheme: c, locale: "en", name: "Tester", onboarded: true, sound: false }),
				),
			[style, scheme],
		);
		for (const path of pages) {
			await page.goto(base + path, { waitUntil: "networkidle" });
			await page.waitForTimeout(800);
			for (const f of await audit(page)) {
				const key = `${f.rule} ${f.target}`;
				const entry = found.get(key) ?? { help: f.help, impact: f.impact, where: new Set(), html: f.html };
				entry.where.add(`${path} ${style}/${scheme}`);
				found.set(key, entry);
			}
		}
	}
}
await browser.close();

for (const [key, v] of found) {
	console.log(
		`\n[${v.impact}] ${key}\n  ${v.help}\n  ${v.html}\n  in: ${[...v.where].slice(0, 6).join(", ")}${v.where.size > 6 ? ` (+${v.where.size - 6})` : ""}`,
	);
}
const summary = new Map<string, number>();
for (const [key, v] of found)
	for (const where of v.where) {
		const bucket = `${key.split(" ")[0]} ${where.split(" ")[1]}`;
		summary.set(bucket, (summary.get(bucket) ?? 0) + 1);
	}
console.log("\nBy rule and style:");
for (const [bucket, n] of [...summary].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${bucket}`);
console.log(`\n${found.size} distinct violations`);
process.exit(found.size ? 1 : 0);
