import { isLocale, LOCALES, type Locale } from "../shared/locale";
import { type MetaTag, metaTags, pageMeta, STATIC_PAGES } from "../shared/seo";
import { publicHandles, publicProfile } from "./db/queries";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The first language in `Accept-Language` the site speaks. Crawlers send none and get English. */
function localeOf(request: Request): Locale {
	for (const part of (request.headers.get("Accept-Language") ?? "").split(",")) {
		const tag = part.split(";")[0]?.trim().slice(0, 2).toLowerCase();
		if (isLocale(tag)) return tag;
	}
	return LOCALES[0];
}

function tagHtml(tag: MetaTag): string {
	return tag.key === "rel"
		? `<link rel="${tag.id}" href="${esc(tag.value)}" data-seo>`
		: `<meta ${tag.key}="${tag.id}" content="${esc(tag.value)}" data-seo>`;
}

const HTML_ROUTES = /^\/(findings|daily|me|privacy|terms|p\/[^/]+|u\/[^/]+|r\/[^/]+)?$/;

/** The page a browser or link-preview crawler asked for, with its own title and social tags written into the HTML. */
async function page(request: Request, env: Env, pathname: string): Promise<Response> {
	const origin = new URL(request.url).origin;
	const locale = localeOf(request);
	const upstream = await env.ASSETS.fetch(request);
	if (!upstream.headers.get("Content-Type")?.includes("text/html")) return upstream;
	let meta = pageMeta(pathname, locale);
	const handle = pathname.match(/^\/u\/([a-z0-9_]{3,20})$/i)?.[1];
	if (handle) {
		const profile = await publicProfile(env.DB, handle);
		meta = profile ? pageMeta(`/u/${profile.handle}`, locale) : { ...pageMeta("/nowhere", locale), path: pathname };
	}
	const tags = metaTags(meta, origin, locale).map(tagHtml).join("");
	const rewritten = new HTMLRewriter()
		.on("html", { element: (e) => void e.setAttribute("lang", locale) })
		.on("title", { element: (e) => void e.setInnerContent(meta.title) })
		.on("head", { element: (e) => void e.append(tags, { html: true }) })
		.transform(upstream);
	const headers = new Headers(rewritten.headers);
	headers.append("Vary", "Accept-Language");
	return new Response(rewritten.body, { status: upstream.status, headers });
}

function robots(origin: string): Response {
	const body = `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /me\nDisallow: /p/\n\nSitemap: ${origin}/sitemap.xml\n`;
	return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}

async function sitemap(origin: string, env: Env): Promise<Response> {
	const paths = [...STATIC_PAGES, ...(await publicHandles(env.DB)).map((h) => `/u/${h}`)];
	const urls = paths.map((p) => `<url><loc>${esc(origin + p)}</loc></url>`).join("");
	const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>\n`;
	return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}

/** Robots, sitemap and every SPA entry page. Null for anything else. */
export async function seoResponse(request: Request, env: Env): Promise<Response | null> {
	if (request.method !== "GET" && request.method !== "HEAD") return null;
	const url = new URL(request.url);
	if (url.pathname === "/robots.txt") return robots(url.origin);
	if (url.pathname === "/sitemap.xml") return sitemap(url.origin, env);
	if (HTML_ROUTES.test(url.pathname.replace(/(.)\/+$/, "$1"))) return page(request, env, url.pathname);
	return null;
}
