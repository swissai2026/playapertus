import { z } from "zod";
import { CANTON_CODES, type CantonCode } from "../shared/cantons";
import { GAME_IDS } from "../shared/games";
import { LOCALES } from "../shared/locale";
import { type ClientMessage, type Profile, REACTIONS } from "../shared/protocol";

/** Checks for what clients send; the shared types say what it means. */
export const profileSchema = z.object({
	name: z.string().trim().min(1).max(24),
	canton: z.enum(CANTON_CODES as [CantonCode, ...CantonCode[]]).nullable(),
	locale: z.enum(LOCALES),
	share: z.boolean(),
}) satisfies z.ZodType<Profile>;

export const clientMessageSchema = z.discriminatedUnion("t", [
	z.object({ t: z.literal("profile"), profile: profileSchema }),
	z.object({ t: z.literal("start"), game: z.enum(GAME_IDS) }),
	z.object({ t: z.literal("act"), action: z.unknown() }),
	z.object({ t: z.literal("skip"), at: z.string() }),
	z.object({ t: z.literal("ready") }),
	z.object({ t: z.literal("lobby") }),
	z.object({ t: z.literal("react"), reaction: z.enum(REACTIONS) }),
	z.object({ t: z.literal("kick"), player: z.string() }),
]) satisfies z.ZodType<ClientMessage>;
