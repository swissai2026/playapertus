// @ts-nocheck Bun globals (Bun.serve) are not in the project types.
/**
 * Load speed of the production build on a slow phone: Slow 4G (1.6 Mbit/s, 150 ms) and a 4x slower CPU.
 * Reports what each page downloads on a first visit (bytes on the wire, with brotli as the CDN sends it)
 * and LCP, FCP, CLS and TBT, in every site style. Needs a build first.
 *
 *   npx vite build && bun scripts/perf.ts [--styles fete,retro] [--pages /,party,tv,/findings,/daily] [--runs 3] [--port 5193]
 *
 * --dist names another build output to measure, e.g. a copy of an earlier build.
 * "party" is /p/CODE and "tv" is /p/CODE?screen=1, for a room the script creates.
 * A small proxy in front of `vite preview` sends brotli, which the local worker does not.
 */
import { spawn } from "node:child_process";
import { brotliCompressSync } from "node:zlib";
import { chromium, type Page } from "playwright";
import { en } from "../src/client/i18n/en";
import { STYLE_IDS } from "../src/shared/look";
import { parseArgs } from "./args";

const args = parseArgs();
const styles = (args.get("styles") ?? STYLE_IDS.join(",")).split(",");
const pages = (args.get("pages") ?? "/,party,tv,/findings,/daily").split(",");
const runs = Number(args.get("runs") ?? 3);
const port = Number(args.get("port") ?? 5193);
const previewPort = port + 1;

const preview = spawn(
	"npx",
	["vite", "preview", "--port", String(previewPort), "--strictPort", ...(args.has("dist") ? ["--outDir", args.get("dist") as string] : [])],
	{
		env: { ...process.env, STATE_DIR: `.wrangler/e2e/${port}`, FAKE_APERTUS: "1" },
		stdio: "ignore",
		detached: true,
	},
);
const stopPreview = () => {
	try {
		if (preview.pid) process.kill(-preview.pid);
	} catch {
		// Already gone.
	}
};
process.on("exit", stopPreview);
for (const end = Date.now() + 30_000; Date.now() < end; ) {
	if (
		await fetch(`http://localhost:${previewPort}`).then(
			(r) => r.ok,
			() => false,
		)
	)
		break;
	await new Promise((r) => setTimeout(r, 300));
}

const packed = new Map<string, Buffer>();
type Pipe = { target: string; upstream?: WebSocket; queue: (string | Buffer)[] };
const server = Bun.serve<Pipe>({
	port,
	websocket: {
		open(ws) {
			const upstream = new WebSocket(ws.data.target);
			ws.data.upstream = upstream;
			upstream.onopen = () => {
				for (const m of ws.data.queue) upstream.send(m);
				ws.data.queue = [];
			};
			upstream.onmessage = (e) => ws.send(e.data as string);
			upstream.onclose = () => ws.close();
		},
		message(ws, message) {
			if (ws.data.upstream?.readyState === WebSocket.OPEN) ws.data.upstream.send(message);
			else ws.data.queue.push(message);
		},
		close(ws) {
			ws.data.upstream?.close();
		},
	},
	async fetch(req, srv) {
		const url = new URL(req.url);
		if (req.headers.get("upgrade") === "websocket") {
			srv.upgrade(req, { data: { target: `ws://localhost:${previewPort}${url.pathname}${url.search}`, queue: [] } });
			return undefined;
		}
		const upstream = await fetch(`http://localhost:${previewPort}${url.pathname}${url.search}`, {
			method: req.method,
			headers: req.headers,
			body: req.body,
			redirect: "manual",
		});
		const type = upstream.headers.get("content-type") ?? "";
		const text = /javascript|css|html|json|svg/.test(type);
		const headers = new Headers(upstream.headers);
		headers.delete("content-length");
		headers.delete("content-encoding");
		if (!text || req.method !== "GET" || !upstream.ok) return new Response(upstream.body, { status: upstream.status, headers });
		const key = url.pathname + url.search;
		let body = packed.get(key);
		if (!body) {
			body = brotliCompressSync(Buffer.from(await upstream.arrayBuffer()));
			if (url.pathname.startsWith("/assets/")) packed.set(key, body);
		}
		headers.set("content-encoding", "br");
		headers.set("content-length", String(body.length));
		return new Response(body, { status: upstream.status, headers });
	},
});
const base = `http://localhost:${port}`;

