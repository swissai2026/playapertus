import { useCantonName, useT } from "../../i18n";
import { Avatar } from "../../ui/Avatar";
import { Card } from "../../ui/core";
import { cantonCentroid, type MapPin, SwissMap } from "../../viz/SwissMap";
import { CAST, Show, useScript } from "./parts";

const STEPS = 7;
const SAID = "Ich gang schnäll go poschte, chunnsch mit?";

export function WherefromExample() {
	const t = useT();
	const cantonName = useCantonName();
	const step = useScript(STEPS);
	const target = cantonCentroid("ZH");
	const guesses: { id: string; canton: "BE" | "AG" | "LU"; tone: MapPin["tone"]; at: number }[] = [
		{ id: CAST.lea.id, canton: "BE", tone: "pop", at: 1 },
		{ id: CAST.marco.id, canton: "AG", tone: "pop", at: 2 },
		{ id: "apertus", canton: "LU", tone: "bot", at: 3 },
	];
	const shown = guesses.filter((g) => step >= g.at);
	const pins: MapPin[] = [
		...(step >= 4 ? [{ id: "truth", at: target, tone: "good" as const, size: 18, label: cantonName("ZH") }] : []),
		...shown.map((g) => ({ id: g.id, at: cantonCentroid(g.canton), tone: g.tone, size: 11 })),
	];
	const links = step >= 4 ? shown.map((g) => ({ from: cantonCentroid(g.canton), to: target, tone: g.tone })) : [];
	return (
		<div className="space-y-3">
			<Card className="flex items-center gap-3 p-3">
				<Avatar id={CAST.nina.id} name={CAST.nina.name} size={36} />
				<p className="display text-lg leading-snug" lang="gsw">
					“{SAID}”
				</p>
			</Card>
			<SwissMap
				ariaLabel={t.games.wherefrom.from(CAST.nina.name, cantonName("ZH"))}
				pins={pins}
				links={links}
				fill={(c) => (step >= 4 && c === "ZH" ? "var(--s-good)" : null)}
				className="mx-auto max-w-sm"
			/>
			<Show at={5} step={step}>
				<p className="text-center font-bold">{t.games.wherefrom.from(CAST.nina.name, cantonName("ZH"))}</p>
			</Show>
		</div>
	);
}
