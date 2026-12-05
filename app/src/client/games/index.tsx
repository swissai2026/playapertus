import { lazy, type ReactNode } from "react";
import type { GameId } from "../../shared/games";
import { Bluff } from "./Bluff";
import { Cliche } from "./Cliche";
import { Impostor } from "./Impostor";
import type { GameViewProps } from "./kit";
import { Painter } from "./Painter";
import { Telephone } from "./Telephone";
import { Tour } from "./Tour";

/** The map game brings the Swiss map and d3 with it: fetched apart, so the other games open without them. */
const loadWherefrom = () => import("./Wherefrom");
const Wherefrom = lazy(() => loadWherefrom().then((m) => ({ default: m.Wherefrom })));

/** Warms the views that load on demand, for when the device is idle before a game asks for them. */
export function preloadGameViews() {
	void loadWherefrom();
}

// biome-ignore lint/suspicious/noExplicitAny: each game narrows its own view type
type View = (props: GameViewProps<any>) => ReactNode;

export const GAME_VIEWS: Record<GameId, View> = {
	impostor: Impostor,
	bluff: Bluff,
	wherefrom: Wherefrom,
	cliche: Cliche,
	telephone: Telephone,
	tour: Tour,
	painter: Painter,
};
