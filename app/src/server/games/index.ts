import type { GameId } from "../../shared/games";
import type { AnyGameServer } from "../engine";
import { bluff } from "./bluff";
import { impostor } from "./impostor";

export const GAME_SERVERS: Record<GameId, AnyGameServer> = {
	impostor,
	bluff,
	wherefrom: impostor,
	cliche: impostor,
	telephone: impostor,
};
