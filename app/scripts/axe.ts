import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";

export interface Finding {
	rule: string;
	impact: string;
	help: string;
	target: string;
	html: string;
}

/** Wait until nothing is fading in or out: Web Animations and Motion's script-driven inline opacity alike, at most 1.5 s. */
export async function settle(page: Page) {
	// No named functions in here: some bundlers wrap those in helpers the page does not have.
	await page.evaluate(async () => {
		const end = Date.now() + 1500;
		let calm = 0;
		while (calm < 2 && Date.now() < end) {
			await new Promise((resolve) => setTimeout(resolve, 100));
			const fading =
				// A countdown ring runs for as long as its timer; it is not a fade.
				document
					.getAnimations()
					.some(
						(a) =>
							a.playState === "running" &&
							a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY &&
							!((a.effect as KeyframeEffect).target instanceof SVGElement),
					) ||
				[...document.querySelectorAll<HTMLElement>("[style*=opacity]")].some((el) => {
					const o = Number.parseFloat(el.style.opacity);
					return o > 0.01 && o < 0.99 && !el.closest("[aria-hidden=true]");
				});
			calm = fading ? 0 : calm + 1;
		}
	});
}

async function violations(page: Page): Promise<Finding[]> {
	await settle(page);
	const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
	return violations.flatMap((v) =>
		v.nodes.map((node) => ({
			rule: v.id,
			impact: v.impact ?? "",
			help: v.help,
			target: node.target.join(" "),
			html: node.html.slice(0, 140),
		})),
	);
}

/**
 * WCAG 2.1 AA violations on the page as it stays on screen, one per failing element.
 * A finding is checked twice: a frame caught mid-transition is not a page that fails.
 */
export async function audit(page: Page): Promise<Finding[]> {
	const first = await violations(page);
	if (first.length === 0) return first;
	await page.waitForTimeout(500);
	const again = new Set((await violations(page)).map((f) => `${f.rule} ${f.target}`));
	return first.filter((f) => again.has(`${f.rule} ${f.target}`));
}
