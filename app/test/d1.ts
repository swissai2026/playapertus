import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

/** The slice of D1 the server code uses, backed by an in-memory SQLite with the real schema. */
export function memoryD1(): D1Database {
	const sqlite = new DatabaseSync(":memory:");
	for (const statement of readFileSync("drizzle/0000_init.sql", "utf8").split("--> statement-breakpoint")) sqlite.exec(statement);
	const statementFor = (sql: string, params: SQLInputValue[] = []) => ({
		bind: (...values: SQLInputValue[]) => statementFor(sql, values),
		run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...params).changes) } }),
		first: async () => sqlite.prepare(sql).get(...params) ?? null,
		all: async () => ({ results: sqlite.prepare(sql).all(...params) }),
		raw: async () => {
			const statement = sqlite.prepare(sql);
			statement.setReturnArrays(true);
			return statement.all(...params);
		},
	});
	return {
		prepare: (sql: string) => statementFor(sql),
		batch: async (statements: { run: () => Promise<unknown> }[]) => Promise.all(statements.map((s) => s.run())),
	} as unknown as D1Database;
}

export async function addPlayer(d1: D1Database, id: string, handle: string | null, email: string | null = null, locale = "en") {
	await d1
		.prepare("INSERT INTO players (id, name, locale, handle, recovery_email, created_at, last_seen) VALUES (?, ?, ?, ?, ?, 0, 0)")
		.bind(id, id, locale, handle, email)
		.run();
}
