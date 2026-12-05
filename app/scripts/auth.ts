/**
 * Claim a handle with a passkey on one device, then sign in with the same
 * passkey on another, using Chromium's virtual authenticator.
 *
 *   bun scripts/auth.ts [--out /tmp/auth] [--host http://localhost:5173]
 */
import { type BrowserContext, chromium, type Page } from "playwright";
import { en } from "../src/client/i18n/en";
import { parseArgs } from "./args";
import { startTestServer } from "./test-server";

const args = parseArgs();
const base = args.get("host") ?? (await startTestServer()).base;
const out = args.get("out") ?? "/tmp/auth";
const handle = `tester_${Math.floor(Math.random() * 1e6)}`;

const browser = await chromium.launch();

async function device(
	name: string,
): Promise<{ context: BrowserContext; page: Page; authenticator: string; cdp: import("playwright").CDPSession }> {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
	const page = await context.newPage();
	page.on("pageerror", (e) => console.error(`${name} page error:`, e.message));
	const cdp = await context.newCDPSession(page);
	await cdp.send("WebAuthn.enable");
	const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", {
		options: {
			protocol: "ctap2",
			transport: "internal",
			hasResidentKey: true,
			hasUserVerification: true,
			isUserVerified: true,
			automaticPresenceSimulation: true,
		},
	});
	await page.goto(base);
	await page.evaluate(
		(n) =>
			localStorage.setItem(
				"apertus-party",
				JSON.stringify({ style: "fete", locale: "en", name: n, canton: "BE", onboarded: true, sound: false }),
			),
		name,
	);
	return { context, page, authenticator: authenticatorId, cdp };
}

function check(ok: boolean, what: string) {
	console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
	if (!ok) process.exitCode = 1;
}

// Phone: a guest claims a name and saves it with a passkey.
const phone = await device("Ueli");
await phone.page.goto(`${base}/me`);
await phone.page.getByLabel(en.account.handle).fill(handle);
await phone.page.getByRole("button", { name: en.account.claim }).click();
await phone.page.getByText(`@${handle}`, { exact: true }).waitFor({ timeout: 10_000 });
await phone.page.waitForTimeout(1500);
await phone.page.screenshot({ path: `${out}-1-claimed.png`, fullPage: true });
const { credentials } = await phone.cdp.send("WebAuthn.getCredentials", { authenticatorId: phone.authenticator });
check(credentials.length === 1, "passkey created on the phone");
check(await phone.page.getByText(en.account.passkeys(1)).isVisible(), "profile shows one passkey");

// Taken handles are refused for someone else.
const other = await device("Reto");
await other.page.goto(`${base}/me`);
await other.page.getByLabel(en.account.handle).fill(handle);
await other.page.getByRole("button", { name: en.account.claim }).click();
check(
	await other.page
		.getByText(en.account.problem.taken as string)
		.waitFor({ timeout: 5000 })
		.then(() => true)
		.catch(() => false),
	"taken handle refused",
);

// Laptop: the synced passkey signs in, and the history comes along.
const laptop = await device("Laptop");
await laptop.cdp.send("WebAuthn.addCredential", { authenticatorId: laptop.authenticator, credential: credentials[0] as never });
await laptop.page.goto(`${base}/me`);
await laptop.page.getByRole("button", { name: en.account.signIn }).click();
await laptop.page.getByText(`@${handle}`, { exact: true }).waitFor({ timeout: 10_000 });
check(true, "signed in on the laptop with the same passkey");
await laptop.page.waitForTimeout(1500);
await laptop.page.screenshot({ path: `${out}-2-signed-in.png`, fullPage: true });

// Signing out turns the laptop back into a guest.
await laptop.page.getByRole("button", { name: en.account.signOut }).click();
await laptop.page.getByRole("button", { name: en.account.claim }).waitFor({ timeout: 10_000 });
check(true, "signed out to a guest");

await browser.close();
