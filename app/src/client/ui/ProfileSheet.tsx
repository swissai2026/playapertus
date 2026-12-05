import { useRef, useState } from "react";
import { defaultLanguages, SPOKEN, SPOKEN_NAMES, type Spoken } from "../../shared/languages";
import { LOCALES } from "../../shared/locale";
import { LOCALE_NAMES, useT } from "../i18n";
import { usePlayerId } from "../lib/identity";
import { getSettings, updateSettings, useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { Avatar } from "./Avatar";
import { CantonPicker } from "./CantonPicker";
import { Button, Input, Label, MultiSelect, Segmented, Toggle } from "./core";
import { Sheet } from "./feedback";
import { SoundControls } from "./Shell";

/** Name, canton, language and consent. `code` names the party the player is about to join. */
export function ProfileSheet({
	open,
	onClose,
	code,
	sound: withSound = false,
}: {
	open: boolean;
	onClose: () => void;
	code?: string;
	/** Also offer sound and music, for a player in the middle of a party. */
	sound?: boolean;
}) {
	const t = useT();
	const initial = getSettings();
	const locale = useSettings((s) => s.locale);
	const [name, setName] = useState(initial.name);
	const [canton, setCanton] = useState(initial.canton);
	const [chosen, setChosen] = useState<Spoken[] | null>(initial.languages.length ? initial.languages : null);
	const [share, setShare] = useState(initial.share);
	const [missing, setMissing] = useState(false);
	const input = useRef<HTMLInputElement>(null);
	const id = usePlayerId();
	const valid = name.trim().length > 0;
	// Until the player picks, the chips follow their canton and app language.
	const languages = chosen ?? defaultLanguages(canton, locale);

	const save = () => {
		if (!valid) {
			setMissing(true);
			input.current?.focus();
			sound.play("error");
			return;
		}
		updateSettings({ name: name.trim().slice(0, 24), canton, languages, share, onboarded: true });
		sound.play("join");
		onClose();
	};

	return (
		<Sheet open={open} onClose={() => valid && save()} title={t.profile.title}>
			<form
				className="space-y-5"
				noValidate
				onSubmit={(e) => {
					e.preventDefault();
					save();
				}}
			>
				<div>
					<h2 className="text-3xl">{t.profile.title}</h2>
					{code && <p className="mt-1 text-muted">{t.profile.joining(code)}</p>}
				</div>
				<div className="flex items-center gap-3">
					<Avatar id={id ?? "?"} name={name || "?"} size={64} />
					<div className="min-w-0 flex-1">
						<label htmlFor="profile-name" className="label mb-1 block">
							{t.profile.name}
						</label>
						<Input
							id="profile-name"
							ref={input}
							autoFocus
							value={name}
							maxLength={24}
							autoComplete="nickname"
							enterKeyHint="go"
							aria-invalid={missing && !valid}
							aria-describedby={missing && !valid ? "profile-name-error" : undefined}
							placeholder={t.profile.namePlaceholder}
							onChange={(e) => setName(e.target.value)}
						/>
					</div>
				</div>
				{missing && !valid && (
					<p id="profile-name-error" role="alert" className="-mt-2 font-semibold text-bad">
						{t.profile.nameRequired}
					</p>
				)}
				<div>
					<Label className="mb-2">{t.profile.language}</Label>
					<Segmented
						label={t.profile.language}
						value={locale}
						onChange={(next) => updateSettings({ locale: next })}
						options={LOCALES.map((value) => ({ value, label: LOCALE_NAMES[value] }))}
					/>
				</div>
				<div>
					<Label className="mb-1">{t.profile.languages}</Label>
					<p className="mb-2 text-muted text-sm">{t.profile.languagesHelp}</p>
					<MultiSelect
						label={t.profile.languages}
						value={languages}
						onChange={setChosen}
						options={SPOKEN.map((value) => ({ value, label: SPOKEN_NAMES[value] }))}
					/>
				</div>
				<div className="rounded-card border-2 border-line p-4">
					<Toggle checked={share} onChange={setShare} label={t.profile.share} help={t.profile.shareHelp} />
				</div>
				<div>
					<Label className="mb-1">{t.profile.canton}</Label>
					<p className="mb-2 text-muted text-sm">{t.profile.cantonHelp}</p>
					<CantonPicker value={canton} onChange={setCanton} noneLabel={t.profile.noCanton} />
				</div>
				{withSound && <SoundControls />}
				<div className="sticky -bottom-6 z-10 -mx-6 -mb-6 bg-surface px-6 pt-3 pb-6">
					<Button type="submit" size="lg" className="w-full" cue={null}>
						{t.profile.save}
					</Button>
				</div>
			</form>
		</Sheet>
	);
}
