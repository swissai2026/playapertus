import type { ReactNode } from "react";
import { useT } from "../../i18n";
import { Card, Chip } from "../../ui/core";
import { Icon } from "../../ui/icons";
import { CAST, OptionRow, Show, useScript, Who } from "./parts";

const STEPS = 8;

export function ImpostorExample() {
	const t = useT();
	const step = useScript(STEPS);
	const text = t.example.impostor;
	const tag = (node: ReactNode) => (
		<Show at={5} step={step}>
			{node}
		</Show>
	);
	const voters = [CAST.lea, CAST.marco, CAST.nina];
	return (
		<div className="space-y-2">
			<Card className="space-y-1 p-3">
				<Chip tone="accent">
					<Icon name="pin" className="size-4" /> Bern
				</Chip>
				<p className="display text-lg leading-tight">“{text.prompt}”</p>
			</Card>
			<OptionRow letter="A" text={text.a} at={1} step={step} tag={tag(<Who member={CAST.lea} />)} voters={[]} votesAt={4} />
			<OptionRow
				letter="B"
				text={text.b}
				at={2}
				step={step}
				tone={step >= 5 ? "bot" : undefined}
				tag={tag(
					<Chip className="bg-on-bot text-bot">
						<Icon name="bot" className="size-4" /> {t.party.apertus}
					</Chip>,
				)}
				voters={voters}
				votesAt={4}
			/>
			<OptionRow letter="C" text={text.c} at={3} step={step} tag={tag(<Who member={CAST.marco} />)} voters={[]} votesAt={4} />
			<Show at={6} step={step} className="text-center">
				<span className="display text-3xl text-good">{t.games.impostor.caught}</span>
			</Show>
		</div>
	);
}
