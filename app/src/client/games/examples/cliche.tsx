import { motion } from "motion/react";
import { useT } from "../../i18n";
import { useStyle } from "../../styles/StyleProvider";
import { Avatar } from "../../ui/Avatar";
import { Card, Chip, cx } from "../../ui/core";
import { CAST, Show, useScript } from "./parts";

const STEPS = 7;

export function ClicheExample() {
	const t = useT();
	const spec = useStyle();
	const step = useScript(STEPS);
	const text = t.example.cliche;
	const answers = [
		{ who: CAST.lea, word: text.banks },
		{ who: CAST.marco, word: text.banks },
		{ who: CAST.nina, word: text.chocolate },
	];
	const guesses = [
		{ word: text.banks, share: 62 },
		{ word: text.chocolate, share: 21 },
		{ word: text.watches, share: 9 },
	];
	return (
		<div className="space-y-4">
			<Card className="p-4">
				<p className="display text-2xl leading-tight">{text.sentence}</p>
			</Card>
			<div className="flex flex-wrap gap-2">
				{answers.map((a, i) => (
					<Show key={a.who.id} at={1 + i} step={step}>
						<span
							className={cx("chip gap-1.5 pl-1 transition-shadow duration-500", step >= 5 && a.word === text.banks && "ring-2 ring-good")}
						>
							<Avatar id={a.who.id} name={a.who.name} size={22} /> {a.word}
						</span>
					</Show>
				))}
			</div>
			<Show at={4} step={step} className="space-y-2">
				<div className="label">{t.games.cliche.reveal}</div>
				{guesses.map((g, i) => (
					<div key={g.word} className="flex h-7 items-center gap-2 text-sm">
						<span className="w-20 shrink-0 truncate">{g.word}</span>
						<span className="h-3 flex-1 overflow-hidden rounded-pill bg-ink/10">
							<motion.span
								className="block h-full rounded-pill bg-bot"
								initial={false}
								animate={{ width: step >= 4 ? `${g.share}%` : "0%" }}
								transition={{ ...spec.motion.enter, delay: step >= 4 ? i * 0.15 : 0 }}
							/>
						</span>
						<span className="w-9 shrink-0 text-right text-muted text-xs">{g.share}%</span>
						<span className="w-14 shrink-0">
							{i === 0 && (
								<Show at={5} step={step}>
									<Chip tone="good" className="px-2 text-xs">
										{t.party.points(50)}
									</Chip>
								</Show>
							)}
						</span>
					</div>
				))}
			</Show>
		</div>
	);
}
