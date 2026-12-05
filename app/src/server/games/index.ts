import type { GameId } from "../../shared/games";
import type { AnyGameServer } from "../engine";
import { bluff } from "./bluff";
import { impostor } from "./impostor";
import { wherefrom } from "./wherefrom";

export const GAME_SERVERS: Record<GameId, AnyGameServer> = {
	impostor,
	bluff,
	wherefrom,
	cliche: impostor,
	telephone: impostor,
};
