import { useT } from "../../i18n";
import { Card, Chip, cx } from "../../ui/core";
import { Icon } from "../../ui/icons";
import { CAST, Pop, Show, useScript } from "./parts";

const STEPS = 7;

export function TourExample() {
	const t = useT();
	const step = useScript(STEPS);
	const text = t.example.tour;
	const revealed = step >= 5;
	const rows = [
		{ verdict: "ok", icon: "check", tone: "bg-good text-on-good", voters: [CAST.nina], at: 3 },
		{ verdict: "wrong", icon: "close", tone: "bg-bad text-on-bad", voters: [CAST.lea, CAST.marco], at: 1 },
		{ verdict: "unsure", icon: "info", tone: "bg-raised text-ink", voters: [], at: 4 },
	] as const;
	return (
		<div className="space-y-2">
			<Card className="space-y-1 px-4 py-3">
				<p className="display text-3xl leading-none" lang="gsw">
					Chuchichäschtli
				</p>
				<p className="text-sm leading-snug">{text.claim}</p>
			</Card>
			<div className="space-y-1.5">
				{rows.map((row) => (
					<div key={row.verdict} className="card flex h-11 items-center gap-2.5 px-2.5">
						<span className={cx("grid size-7 shrink-0 place-items-center rounded-pill", row.tone)}>
							<Icon name={row.icon} className="size-4" strokeWidth={3} />
						</span>
						<span className="min-w-0 flex-1 truncate font-bold text-sm">{t.games.tour.verdicts[row.verdict]}</span>
						<span className="flex shrink-0 -space-x-1.5">
							{row.voters.map((m, i) => (
								<Pop key={m.id} member={m} at={row.at} step={step} order={i} />
							))}
						</span>
					</div>
				))}
			</div>
			<Show at={5} step={step}>
				<div className={cx("card flex items-start gap-2.5 p-2.5 transition-colors duration-500", revealed && "bg-good text-on-good")}>
					<Chip className="shrink-0 bg-bg text-bad">
						<Icon name="flag" className="size-4" /> {t.games.tour.trap}
					</Chip>
					<p className="text-sm leading-snug">{text.truth}</p>
				</div>
			</Show>
			<Show at={6} step={step}>
				<div className="flex justify-center">
					<Chip className="bg-sun text-on-sun">{t.party.points(150)}</Chip>
				</div>
			</Show>
		</div>
	);
}
