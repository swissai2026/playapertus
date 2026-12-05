import { useState } from "react";
import type { MeData } from "../../shared/api";
import { useT } from "../i18n";
import { api } from "../lib/api";
import { ChartCard } from "../viz/charts";
import { Button, cx } from "./core";

interface FieldProps {
	submit: string;
	onSubmit: (email: string) => Promise<string | null>;
	onDone: () => void;
}

/** One address and a send button; onSubmit answers with a problem to show, or null. */
function EmailForm({ submit, onSubmit, onDone }: FieldProps) {
	const t = useT();
	const [email, setEmail] = useState("");
	const [busy, setBusy] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);
	return (
		<form
			className="space-y-3"
			onSubmit={async (e) => {
				e.preventDefault();
				setBusy(true);
				const failed = await onSubmit(email);
				setBusy(false);
				setProblem(failed);
				if (!failed) {
					setEmail("");
					onDone();
				}
			}}
		>
			<label className="block space-y-1">
				<span className="label">{t.account.email.label}</span>
				<input
					className="field min-h-11 w-full"
					type="email"
					value={email}
					maxLength={254}
					autoComplete="email"
					autoCapitalize="none"
					spellCheck={false}
					required
					onChange={(e) => setEmail(e.target.value)}
				/>
			</label>
			<p className={cx("min-h-5 text-bad text-sm")} role={problem ? "alert" : undefined}>
				{problem}
			</p>
			<Button type="submit" disabled={busy || !email}>
				{busy ? t.account.email.sending : submit}
			</Button>
		</form>
	);
}

/** Contributors add, change or remove the address that can sign them in without a passkey. */
export function RecoveryEmail({
	profile,
	flash,
	refresh,
}: {
	profile: MeData["profile"];
	flash: (m: string) => void;
	refresh: () => void;
}) {
	const t = useT();
	const [editing, setEditing] = useState(false);
	const { email, pendingEmail } = profile;
	const showForm = editing || (!email && !pendingEmail);
	return (
		<ChartCard title={t.account.email.title} help={t.account.email.help}>
			<div className="space-y-4">
				{email && <p className="break-all font-mono">{t.account.email.active(email)}</p>}
				{pendingEmail && <p className="break-all text-muted">{t.account.email.pending(pendingEmail)}</p>}
				{!email && !pendingEmail && <p className="text-muted">{t.account.email.none}</p>}
				{showForm ? (
					<EmailForm
						submit={t.account.email.send}
						onSubmit={(address) =>
							api.setEmail(address).then(
								() => {
									flash(t.account.email.sent);
									return null;
								},
								(e: Error) => (e.message.startsWith("429") ? t.account.email.limited : t.account.email.failed),
							)
						}
						onDone={() => {
							setEditing(false);
							refresh();
						}}
					/>
				) : (
					<div className="flex flex-wrap gap-3">
						<Button variant="plain" onClick={() => setEditing(true)}>
							{email ? t.account.email.change : t.account.email.add}
						</Button>
						<Button
							variant="ghost"
							onClick={async () => {
								await api.removeEmail();
								flash(t.account.email.removed);
								refresh();
							}}
						>
							{t.account.email.remove}
						</Button>
					</div>
				)}
			</div>
		</ChartCard>
	);
}

/** Sign in from the guest screen with a link mailed to the recovery address. */
export function EmailSignIn({ flash }: { flash: (m: string) => void }) {
	const t = useT();
	const [open, setOpen] = useState(false);
	if (!open)
		return (
			<Button variant="plain" onClick={() => setOpen(true)}>
				{t.account.email.signInLink}
			</Button>
		);
	return (
		<div className="w-full">
			<EmailForm
				submit={t.account.email.signInSend}
				onSubmit={(address) =>
					api.emailLink(address).then(
						() => {
							flash(t.account.email.signInSent);
							return null;
						},
						() => t.account.email.failed,
					)
				}
				onDone={() => setOpen(false)}
			/>
		</div>
	);
}
