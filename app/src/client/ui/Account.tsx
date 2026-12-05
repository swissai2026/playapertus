import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import type { MeData } from "../../shared/api";
import { handleProblem, normalizeHandle } from "../../shared/handle";
import { useT } from "../i18n";
import { api } from "../lib/api";
import { forgetDevice, renewSession } from "../lib/identity";
import { featuresQuery } from "../lib/queries";
import { getSettings, profileOf, resetProfile } from "../lib/settings";
import { ChartCard } from "../viz/charts";
import { Button, Chip, cx } from "./core";
import { Toast, useFlash } from "./feedback";
import { Icon } from "./icons";
import { EmailSignIn, RecoveryEmail } from "./RecoveryEmail";

type Profile = MeData["profile"];

/**
 * Guest or contributor. Guests can claim a handle (saved with a passkey) or
 * sign in with a passkey they already have; contributors manage both.
 */
export function Account({ profile, fresh = false }: { profile: Profile | null; fresh?: boolean }) {
	const t = useT();
	const [message, flash] = useFlash();
	const queries = useQueryClient();
	const refresh = useCallback(() => queries.invalidateQueries({ queryKey: ["me"] }), [queries]);
	const supported = browserSupportsWebAuthn();
	// Until the server says otherwise, mail is off: no email form that might not work.
	const mail = useQuery(featuresQuery).data?.mail ?? false;
	useEffect(() => {
		const url = new URL(window.location.href);
		const result = url.searchParams.get("email");
		if (!result) return;
		flash(result === "confirmed" ? t.account.email.confirmed : t.account.email.invalidLink);
		url.searchParams.delete("email");
		window.history.replaceState(null, "", url);
		refresh();
	}, [flash, refresh, t]);
	return (
		<>
			{profile?.handle ? (
				<div className="space-y-6">
					<Contributor profile={profile} supported={supported} mail={mail} flash={flash} refresh={refresh} />
					{mail && <RecoveryEmail profile={profile} flash={flash} refresh={refresh} />}
				</div>
			) : (
				<Claim profile={profile} fresh={fresh} supported={supported} mail={mail} flash={flash} refresh={refresh} />
			)}
			<Toast message={message} />
			{!supported && <p className="mt-2 text-muted text-sm">{t.account.noPasskeys}</p>}
		</>
	);
}

interface Props {
	supported: boolean;
	/** Recovery email and sign-in links are available. */
	mail: boolean;
	flash: (message: string) => void;
	refresh: () => void;
}

/** Handle field with live validation; shared by claiming and renaming. */
function HandleForm({
	initial,
	credit: initialCredit,
	submit,
	onDone,
	busyLabel,
}: {
	initial: string;
	credit: boolean;
	submit: string;
	busyLabel: string;
	onDone: (handle: string, credit: boolean) => Promise<void>;
}) {
	const t = useT();
	const [raw, setRaw] = useState(initial);
	const [credit, setCredit] = useState(initialCredit);
	const [busy, setBusy] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);
	const handle = normalizeHandle(raw);
	const local = handle ? handleProblem(handle) : "format";
	return (
		<form
			className="space-y-3"
			onSubmit={async (e) => {
				e.preventDefault();
				if (local) return setProblem(local);
				setBusy(true);
				setProblem(null);
				const result = await api.claimHandle(handle, credit, profileOf(getSettings())).catch(() => null);
				if (!result?.ok) {
					setBusy(false);
					return setProblem(result && !result.ok ? result.problem : "unknown-player");
				}
				await onDone(handle, credit);
				setBusy(false);
			}}
		>
			<label className="block space-y-1">
				<span className="label">{t.account.handle}</span>
				<span className="field flex items-center gap-1 py-0">
					<span className="font-mono text-muted">@</span>
					<input
						className="min-h-11 w-full bg-transparent font-mono outline-none"
						value={raw}
						maxLength={21}
						autoCapitalize="none"
						autoComplete="username"
						spellCheck={false}
						aria-invalid={problem !== null}
						aria-describedby="handle-problem"
						onChange={(e) => {
							setRaw(e.target.value);
							setProblem(null);
						}}
					/>
				</span>
			</label>
			<p id="handle-problem" className={cx("min-h-5 text-sm", problem ? "text-bad" : "text-muted")} role={problem ? "alert" : undefined}>
				{problem ? t.account.problem[problem] : t.account.problem.format}
			</p>
			<label className="flex min-h-11 items-center gap-3">
				<input type="checkbox" className="size-5 accent-[var(--s-accent)]" checked={credit} onChange={(e) => setCredit(e.target.checked)} />
				<span>{handle && !local ? t.account.credit(handle) : t.account.creditPlain}</span>
			</label>
			<Button type="submit" disabled={busy || !raw}>
				{busy ? busyLabel : submit}
			</Button>
		</form>
	);
}

