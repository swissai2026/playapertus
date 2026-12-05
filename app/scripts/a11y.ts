/**
 * Accessibility audit (axe, WCAG 2.1 AA) of pages in every site style and scheme.
 * Exits non-zero when any violation is found.
 *
 *   bun scripts/a11y.ts [--styles fete,neon] [--schemes light,dark] [--pages /,/atlas] [--phone]
 */
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { parseArgs } from "./args";

const args = parseArgs();

const base = args.get("host") ?? "http://localhost:5173";
const styles = (args.get("styles") ?? "fete,swiss,neon,retro,alpine").split(",");
const schemes = (args.get("schemes") ?? "light,dark").split(",");
const pages = (args.get("pages") ?? "/,/atlas,/me,/privacy").split(",");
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
			const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
			for (const v of violations) {
				for (const node of v.nodes) {
					const key = `${v.id} ${node.target.join(" ")}`;
					const entry = found.get(key) ?? { help: v.help, impact: v.impact ?? "", where: new Set(), html: node.html.slice(0, 140) };
					entry.where.add(`${path} ${style}/${scheme}`);
					found.set(key, entry);
				}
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
