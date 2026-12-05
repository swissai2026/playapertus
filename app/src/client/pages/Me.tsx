import { useT } from "../i18n";
import { Shell } from "../ui/Shell";

export default function MePage() {
	const t = useT();
	return (
		<Shell>
			<h1 className="text-5xl">{t.me.title}</h1>
		</Shell>
	);
}
