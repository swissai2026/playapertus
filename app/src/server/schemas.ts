import { z } from "zod";
import { CANTON_CODES, type CantonCode } from "../shared/cantons";
import { FLAG_NOTE_MAX, FLAG_REASONS } from "../shared/evidence";
import { GAME_IDS } from "../shared/games";
import { SPOKEN } from "../shared/languages";
import { LEVELS } from "../shared/levels";
import { LOCALES } from "../shared/locale";
import { SCHEMES, STYLE_IDS } from "../shared/look";
import { MODEL_IDS } from "../shared/models";
import { type ClientMessage, type Profile, REACTIONS } from "../shared/protocol";

/** Checks for what clients send; the shared types say what it means. */
export const profileSchema = z.object({
	name: z.string().trim().min(1).max(24),
	canton: z.enum(CANTON_CODES as [CantonCode, ...CantonCode[]]).nullable(),
	locale: z.enum(LOCALES),
	languages: z.array(z.enum(SPOKEN)).max(SPOKEN.length),
	share: z.boolean(),
}) satisfies z.ZodType<Profile>;

export const clientMessageSchema = z.discriminatedUnion("t", [
	z.object({ t: z.literal("profile"), profile: profileSchema }),
	z.object({ t: z.literal("start"), game: z.enum(GAME_IDS), level: z.enum(LEVELS), model: z.enum(MODEL_IDS) }),
	z.object({ t: z.literal("act"), action: z.unknown() }),
	z.object({ t: z.literal("skip"), at: z.string() }),
	z.object({ t: z.literal("ready") }),
	z.object({ t: z.literal("lobby") }),
	z.object({ t: z.literal("react"), reaction: z.enum(REACTIONS) }),
	z.object({
		t: z.literal("flag"),
		evidence: z.string(),
		reason: z.enum(FLAG_REASONS).nullable(),
		note: z.string().trim().max(FLAG_NOTE_MAX),
	}),
	z.object({ t: z.literal("unflag"), evidence: z.string() }),
	z.object({ t: z.literal("kick"), player: z.string() }),
	z.object({ t: z.literal("look"), look: z.object({ style: z.enum(STYLE_IDS), scheme: z.enum(SCHEMES) }) }),
]) satisfies z.ZodType<ClientMessage>;
