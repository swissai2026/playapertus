import type { ReactNode } from "react";
import type { GameId } from "../../shared/games";
import { Bluff } from "./Bluff";
import { Cliche } from "./Cliche";
import { Impostor } from "./Impostor";
import type { GameViewProps } from "./kit";
import { Telephone } from "./Telephone";
import { Tour } from "./Tour";
import { Wherefrom } from "./Wherefrom";

// biome-ignore lint/suspicious/noExplicitAny: each game narrows its own view type
type View = (props: GameViewProps<any>) => ReactNode;

export const GAME_VIEWS: Record<GameId, View> = {
	impostor: Impostor,
	bluff: Bluff,
	wherefrom: Wherefrom,
	cliche: Cliche,
	telephone: Telephone,
	tour: Tour,
};