function Claim({ fresh, supported, mail, flash, refresh }: Props & { profile: Profile | null; fresh: boolean }) {
	const t = useT();
	return (
		<div className="space-y-6">
			<p className="flex flex-wrap items-center gap-3">
				<Chip>{t.account.guest}</Chip>
				<span className="text-muted">{t.account.guestHelp}</span>
			</p>
			<div className={cx("grid grid-cols-1 gap-6", (supported || mail) && "lg:grid-cols-2")}>
				<ChartCard
					title={t.account.claimTitle}
					help={`${fresh ? t.account.claimHelpFresh : t.account.claimHelp}${mail ? ` ${t.account.emailOptional}` : ""}`}
				>
					<HandleForm
						initial=""
						credit
						submit={supported ? t.account.claim : t.account.save}
						busyLabel={t.account.saving}
						onDone={async () => {
							if (supported) {
								await api
									.addPasskey()
									.then(() => flash(t.account.passkeyAdded))
									.catch(() => flash(t.account.passkeyFailed));
							}
							refresh();
						}}
					/>
				</ChartCard>
				{(supported || mail) && (
					<ChartCard title={t.account.signInTitle}>
						<div className="flex flex-wrap items-center gap-3">
							{supported && <SignIn flash={flash} refresh={refresh} />}
							{mail && <EmailSignIn flash={flash} />}
						</div>
					</ChartCard>
				)}
			</div>
		</div>
	);
}

function SignIn({ flash, refresh }: Omit<Props, "supported" | "mail">) {
	const t = useT();
	const [busy, setBusy] = useState(false);
	return (
		<Button
			variant="plain"
			disabled={busy}
			onClick={async () => {
				setBusy(true);
				try {
					await api.signIn();
					await renewSession();
					const me = await api.me().catch(() => null);
					flash(me?.profile.handle ? t.account.signedIn(me.profile.handle) : t.account.passkeyAdded);
					refresh();
				} catch {
					flash(t.account.signInFailed);
				}
				setBusy(false);
			}}
		>
			<Icon name="key" className="size-4" /> {t.account.signIn}
		</Button>
	);
}

function Contributor({ profile, supported, mail, flash, refresh }: Props & { profile: Profile }) {
	const t = useT();
	const [editing, setEditing] = useState(false);
	const handle = profile.handle as string;
	const safe = profile.passkeys > 0 || profile.email !== null;
	return (
		<ChartCard
			title={
				<span className="flex flex-wrap items-center gap-3">
					{t.account.contributor}
					<Chip>{t.account.member}</Chip>
				</span>
			}
		>
			{editing ? (
				<HandleForm
					initial={handle}
					credit={profile.credit === 1}
					submit={t.account.save}
					busyLabel={t.account.saving}
					onDone={async () => {
						setEditing(false);
						refresh();
					}}
				/>
			) : (
				<div className="space-y-4">
					<p className="display break-all text-4xl">@{handle}</p>
					<p className="text-muted">
						{profile.credit === 1 ? t.account.credited(handle) : t.account.anonymous}
						<br />
						{t.account.passkeys(profile.passkeys)}
					</p>
					<div className="space-y-1">
						<Chip tone={safe ? "good" : "bad"}>
							<Icon name={safe ? "check" : "close"} className="size-3.5" />
							{safe ? t.account.recoverable : t.account.atRisk}
						</Chip>
						{!safe && <p className="text-muted text-sm">{mail ? t.account.atRiskHelp : t.account.atRiskHelpPasskey}</p>}
					</div>
					<div className="grid gap-3 sm:flex sm:flex-wrap">
						{supported && (
							<Button
								variant="plain"
								className="w-full sm:w-auto"
								onClick={() =>
									api
										.addPasskey()
										.then(() => {
											flash(t.account.passkeyAdded);
											refresh();
										})
										.catch(() => flash(t.account.passkeyFailed))
								}
							>
								<Icon name="plus" className="size-4" /> {t.account.addPasskey}
							</Button>
						)}
						<Button variant="plain" className="w-full sm:w-auto" onClick={() => setEditing(true)}>
							<Icon name="pen" className="size-4" /> {t.account.change}
						</Button>
						<Button
							variant="ghost"
							onClick={async () => {
								await forgetDevice();
								resetProfile();
								flash(t.account.signedOut);
								refresh();
							}}
						>
							{t.account.signOut}
						</Button>
					</div>
				</div>
			)}
		</ChartCard>
	);
}
