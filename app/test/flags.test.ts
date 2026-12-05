import { describe, expect, it } from "vitest";
import { dataset, deletePlayer, exportPlayer, forgetAnswers } from "../src/server/db/queries";
import { clearMark, dropFlag, flagView, openFlags, saveFlag, setMark } from "../src/server/flags";
import { clientMessageSchema } from "../src/server/schemas";
import { addPlayer, memoryD1 } from "./d1";

async function withEvidence() {
	const d1 = memoryD1();
	await addPlayer(d1, "ann", null);
	await addPlayer(d1, "bob", null);
	await d1
		.prepare(
			`INSERT INTO evidence (id, game_id, game, party, round, created_at, model, language, topic, prompt, model_output, score, outcome, detail)
			 VALUES ('e1', 'g1', 'bluff', 'ABCD', 1, 1, 'm', 'gsw', 'idiom', 'p', 'o', 0, 'wrong', '{}')`,
		)
		.run();
	return d1;
}

const rows = async (d1: D1Database) => (await d1.prepare("SELECT player_id, reason, note FROM flags ORDER BY player_id").all()).results;

describe("flags", () => {
	it("count one flag per player and show nobody's name", () => {
		const state = openFlags("e1");
		setMark(state, "ann", { reason: "meaning", note: "" }, true);
		setMark(state, "ann", { reason: "tone", note: "" }, true);
		setMark(state, "bob", { reason: null, note: "" }, true);
		expect(flagView(state, "ann")).toEqual({ evidence: "e1", count: 2, mine: { reason: "tone", note: "" } });
		expect(flagView(state, null)).toEqual({ evidence: "e1", count: 2, mine: null });
		expect(flagView(state, "cy")?.mine).toBeNull();
	});

	it("can be undone", async () => {
		const d1 = await withEvidence();
		const state = openFlags("e1");
		const mark = setMark(state, "ann", { reason: "region", note: "" }, true);
		await saveFlag(d1, "e1", "ann", mark, 5);
		await saveFlag(d1, "e1", "ann", { reason: "tone", note: "" }, 6);
		expect(await rows(d1)).toEqual([{ player_id: "ann", reason: "tone", note: null }]);
		clearMark(state, "ann");
		await dropFlag(d1, "e1", "ann");
		expect(flagView(state, "ann")?.count).toBe(0);
		expect(await rows(d1)).toEqual([]);
	});

	it("keep the note only while the player shares", async () => {
		const d1 = await withEvidence();
		const state = openFlags("e1");
		const shared = setMark(state, "ann", { reason: "vocabulary", note: "säg Znüni" }, true);
		const private_ = setMark(state, "bob", { reason: "vocabulary", note: "säg Znüni" }, false);
		await saveFlag(d1, "e1", "ann", shared, 5);
		await saveFlag(d1, "e1", "bob", private_, 5);
		expect(await rows(d1)).toEqual([
			{ player_id: "ann", reason: "vocabulary", note: "säg Znüni" },
			{ player_id: "bob", reason: "vocabulary", note: null },
		]);
		await forgetAnswers(d1, "ann");
		expect((await rows(d1))[0]?.note).toBeNull();
	});

	it("reach the dataset without names, and the export and delete paths", async () => {
		const d1 = await withEvidence();
		await saveFlag(d1, "e1", "ann", { reason: "outdated", note: "x" }, 5);
		await saveFlag(d1, "e1", "bob", { reason: null, note: "" }, 6);
		const { flags } = await dataset(d1);
		expect(flags).toEqual([
			{ evidenceId: "e1", verdict: "wrong", reason: "outdated", note: "x", createdAt: 5 },
			{ evidenceId: "e1", verdict: "wrong", reason: null, note: null, createdAt: 6 },
		]);
		expect((await exportPlayer(d1, "ann")).flags).toHaveLength(1);
		await deletePlayer(d1, "ann");
		expect(await rows(d1)).toEqual([{ player_id: "bob", reason: null, note: null }]);
	});

	it("are checked on arrival", () => {
		const ok = clientMessageSchema.safeParse({ t: "flag", evidence: "e1", reason: "meaning", note: "  hi " });
		expect(ok.success && ok.data).toMatchObject({ note: "hi" });
		expect(clientMessageSchema.safeParse({ t: "flag", evidence: "e1", reason: "rude", note: "" }).success).toBe(false);
		expect(clientMessageSchema.safeParse({ t: "flag", evidence: "e1", reason: null, note: "x".repeat(61) }).success).toBe(false);
		expect(clientMessageSchema.safeParse({ t: "unflag", evidence: "e1" }).success).toBe(true);
	});
});
