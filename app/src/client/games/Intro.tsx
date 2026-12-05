import type { PlayerView, RoomView, StageView } from "../../shared/protocol";
import { INTRO_TOKEN } from "../../shared/protocol";
import { useT } from "../i18n";
import type { PartyHandle } from "../lib/party";
import { Button } from "../ui/core";
import { Timer } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { HowToPlay } from "./HowTo";
import { Progress } from "./kit";

/** Before a game: everyone reads the rules, then taps ready. */
export function Intro({
	room,
	stage,
	party,
	me,
	screen,
}: {
	room: RoomView;
	stage: Extract<StageView, { kind: "intro" }>;
	party: PartyHandle;
	me: PlayerView | null;
	screen: boolean;
}) {
	const t = useT();
	const ready = me !== null && stage.ready.includes(me.id);
	return (
		<div className="space-y-6">
			<HowToPlay game={stage.game} screen={screen} aside={<Timer deadline={stage.deadline} skew={party.skew} total={stage.duration} />} />
			<Progress room={room} done={stage.ready} />
			{!screen && me && (
				<div className="grid gap-2">
					<Button size="xl" className="w-full" disabled={ready} cue="tap" onClick={() => party.send({ t: "ready" })}>
						{ready ? t.howTo.waitingReady : t.howTo.ready}
					</Button>
					{me.host && (
						<Button variant="ghost" className="w-full" onClick={() => party.send({ t: "skip", at: INTRO_TOKEN })}>
							{t.howTo.startNow} <Icon name="skip" className="size-4" />
						</Button>
					)}
				</div>
			)}
		</div>
	);
}
