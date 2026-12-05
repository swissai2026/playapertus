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
