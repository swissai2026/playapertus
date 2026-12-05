import { useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { metaTags, pageMeta } from "../../shared/seo";
import { useLocale } from "../i18n";

function upsert(key: string, id: string, value: string) {
	const link = key === "rel";
	const selector = `${link ? "link" : "meta"}[${key}="${id}"]`;
	let el = document.head.querySelector(selector);
	if (!el) {
		el = document.createElement(link ? "link" : "meta");
		el.setAttribute(key, id);
		document.head.append(el);
	}
	el.setAttribute(link ? "href" : "content", value);
}

/** Keeps the title and the search and social tags in step with the page the router shows. */
export function useSeo() {
	const { pathname } = useLocation();
	const locale = useLocale();
	useEffect(() => {
		const meta = pageMeta(pathname, locale);
		document.title = meta.title;
		document.documentElement.lang = locale;
		for (const tag of metaTags(meta, window.location.origin, locale)) upsert(tag.key, tag.id, tag.value);
	}, [pathname, locale]);
}
