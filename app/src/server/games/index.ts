import type { GameId } from "../../shared/games";
import type { AnyGameServer } from "../engine";
import { bluff } from "./bluff";
import { cliche } from "./cliche";
import { impostor } from "./impostor";
import { painter } from "./painter";
import { telephone } from "./telephone";
import { tour } from "./tour";
import { wherefrom } from "./wherefrom";

export const GAME_SERVERS: Record<GameId, AnyGameServer> = {
	impostor,
	bluff,
	wherefrom,
	cliche,
	telephone,
	tour,
	painter,
};
