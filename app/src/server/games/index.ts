import type { GameId } from "../../shared/games";
import type { AnyGameServer } from "../engine";
import { impostor } from "./impostor";

export const GAME_SERVERS: Record<GameId, AnyGameServer> = {
	impostor,
	bluff: impostor,
	wherefrom: impostor,
	cliche: impostor,
	telephone: impostor,
};
