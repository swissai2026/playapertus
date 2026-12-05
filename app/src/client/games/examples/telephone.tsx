import { Fragment } from "react";
import { useT } from "../../i18n";
import { Avatar } from "../../ui/Avatar";
import { Card, Chip, cx } from "../../ui/core";
import { Icon } from "../../ui/icons";
import { CAST, Show, useScript } from "./parts";

const STEPS = 7;
const ROUTE = ["fr", "de", "rm", "en"];

export function TelephoneExample() {
	const t = useT();
	const step = useScript(STEPS);
	const text = t.example.telephone;
	const reached = step - 1;
	return (
		<div className="space-y-2">
			<Card className="space-y-2 p-3">
				<span className="label flex items-center gap-1.5">
					<Avatar id={CAST.nina.id} name={CAST.nina.name} size={20} /> {t.games.telephone.original}
				</span>
				<p className="display text-lg leading-snug">“{text.saying}”</p>
			</Card>
			<div className="flex h-9 flex-wrap items-center justify-center gap-1">
				{ROUTE.map((language, i) => (
					<Fragment key={language}>
						{i > 0 && <Icon name="back" className="size-3 rotate-180 text-muted" />}
						<span
							className={cx(
								"chip px-2 font-mono text-xs uppercase transition-colors duration-500",
								reached >= i && "bg-accent text-on-accent",
							)}
						>
							{language}
						</span>
					</Fragment>
				))}
			</div>
			<Show at={5} step={step}>
				<Card className="space-y-2 p-3">
					<span className="label block">{t.games.telephone.result}</span>
					<p className="display text-lg leading-snug">“{text.result}”</p>
				</Card>
			</Show>
			<Show at={6} step={step} className="flex items-center justify-center gap-2">
				<Chip tone="good">
					<Icon name="check" className="size-4" /> {t.games.telephone.matched}
				</Chip>
				<Chip className="bg-sun text-on-sun">{t.party.points(100)}</Chip>
			</Show>
		</div>
	);
}
