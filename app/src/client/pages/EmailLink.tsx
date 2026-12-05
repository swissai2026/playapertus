import { useMutation, useQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { Art } from "../art/scenes";
import { useT } from "../i18n";
import { api } from "../lib/api";
import { Button, Card, Spinner } from "../ui/core";
import { Shell } from "../ui/Shell";

const route = getRouteApi("/email");

/**
 * Where mailed links land. Opening the page changes nothing, so mail
 * scanners that fetch links cannot use them up; the button does.
 */
export default function EmailLinkPage() {
	const { do: kind, token } = route.useSearch();
	const t = useT().account.email;
	const link = useQuery({ queryKey: ["email-link", kind, token], queryFn: () => api.peekEmailLink(kind, token), retry: false });
	const use = useMutation({
		mutationFn: () => (kind === "signin" ? api.verifyEmailLink(token) : api.confirmEmailLink(token)),
		// A full load so the page starts over as the signed-in contributor.
		onSuccess: () => window.location.assign(kind === "signin" ? "/me" : "/me?email=confirmed"),
	});
	const failed = link.isError || use.isError;
	return (
		<Shell>
			<Card className="mx-auto max-w-md space-y-5 p-6 text-center sm:p-8">
				{link.isPending && (
					<div className="grid place-items-center py-10 text-accent-ink">
						<Spinner />
					</div>
				)}
				{failed && (
					<>
						<Art scene="lost" className="mx-auto h-32 w-full" />
						<h1 className="text-3xl">{kind === "signin" ? t.linkSignInTitle : t.linkConfirmTitle}</h1>
						<p className="text-muted" role="alert">
							{t.linkInvalid}
						</p>
						<Link to="/me" className="btn btn-plain">
							{t.linkBack}
						</Link>
					</>
				)}
				{link.data && !failed && (
					<>
						<Art scene="idle" className="mx-auto h-32 w-full" />
						<h1 className="text-3xl">{kind === "signin" ? t.linkSignInTitle : t.linkConfirmTitle}</h1>
						<p className="break-words text-muted">{(kind === "signin" ? t.linkSignInFor : t.linkConfirmFor)(link.data.email)}</p>
						<Button className="w-full" disabled={use.isPending || use.isSuccess} onClick={() => use.mutate()}>
							{use.isPending || use.isSuccess ? t.linkBusy : kind === "signin" ? t.linkSignIn(link.data.handle ?? "") : t.linkConfirm}
						</Button>
					</>
				)}
			</Card>
		</Shell>
	);
}
