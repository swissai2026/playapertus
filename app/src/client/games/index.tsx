import type { ReactNode } from "react";
import type { GameId } from "../../shared/games";
import { Bluff } from "./Bluff";
import { Impostor } from "./Impostor";
import type { GameViewProps } from "./kit";

// biome-ignore lint/suspicious/noExplicitAny: each game narrows its own view type
type View = (props: GameViewProps<any>) => ReactNode;

export const GAME_VIEWS: Record<GameId, View> = {
	impostor: Impostor,
	bluff: Bluff,
	wherefrom: Impostor,
	cliche: Impostor,
	telephone: Impostor,
};
