/** `--key value` and bare `--flag` command-line options. */
export function parseArgs(argv = process.argv.slice(2)): Map<string, string> {
	const args = new Map<string, string>();
	for (let i = 0; i < argv.length; i++) {
		const key = argv[i]?.replace(/^--/, "") ?? "";
		const next = argv[i + 1];
		if (next && !next.startsWith("--")) {
			args.set(key, next);
			i++;
		} else args.set(key, "true");
	}
	return args;
}
