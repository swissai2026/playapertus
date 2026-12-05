import { CANTONS, type CantonCode } from "../../shared/cantons";
import { useCantonName } from "../i18n";
import { sound } from "../sound/engine";
import { cx } from "./core";

/** Compact grid of the 26 cantons, quick to tap on a phone. */
export function CantonPicker({
	value,
	onChange,
	noneLabel,
}: {
	value: CantonCode | null;
	onChange: (c: CantonCode | null) => void;
	noneLabel: string;
}) {
	const cantonName = useCantonName();
	const pick = (c: CantonCode | null) => {
		sound.play("tap");
		onChange(c);
	};
	return (
		<div>
			<div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
				{CANTONS.map((c) => (
					<button
						key={c.code}
						type="button"
						title={cantonName(c.code)}
						aria-pressed={value === c.code}
						onClick={() => pick(c.code)}
						className={cx(
							"rounded-control border-2 py-2 font-bold font-mono text-sm transition-transform",
							value === c.code ? "scale-105 border-ink bg-accent text-on-accent" : "border-line bg-raised hover:border-ink",
						)}
					>
						{c.code}
					</button>
				))}
			</div>
			<button type="button" onClick={() => pick(null)} className={cx("chip mt-2 cursor-pointer", value === null && "bg-ink text-bg")}>
				{noneLabel}
			</button>
		</div>
	);
}
