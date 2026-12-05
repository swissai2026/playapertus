import { isLocale, type Locale } from "../../shared/locale";
import { decodeResult } from "../../shared/result";
import { findings, publicProfile } from "../db/queries";
import { findingsCard, profileCard, resultCard, siteCard } from "./cards";
import { renderPng } from "./render";

/** Cards change slowly; the result card is a pure function of its link. */
const MAX_AGE = { site: 86_400, findings: 3_600, profile: 3_600, result: 86_400 };

/** Serves `/og/*.png`, from the edge cache when it can. Null for paths that are not cards. */
export async function ogResponse(request: Request, env: Env, ctx: ExecutionContext): Promise<Response | null> {
	const url = new URL(request.url);
	const match = url.pathname.match(/^\/og\/(site|findings|u\/[a-z0-9_]{3,20}|r\/[^/]+)\.png$/i);
	if (!match || (request.method !== "GET" && request.method !== "HEAD")) return null;
	const kind = (match[1] as string).split("/")[0] as "site" | "findings" | "u" | "r";
	const rest = (match[1] as string).slice(kind.length + 1);
	const l = url.searchParams.get("l");
	const locale: Locale = isLocale(l) ? l : "en";

	const cache = (caches as CacheStorage & { default: Cache }).default;
	const key = new Request(url.toString());
	const hit = await cache.match(key);
	if (hit) return hit;

	const card = await draw(kind, rest, locale, url.host, env);
	if (!card) return new Response("not found", { status: 404, headers: { "Cache-Control": "public, max-age=300" } });
	const maxAge = MAX_AGE[kind === "u" ? "profile" : kind === "r" ? "result" : kind];
	const response = new Response(card, {
		headers: { "Content-Type": "image/png", "Cache-Control": `public, max-age=${maxAge}, s-maxage=${maxAge}` },
	});
	ctx.waitUntil(cache.put(key, response.clone()));
	return response;
}

async function draw(
	kind: "site" | "findings" | "u" | "r",
	rest: string,
	locale: Locale,
	host: string,
	env: Env,
): Promise<Uint8Array<ArrayBuffer> | null> {
	switch (kind) {
		case "site":
			return renderPng(siteCard(host, locale));
		case "findings":
			return renderPng(findingsCard(await findings(env.DB), locale));
		case "u": {
			const profile = await publicProfile(env.DB, rest);
			return profile && renderPng(profileCard(profile, locale));
		}
		case "r": {
			const result = decodeResult(rest);
			return result && renderPng(resultCard(result));
		}
	}
}
