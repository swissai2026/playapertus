import type { ReactNode } from "react";
import { useT } from "../../i18n";
import { Card, Chip } from "../../ui/core";
import { CAST, OptionRow, Show, useScript, Who } from "./parts";

const STEPS = 7;

export function BluffExample() {
	const t = useT();
	const step = useScript(STEPS);
	const text = t.example.bluff;
	const revealed = step >= 5;
	const tag = (node: ReactNode) => (
		<Show at={5} step={step}>
			{node}
		</Show>
	);
	return (
		<div className="space-y-2">
			<Card className="flex items-baseline gap-3 px-4 py-3">
				<p className="display text-4xl leading-none" lang="de-CH">
					Znüni
				</p>
				<span className="label">{t.games.bluff.title}</span>
			</Card>
			<OptionRow
				letter="A"
				text={text.a}
				at={1}
				step={step}
				tag={tag(
					<span className="flex items-center gap-2">
						<Who member={CAST.lea} />
						<Chip className="bg-sun text-on-sun">{t.party.points(50)}</Chip>
					</span>,
				)}
				voters={[CAST.nina]}
				votesAt={4}
			/>
			<OptionRow letter="B" text={text.b} at={2} step={step} tag={tag(<Who member={CAST.marco} />)} voters={[]} votesAt={4} />
			<OptionRow
				letter="C"
				text={text.c}
				at={3}
				step={step}
				tone={revealed ? "good" : undefined}
				tag={tag(<span className="font-bold text-xs">{t.games.bluff.truth}</span>)}
				voters={[CAST.lea, CAST.marco]}
				votesAt={4}
			/>
		</div>
	);
}
