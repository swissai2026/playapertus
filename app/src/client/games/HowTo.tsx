import { motion } from "motion/react";
import type { ReactNode } from "react";
import type { GameId } from "../../shared/games";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { GameArt } from "../art/scenes";
import { useLocale, useT } from "../i18n";
import { useStyle } from "../styles/StyleProvider";
import { Card, cx } from "../ui/core";
import { Icon, type IconName } from "../ui/icons";
import { ExampleRound } from "./ExampleRound";
import { GameIcon } from "./icons";

/** One picture per rule, in the order the rules are told. */
const RULE_ICONS: Record<GameId, [IconName, IconName, IconName]> = {
	impostor: ["pen", "bot", "eye"],
	bluff: ["word", "pen", "eye"],
	wherefrom: ["pen", "map", "star"],
	cliche: ["word", "pen", "bot"],
	telephone: ["pen", "swap", "eye"],
	tour: ["bot", "check", "flag"],
	painter: ["eye", "star", "bot"],
};

/** Name, three rules and what scores. The same shape for every game. */
export function HowToPlay({ game, screen = false, aside }: { game: GameId; screen?: boolean; aside?: ReactNode }) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const rules = t.howTo.games[game];
	const header = (
		<div className="flex items-center gap-4">
			<GameIcon game={game} className={cx("size-16 shrink-0", screen && "size-24")} />
			<div className="min-w-0 flex-1">
				<div className="label">{t.howTo.title}</div>
				<h2 className={cx("text-balance", screen ? "text-5xl" : "text-3xl sm:text-4xl")}>{pick(GAMES[game].name, locale)}</h2>
			</div>
			{aside}
		</div>
	);
	const list = (
		<ol className={cx(screen ? "space-y-4" : "space-y-3")}>
			{rules.rules.map((rule, i) => (
				<motion.li
					key={rule}
					className="flex items-center gap-4"
					initial={{ opacity: 0, x: -spec.motion.distance }}
					animate={{ opacity: 1, x: 0 }}
					transition={{ ...spec.motion.enter, delay: 0.15 + i * 0.25 }}
				>
					<span className={cx("grid size-12 shrink-0 place-items-center rounded-pill bg-accent text-on-accent", screen && "size-16")}>
						<Icon name={RULE_ICONS[game][i] as IconName} className={screen ? "size-8" : "size-6"} />
					</span>
					<p className={cx("leading-snug", screen ? "text-2xl" : "text-lg")}>{rule}</p>
				</motion.li>
			))}
		</ol>
	);
	const scoring = (
		<Card className="flex items-start gap-3 p-4" delay={0.9}>
			<Icon name="star" className={cx("mt-0.5 size-5 shrink-0 text-accent-ink", screen && "mt-1 size-7")} />
			<p className={cx(screen && "text-xl")}>
				<span className="label mr-2">{t.howTo.scoring}</span>
				{rules.score}
			</p>
		</Card>
	);
	// The big screen reads left to right: rules and scoring on one side, the example round on the other.
	if (screen) {
		return (
			<div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-10">
				<div className="space-y-6">
					{header}
					{list}
					{scoring}
				</div>
				<ExampleRound game={game} />
			</div>
		);
	}
	return (
		<div className="space-y-5">
			{header}
			<GameArt game={game} className="w-full" />
			{list}
			<ExampleRound game={game} />
			{scoring}
		</div>
	);
}