type Visit = {
	js: number;
	css: number;
	font: number;
	other: number;
	requests: number;
	fonts: string[];
	scripts: string[];
	css_files: string[];
	critical: number;
	lcp: number;
	fcp: number;
	cls: number;
	shifts: string[];
	tbt: number;
};

const OBSERVE = () => {
	const state = { lcp: 0, fcp: 0, cls: 0, shifts: [] as string[], tasks: [] as { start: number; duration: number }[] };
	(window as unknown as { __perf: typeof state }).__perf = state;
	new PerformanceObserver((list) => {
		for (const e of list.getEntries()) state.lcp = e.startTime;
	}).observe({ type: "largest-contentful-paint", buffered: true });
	new PerformanceObserver((list) => {
		for (const e of list.getEntries()) if (e.name === "first-contentful-paint") state.fcp = e.startTime;
	}).observe({ type: "paint", buffered: true });
	new PerformanceObserver((list) => {
		for (const e of list.getEntries() as unknown as {
			value: number;
			hadRecentInput: boolean;
			startTime: number;
			sources: { node?: Element }[];
		}[])
			if (!e.hadRecentInput) {
				state.cls += e.value;
				state.shifts.push(
					`${e.startTime.toFixed(0)}ms ${e.value.toFixed(3)} ${e.sources.map((x) => `${x.node?.nodeName}.${x.node?.className}`.slice(0, 50)).join(" | ")}`,
				);
			}
	}).observe({ type: "layout-shift", buffered: true });
	new PerformanceObserver((list) => {
		for (const e of list.getEntries()) state.tasks.push({ start: e.startTime, duration: e.duration });
	}).observe({ type: "longtask", buffered: true });
};

async function visit(browser: Awaited<ReturnType<typeof chromium.launch>>, style: string, path: string, phone: boolean): Promise<Visit> {
	const context = await browser.newContext({
		viewport: phone ? { width: 390, height: 844 } : { width: 1920, height: 1080 },
		deviceScaleFactor: phone ? 2 : 1,
		isMobile: phone,
	});
	await context.addInitScript(
		([s]) => {
			localStorage.setItem(
				"apertus-party",
				JSON.stringify({
					style: s,
					scheme: "light",
					locale: "en",
					name: "Ana",
					canton: "VD",
					onboarded: true,
					sound: false,
					musicOn: false,
				}),
			);
		},
		[style],
	);
	await context.addInitScript(OBSERVE);
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	await cdp.send("Network.enable");
	await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
	await cdp.send("Network.emulateNetworkConditions", {
		offline: false,
		latency: 150,
		downloadThroughput: (1.6 * 1024 * 1024) / 8,
		uploadThroughput: (750 * 1024) / 8,
	});
	await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
	const sizes = new Map<string, { url: string; type: string; bytes: number }>();
	cdp.on("Network.responseReceived", (e: { requestId: string; type: string; response: { url: string } }) =>
		sizes.set(e.requestId, { url: e.response.url, type: e.type, bytes: 0 }),
	);
	cdp.on("Network.loadingFinished", (e: { requestId: string; encodedDataLength: number }) => {
		const s = sizes.get(e.requestId);
		if (s) s.bytes = e.encodedDataLength;
	});
	await page.goto(base + path, { waitUntil: "networkidle" });
	await page.waitForTimeout(1500);
	const m = await page.evaluate(
		() =>
			(
				window as unknown as {
					__perf: { lcp: number; fcp: number; cls: number; shifts: string[]; tasks: { start: number; duration: number }[] };
				}
			).__perf,
	);
	// Bytes that arrived before the largest paint: what the first screen costs, apart from later warming of other routes.
	const critical = await page.evaluate(
		(lcp) =>
			performance
				.getEntriesByType("resource")
				.filter((e) => e.responseEnd <= lcp)
				.reduce((sum, e) => sum + (e as PerformanceResourceTiming).transferSize, 0),
		m.lcp,
	);
	const tbt = m.tasks.filter((t) => t.start >= m.fcp).reduce((s, t) => s + Math.max(0, t.duration - 50), 0);
	const v: Visit = {
		js: 0,
		css: 0,
		font: 0,
		other: 0,
		requests: 0,
		fonts: [],
		scripts: [],
		css_files: [],
		shifts: m.shifts,
		critical,
		lcp: m.lcp,
		fcp: m.fcp,
		cls: m.cls,
		tbt,
	};
	for (const s of sizes.values()) {
		if (!s.url.startsWith(base) || s.url.includes("/api/") || s.url.includes("/cdn-cgi/")) continue;
		v.requests++;
		const name = s.url.slice(base.length + 8);
		if (s.type === "Script") {
			v.js += s.bytes;
			v.scripts.push(`${name} ${s.bytes}`);
		} else if (s.type === "Stylesheet") {
			v.css += s.bytes;
			v.css_files.push(`${name} ${s.bytes}`);
		} else if (s.type === "Font") {
			v.font += s.bytes;
			v.fonts.push(`${name.replace(/-[\w-]{8}\.woff2?$/, "")} ${s.bytes}`);
		} else v.other += s.bytes;
	}
	if (args.has("timing"))
		console.log(
			await page.evaluate(() =>
				performance
					.getEntriesByType("resource")
					.filter((e) => /\.(woff2|css)$|index-.*\.js|Shell/.test(e.name))
					.map((e) => `${e.name.split("/").pop()?.slice(0, 28)} ${e.startTime.toFixed(0)}-${e.responseEnd.toFixed(0)}`),
			),
		);
	await context.close();
	return v;
}

