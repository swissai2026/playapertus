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
};

/** Name, three rules and what scores. The same shape for every game. */
export function HowToPlay({ game, screen = false, aside }: { game: GameId; screen?: boolean; aside?: ReactNode }) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const rules = t.howTo.games[game];
	return (
		<div className="space-y-5">
			<div className="flex items-center gap-4">
				<GameIcon game={game} className={cx("size-16 shrink-0", screen && "size-24")} />
				<div className="flex-1">
					<div className="label">{t.howTo.title}</div>
					<h2 className={cx("text-balance text-3xl sm:text-4xl", screen && "text-7xl")}>{pick(GAMES[game].name, locale)}</h2>
				</div>
				{aside}
			</div>
			{/* The big screen shows the example round beside the rules; the scene would only push both down. */}
			{!screen && <GameArt game={game} className="h-28 w-full" />}
			<div className={cx(screen ? "grid grid-cols-2 items-start gap-10" : "space-y-5")}>
				<ol className="space-y-3">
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
							<p className={cx("text-lg leading-snug", screen && "text-3xl")}>{rule}</p>
						</motion.li>
					))}
				</ol>
				<ExampleRound game={game} />
			</div>
			<Card className="flex items-start gap-3 p-4" delay={0.9}>
				<Icon name="star" className="mt-0.5 size-5 shrink-0 text-accent-ink" />
				<p className={cx(screen && "text-2xl")}>
					<span className="label mr-2">{t.howTo.scoring}</span>
					{rules.score}
				</p>
			</Card>
		</div>
	);
}
