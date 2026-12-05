import { useT } from "../i18n";
import { Shell } from "../ui/Shell";

export default function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
	const t = useT();
	return (
		<Shell>
			<h1 className="text-5xl">{doc === "privacy" ? t.legal.privacy : t.legal.terms}</h1>
		</Shell>
	);
}
