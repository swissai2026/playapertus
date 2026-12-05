import AxeBuilder from "@axe-core/playwright";
import type { Page } from "playwright";

export interface Finding {
	rule: string;
	impact: string;
	help: string;
	target: string;
	html: string;
}

/** WCAG 2.1 AA violations on the page as it is now, one per failing element. */
export async function audit(page: Page): Promise<Finding[]> {
	// Mid-fade elements are partly transparent; audit what stays on screen, not a frame of an entrance.
	await page.evaluate(() =>
		Promise.race([
			Promise.all(
				document
					.getAnimations()
					.filter((a) => a.effect?.getTiming().iterations !== Number.POSITIVE_INFINITY)
					.map((a) => a.finished.catch(() => {})),
			),
			new Promise((resolve) => setTimeout(resolve, 3000)),
		]).then(() => undefined),
	);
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
