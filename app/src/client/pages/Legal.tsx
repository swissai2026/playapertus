import { Link } from "@tanstack/react-router";
import { useLocale, useT } from "../i18n";
import { Card } from "../ui/core";
import { Shell } from "../ui/Shell";
import { DOCS, type DocId, UPDATED } from "./legal/content";

/** A short document in plain words: a lead, then a few titled sections. */
function Doc({ id }: { id: DocId }) {
	const t = useT();
	const locale = useLocale();
	const doc = DOCS[locale][id];
	return (
		<Shell>
			<article className="mx-auto max-w-2xl space-y-8 py-4">
				<header className="space-y-4">
					<h1 className="text-5xl">{doc.title}</h1>
					<p className="text-pretty text-xl leading-relaxed">{doc.lead}</p>
					{id !== "about" && (
						<p className="label">
							{t.legal.updated} {new Date(UPDATED).toLocaleDateString(locale, { dateStyle: "long" })}
						</p>
					)}
				</header>
				{doc.sections.map((section, i) => (
					<Card key={section.title} tiltKey={section.title} delay={i * 0.04} className="space-y-3 p-6">
						<h2 className="text-2xl">{section.title}</h2>
						{section.body.map((paragraph) => (
							<p key={paragraph} className="leading-relaxed">
								{paragraph}
							</p>
						))}
					</Card>
				))}
				{id === "about" ? (
					<div className="flex flex-wrap gap-3">
						<Link to="/" className="btn btn-primary">
							{t.home.create}
						</Link>
						<Link to="/findings" className="btn btn-plain">
							{t.home.findingsTeaser} →
						</Link>
					</div>
				) : (
					<p className="text-muted">
						<Link to="/me" className="underline underline-offset-2 hover:text-accent-ink">
							{t.legal.yourData}
						</Link>
					</p>
				)}
			</article>
		</Shell>
	);
}

export const Privacy = () => <Doc id="privacy" />;
export const Terms = () => <Doc id="terms" />;
export const About = () => <Doc id="about" />;
