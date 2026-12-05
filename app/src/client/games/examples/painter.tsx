import { useEffect, useState } from "react";
import { useT } from "../../i18n";
import { Chip } from "../../ui/core";
import { DataArt } from "../DataArt";
import { CAST, OptionRow, useScript } from "./parts";

const STEPS = 5;
/** The network grows over the first steps of the script, as it does over a round. */
const GROW_MS = 3500;

export function PainterExample() {
	const t = useT();
	const step = useScript(STEPS);
	const text = t.example.painter;
	const [start, setStart] = useState(() => Date.now());
	useEffect(() => {
		if (step === 0) setStart(Date.now());
	}, [step]);
	const revealed = step >= 4;
	return (
		<div className="space-y-2">
			<div className="flex h-36 items-center justify-center">
				<DataArt src="/art/w2.jpg" start={start} ms={GROW_MS} label={text.alt} className="max-h-36" />
			</div>
			<OptionRow
				letter="A"
				text="Ad Parnassum"
				at={1}
				step={step}
				tag={<span className="text-xs">Paul Klee</span>}
				voters={[CAST.marco]}
				votesAt={2}
			/>
			<OptionRow
				letter="B"
				text="Senecio"
				at={1}
				step={step}
				tone={revealed ? "good" : undefined}
				tag={
					<span className="flex items-center gap-2 text-xs">
						Paul Klee
						{revealed && <Chip className="bg-sun text-on-sun">{t.party.points(180)}</Chip>}
					</span>
				}
				voters={[CAST.lea, CAST.nina]}
				votesAt={3}
			/>
		</div>
	);
}
