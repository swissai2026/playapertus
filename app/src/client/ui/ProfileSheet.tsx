import { useState } from "react";
import { useT } from "../i18n";
import { usePlayerId } from "../lib/identity";
import { getSettings, updateSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { Avatar } from "./Avatar";
import { CantonPicker } from "./CantonPicker";
import { Button, Input, Label, Toggle } from "./core";
import { Sheet } from "./feedback";

export function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
	const t = useT();
	const initial = getSettings();
	const [name, setName] = useState(initial.name);
	const [canton, setCanton] = useState(initial.canton);
	const [share, setShare] = useState(initial.share);
	const id = usePlayerId();
	const valid = name.trim().length > 0;

	const save = () => {
		if (!valid) return;
		updateSettings({ name: name.trim().slice(0, 24), canton, share, onboarded: true });
		sound.play("join");
		onClose();
	};

	return (
		<Sheet open={open} onClose={() => valid && save()} title={t.profile.title}>
			<form
				className="space-y-5"
				onSubmit={(e) => {
					e.preventDefault();
					save();
				}}
			>
				<h2 className="text-3xl">{t.profile.title}</h2>
				<div className="flex items-center gap-3">
					<Avatar id={id ?? "?"} name={name || "?"} size={64} />
					<div className="flex-1">
						<label htmlFor="profile-name" className="label mb-1 block">
							{t.profile.name}
						</label>
						<Input
							id="profile-name"
							autoFocus
							value={name}
							maxLength={24}
							placeholder={t.profile.namePlaceholder}
							onChange={(e) => setName(e.target.value)}
						/>
					</div>
				</div>
				<div>
					<Label className="mb-1">{t.profile.canton}</Label>
					<p className="mb-2 text-muted text-sm">{t.profile.cantonHelp}</p>
					<CantonPicker value={canton} onChange={setCanton} noneLabel={t.profile.noCanton} />
				</div>
				<Toggle checked={share} onChange={setShare} label={t.profile.share} help={t.profile.shareHelp} />
				<Button type="submit" size="lg" className="w-full" disabled={!valid} cue={null}>
					{t.profile.save}
				</Button>
			</form>
		</Sheet>
	);
}