async function createRoom(browser: Awaited<ReturnType<typeof chromium.launch>>): Promise<string> {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
	await context.addInitScript(() =>
		localStorage.setItem(
			"apertus-party",
			JSON.stringify({
				style: "fete",
				scheme: "light",
				locale: "en",
				name: "Ana",
				canton: "VD",
				onboarded: true,
				sound: false,
				musicOn: false,
			}),
		),
	);
	const page: Page = await context.newPage();
	await page.goto(base);
	await page.getByRole("button", { name: en.home.create }).click({ timeout: 15_000 });
	await page.waitForURL(/\/p\/[A-Z]{4}/);
	const code = page.url().match(/\/p\/([A-Z]{4})/)?.[1] as string;
	// The room stays open while the measured visits run; this page is not closed.
	return code;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
const kb = (n: number) => `${(n / 1024).toFixed(0)}`.padStart(5);

const browser = await chromium.launch();
const code = await createRoom(browser);
console.log(`room ${code}; Slow 4G, 4x CPU, median of ${runs}; sizes are KiB on the wire\n`);
console.log("style  page          js   css  font total  preLCP  reqs   FCP   LCP   CLS   TBT");
for (const style of styles) {
	for (const p of pages) {
		const path = p === "party" ? `/p/${code}` : p === "tv" ? `/p/${code}?screen=1` : p;
		const results: Visit[] = [];
		for (let i = 0; i < runs; i++) results.push(await visit(browser, style, path, p !== "tv"));
		const pick = (f: (v: Visit) => number) => median(results.map(f));
		const first = results[0] as Visit;
		const total = pick((v) => v.js + v.css + v.font + v.other);
		console.log(
			`${style.padEnd(6)} ${p.padEnd(8)} ${kb(pick((v) => v.js))} ${kb(pick((v) => v.css))} ${kb(pick((v) => v.font))} ${kb(total)} ${kb(pick((v) => v.critical))}  ${String(first.requests).padStart(5)} ${pick(
				(v) => v.fcp,
			)
				.toFixed(0)
				.padStart(5)} ${pick((v) => v.lcp)
				.toFixed(0)
				.padStart(5)} ${pick((v) => v.cls)
				.toFixed(3)
				.padStart(5)} ${pick((v) => v.tbt)
				.toFixed(0)
				.padStart(5)}`,
		);
		if (args.has("verbose"))
			console.log(
				`   shifts: ${first.shifts.join(" ; ")}\n   js: ${first.scripts.join(", ")}\n   fonts: ${first.fonts.join(", ")}\n   css: ${first.css_files.join(", ")}`,
			);
	}
}
await browser.close();
server.stop();
stopPreview();
process.exit(0);
