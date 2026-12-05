import type { Locale } from "../../../shared/locale";

export interface Section {
	title: string;
	body: string[];
}

export interface Doc {
	title: string;
	lead: string;
	sections: Section[];
}

export type DocId = "privacy" | "terms" | "about";

/** When the privacy policy and terms last changed in substance. */
export const UPDATED = "2026-12-05";

export const DOCS: Record<Locale, Record<DocId, Doc>> = {
	en: {
		about: {
			title: "Why this exists",
			lead: "Apertus is Switzerland's own open AI. We built a party to find out how well it really knows us.",
			sections: [
				{
					title: "Switzerland's open model",
					body: [
						"Apertus was trained by EPFL, ETH Zurich and the Swiss National Supercomputing Centre, on text in more than 1,800 languages. Its weights, its data and its recipe are all public.",
						"Open is a promise: anyone can check it, and anyone can make it better.",
					],
				},
				{
					title: "But does it get how we talk?",
					body: [
						"A model can know the textbook and still miss the train-station French of Lausanne, a Bernese shrug, a Ticinese joke or a word of Romansh. That is hard to measure in a lab, and easy to notice around a table with friends.",
					],
				},
				{
					title: "Every round is a tiny experiment",
					body: [
						"When Apertus blends in, it knows us. When you catch it, it slipped, and the way it slipped tells us what it is missing.",
						"Each round goes into the public data page and into an open dataset that researchers can use to make Swiss AI better. Your own answers go in too, because that is the point of playing, but never with your name unless you ask for credit. You can switch sharing off at any time.",
					],
				},
				{
					title: "Made for an evening, not a lab",
					body: [
						"Five short games, one phone each, a big screen if you have one. For a 20-year-old and a 65-year-old alike, in French, German, Italian and English.",
					],
				},
			],
		},
		privacy: {
			title: "Privacy",
			lead: "Play without an account. We keep the minimum to run the game, your words are public only if you say so, and you can take or delete everything at any time.",
			sections: [
				{
					title: "What we store",
					body: [
						"A random player id in a cookie, so your phone stays you between rounds. No ads, no tracking across sites.",
						"The name, canton and language you set. Your votes and scores, to run the game and count where Apertus gets it right.",
						"What you type in a game, while sharing is on. It is on by default, and you can switch it off in your profile or settings at any time. While it is off, nothing you write is kept.",
						"If you claim a public name: the handle, the public key of your passkey (never a password), and an optional recovery email that is never shown and never published.",
					],
				},
				{
					title: "What is public",
					body: [
						"The public data page and the open dataset (CC BY-SA 4.0): each round's prompt, Apertus's answer and how it went, plus shared answers without names.",
						"Your handle appears only if you choose to be credited. Leaderboards show credited names only.",
					],
				},
				{
					title: "Who helps us run it",
					body: [
						"Cloudflare hosts the site and the database. Apertus runs on Public AI inference. What we send to Apertus is game text, never your name. Recovery emails are sent through Infomaniak in Switzerland.",
						"We measure page speed with anonymous numbers that carry no id and no address.",
					],
				},
				{
					title: "Your rights",
					body: [
						"Under the Swiss Federal Act on Data Protection you can see, correct, export and delete your data. All of it is on your page: download everything as a file, forget your answers, or delete your account with everything linked to it.",
					],
				},
			],
		},
		terms: {
			title: "Terms",
			lead: "A free game, for fun and for open research. Short rules, so everyone has a good time.",
			sections: [
				{
					title: "Be kind",
					body: [
						"No hate, no harassment, nothing sexual, and no personal details about anyone, yourself included. Pick a name you would say out loud at a party.",
						"We may remove answers and names that break this. You can report a public name from its page.",
					],
				},
				{
					title: "What you share",
					body: [
						"While sharing is on (the default), your answers are published in the open dataset under CC BY-SA 4.0, without your name unless you ask for credit. You can switch sharing off and forget your answers at any time.",
					],
				},
				{
					title: "Apertus can be wrong",
					body: ["It is an AI and it makes mistakes. That is the point of the game. Nothing it says here is advice."],
				},
				{
					title: "No guarantees",
					body: ["The game is provided as it is, free of charge, and may change or pause. Swiss law applies."],
				},
			],
		},
	},
	fr: {
		about: {
			title: "Pourquoi ce projet",
			lead: "Apertus est l'IA ouverte de la Suisse. Nous avons inventé une fête pour savoir si elle nous connaît vraiment.",
			sections: [
				{
					title: "Le modèle ouvert de la Suisse",
					body: [
						"Apertus a été entraînée par l'EPFL, l'ETH Zurich et le Centre suisse de calcul scientifique, sur des textes dans plus de 1800 langues. Ses poids, ses données et sa recette sont publics.",
						"Ouvert, c'est une promesse : tout le monde peut la vérifier, et tout le monde peut l'améliorer.",
					],
				},
				{
					title: "Mais comprend-elle comment on parle ?",
					body: [
						"Un modèle peut connaître le manuel et rater le français de gare de Lausanne, un haussement d'épaules bernois, une blague tessinoise ou un mot de romanche. C'est difficile à mesurer en labo, et facile à remarquer autour d'une table entre amis.",
					],
				},
				{
					title: "Chaque manche est une petite expérience",
					body: [
						"Quand Apertus passe inaperçue, elle nous connaît. Quand vous la démasquez, elle a glissé, et la façon dont elle glisse montre ce qui lui manque.",
						"Chaque manche rejoint la page de données publique et un jeu de données ouvert que les chercheurs peuvent utiliser pour améliorer l'IA suisse. Vos propres réponses y entrent aussi, car c'est le but du jeu, mais jamais avec votre nom, sauf si vous demandez à être cité·e.",
					],
				},
				{
					title: "Fait pour une soirée, pas pour un labo",
					body: [
						"Cinq jeux courts, un téléphone chacun, un grand écran si vous en avez un. Pour 20 ans comme pour 65 ans, en français, allemand, italien et anglais.",
					],
				},
			],
		},
		privacy: {
			title: "Confidentialité",
			lead: "On joue sans compte. Nous gardons le minimum pour faire tourner le jeu, vos mots ne sont publics que si vous le voulez, et vous pouvez tout récupérer ou tout effacer à tout moment.",
			sections: [
				{
					title: "Ce que nous enregistrons",
					body: [
						"Un identifiant de joueur aléatoire dans un cookie, pour que votre téléphone reste vous d'une manche à l'autre. Pas de pub, pas de pistage entre sites.",
						"Le nom, le canton et la langue que vous choisissez. Vos votes et vos points, pour faire tourner le jeu et compter où Apertus a juste.",
						"Ce que vous écrivez dans un jeu, tant que le partage est activé. Il l'est par défaut, et vous pouvez le désactiver à tout moment dans votre profil ou les réglages. Désactivé, rien de ce que vous écrivez n'est gardé.",
						"Si vous réservez un nom public : le pseudo, la clé publique de votre passkey (jamais de mot de passe) et un e-mail de récupération facultatif, jamais affiché ni publié.",
					],
				},
				{
					title: "Ce qui est public",
					body: [
						"La page de données publique et le jeu de données ouvert (CC BY-SA 4.0) : la consigne de chaque manche, la réponse d'Apertus et le résultat, plus les réponses partagées, sans nom.",
						"Votre pseudo n'apparaît que si vous choisissez d'être cité·e. Les classements ne montrent que les noms cités.",
					],
				},
				{
					title: "Qui nous aide à le faire tourner",
					body: [
						"Cloudflare héberge le site et la base de données. Apertus tourne sur l'inférence de Public AI. Ce que nous envoyons à Apertus, c'est le texte du jeu, jamais votre nom. Les e-mails de récupération passent par Infomaniak, en Suisse.",
						"Nous mesurons la vitesse des pages avec des chiffres anonymes, sans identifiant ni adresse.",
					],
				},
				{
					title: "Vos droits",
					body: [
						"Selon la loi fédérale sur la protection des données, vous pouvez consulter, corriger, exporter et effacer vos données. Tout se trouve sur votre page : tout télécharger dans un fichier, oublier vos réponses ou supprimer votre compte avec tout ce qui y est lié.",
					],
				},
			],
		},
		terms: {
			title: "Conditions",
			lead: "Un jeu gratuit, pour s'amuser et pour la recherche ouverte. Des règles courtes, pour que tout le monde passe un bon moment.",
			sections: [
				{
					title: "Soyez sympa",
					body: [
						"Pas de haine, pas de harcèlement, rien de sexuel, et aucune donnée personnelle sur personne, vous compris. Choisissez un nom que vous diriez à voix haute en soirée.",
						"Nous pouvons retirer les réponses et les noms qui ne respectent pas ces règles. Vous pouvez signaler un nom public depuis sa page.",
					],
				},
				{
					title: "Ce que vous partagez",
					body: [
						"Tant que le partage est activé (par défaut), vos réponses sont publiées dans le jeu de données ouvert sous CC BY-SA 4.0, sans votre nom sauf si vous demandez à être cité·e. Vous pouvez désactiver le partage et oublier vos réponses à tout moment.",
					],
				},
				{
					title: "Apertus peut se tromper",
					body: ["C'est une IA et elle fait des erreurs. C'est tout l'intérêt du jeu. Rien de ce qu'elle dit ici n'est un conseil."],
				},
				{
					title: "Sans garantie",
					body: ["Le jeu est fourni tel quel, gratuitement, et peut changer ou faire une pause. Le droit suisse s'applique."],
				},
			],
		},
	},
	de: {
		about: {
			title: "Warum es das gibt",
			lead: "Apertus ist die offene KI der Schweiz. Wir haben eine Party erfunden, um herauszufinden, wie gut sie uns wirklich kennt.",
			sections: [
				{
					title: "Das offene Modell der Schweiz",
					body: [
						"Apertus wurde von der EPFL, der ETH Zürich und dem Schweizerischen Hochleistungsrechenzentrum trainiert, mit Texten in über 1800 Sprachen. Gewichte, Daten und Rezept sind öffentlich.",
						"Offen ist ein Versprechen: Alle können es prüfen, und alle können es besser machen.",
					],
				},
				{
					title: "Aber versteht sie, wie wir reden?",
					body: [
						"Ein Modell kann das Lehrbuch kennen und trotzdem das Bahnhofsfranzösisch von Lausanne, ein Berner Achselzucken, einen Tessiner Witz oder ein Wort Rätoromanisch verpassen. Das ist im Labor schwer zu messen und am Tisch mit Freunden leicht zu merken.",
					],
				},
				{
					title: "Jede Runde ist ein kleines Experiment",
					body: [
						"Wenn Apertus nicht auffällt, kennt sie uns. Wenn ihr sie erwischt, ist sie ausgerutscht, und wie sie ausrutscht, zeigt, was ihr fehlt.",
						"Jede Runde fliesst in die öffentliche Datenseite und in einen offenen Datensatz, mit dem die Forschung Schweizer KI besser machen kann. Deine eigenen Antworten kommen auch hinein, denn darum geht es beim Spielen, aber nie mit deinem Namen, ausser du willst genannt werden.",
					],
				},
				{
					title: "Gemacht für einen Abend, nicht fürs Labor",
					body: [
						"Fünf kurze Spiele, ein Handy pro Person, ein grosser Bildschirm, wenn ihr einen habt. Für 20-Jährige wie für 65-Jährige, auf Französisch, Deutsch, Italienisch und Englisch.",
					],
				},
			],
		},
		privacy: {
			title: "Datenschutz",
			lead: "Gespielt wird ohne Konto. Wir speichern nur das Nötigste, deine Worte sind nur öffentlich, wenn du es willst, und du kannst jederzeit alles mitnehmen oder löschen.",
			sections: [
				{
					title: "Was wir speichern",
					body: [
						"Eine zufällige Spieler-ID in einem Cookie, damit dein Handy von Runde zu Runde du bleibt. Keine Werbung, kein Tracking über andere Websites.",
						"Den Namen, den Kanton und die Sprache, die du wählst. Deine Stimmen und Punkte, damit das Spiel läuft und wir zählen können, wo Apertus richtig liegt.",
						"Was du in einem Spiel schreibst, solange Teilen eingeschaltet ist. Es ist standardmässig an, und du kannst es jederzeit in deinem Profil oder den Einstellungen ausschalten. Solange es aus ist, wird nichts gespeichert, was du schreibst.",
						"Wenn du einen öffentlichen Namen wählst: den Namen, den öffentlichen Schlüssel deines Passkeys (nie ein Passwort) und eine freiwillige Wiederherstellungs-E-Mail, die nie angezeigt und nie veröffentlicht wird.",
					],
				},
				{
					title: "Was öffentlich ist",
					body: [
						"Die öffentliche Datenseite und der offene Datensatz (CC BY-SA 4.0): die Aufgabe jeder Runde, die Antwort von Apertus und wie es ausging, dazu geteilte Antworten ohne Namen.",
						"Dein Name erscheint nur, wenn du genannt werden willst. Ranglisten zeigen nur genannte Namen.",
					],
				},
				{
					title: "Wer uns beim Betrieb hilft",
					body: [
						"Cloudflare hostet die Website und die Datenbank. Apertus läuft auf der Inferenz von Public AI. An Apertus schicken wir Spieltext, nie deinen Namen. Wiederherstellungs-E-Mails gehen über Infomaniak in der Schweiz.",
						"Die Ladezeit der Seiten messen wir mit anonymen Zahlen ohne ID und ohne Adresse.",
					],
				},
				{
					title: "Deine Rechte",
					body: [
						"Nach dem Schweizer Datenschutzgesetz kannst du deine Daten einsehen, berichtigen, exportieren und löschen. Alles findest du auf deiner Seite: alles als Datei herunterladen, deine Antworten vergessen oder dein Konto mit allem, was dazugehört, löschen.",
					],
				},
			],
		},
		terms: {
			title: "Nutzungsbedingungen",
			lead: "Ein Gratisspiel, zum Spass und für die offene Forschung. Kurze Regeln, damit alle eine gute Zeit haben.",
			sections: [
				{
					title: "Sei nett",
					body: [
						"Kein Hass, keine Belästigung, nichts Sexuelles und keine persönlichen Angaben über irgendwen, auch nicht über dich. Wähl einen Namen, den du an einer Party laut sagen würdest.",
						"Wir können Antworten und Namen entfernen, die dagegen verstossen. Einen öffentlichen Namen kannst du auf seiner Seite melden.",
					],
				},
				{
					title: "Was du teilst",
					body: [
						"Solange Teilen eingeschaltet ist (Standard), werden deine Antworten im offenen Datensatz unter CC BY-SA 4.0 veröffentlicht, ohne deinen Namen, ausser du willst genannt werden. Du kannst Teilen jederzeit ausschalten und deine Antworten vergessen lassen.",
					],
				},
				{
					title: "Apertus kann sich irren",
					body: ["Sie ist eine KI und macht Fehler. Genau darum geht es im Spiel. Nichts, was sie hier sagt, ist ein Rat."],
				},
				{
					title: "Keine Garantie",
					body: ["Das Spiel wird so angeboten, wie es ist, gratis, und kann sich ändern oder pausieren. Es gilt Schweizer Recht."],
				},
			],
		},
	},
	it: {
		about: {
			title: "Perché esiste",
			lead: "Apertus è l'IA aperta della Svizzera. Abbiamo inventato una festa per scoprire quanto ci conosce davvero.",
			sections: [
				{
					title: "Il modello aperto della Svizzera",
					body: [
						"Apertus è stata addestrata da EPFL, ETH Zurigo e dal Centro svizzero di calcolo scientifico, su testi in oltre 1800 lingue. Pesi, dati e ricetta sono pubblici.",
						"Aperto è una promessa: tutti possono verificarla, e tutti possono migliorarla.",
					],
				},
				{
					title: "Ma capisce come parliamo?",
					body: [
						"Un modello può conoscere il manuale e perdersi il francese da stazione di Losanna, un'alzata di spalle bernese, una battuta ticinese o una parola di romancio. In laboratorio è difficile da misurare, a tavola con gli amici è facile da notare.",
					],
				},
				{
					title: "Ogni round è un piccolo esperimento",
					body: [
						"Quando Apertus si mimetizza, ci conosce. Quando la scoprite, è scivolata, e il modo in cui scivola mostra cosa le manca.",
						"Ogni round finisce nella pagina pubblica dei dati e in un dataset aperto che la ricerca può usare per migliorare l'IA svizzera. Ci entrano anche le tue risposte, perché è lo scopo del gioco, ma mai con il tuo nome, a meno che tu non chieda di comparire.",
					],
				},
				{
					title: "Fatto per una serata, non per un laboratorio",
					body: [
						"Cinque giochi brevi, un telefono a testa, uno schermo grande se c'è. Per chi ha 20 anni e per chi ne ha 65, in francese, tedesco, italiano e inglese.",
					],
				},
			],
		},
		privacy: {
			title: "Privacy",
			lead: "Si gioca senza account. Teniamo il minimo per far funzionare il gioco, le tue parole sono pubbliche solo se lo vuoi, e puoi portarti via o cancellare tutto in ogni momento.",
			sections: [
				{
					title: "Cosa salviamo",
					body: [
						"Un identificativo casuale in un cookie, così il tuo telefono resta te da un round all'altro. Niente pubblicità, nessun tracciamento tra siti.",
						"Il nome, il cantone e la lingua che scegli. I tuoi voti e punti, per far funzionare il gioco e contare dove Apertus ha ragione.",
						"Quello che scrivi in un gioco, finché la condivisione è attiva. Lo è per impostazione predefinita, e puoi disattivarla in qualsiasi momento nel profilo o nelle impostazioni. Quando è disattivata, nulla di ciò che scrivi viene conservato.",
						"Se scegli un nome pubblico: il nome, la chiave pubblica della tua passkey (mai una password) e un'e-mail di recupero facoltativa, mai mostrata né pubblicata.",
					],
				},
				{
					title: "Cosa è pubblico",
					body: [
						"La pagina pubblica dei dati e il dataset aperto (CC BY-SA 4.0): la consegna di ogni round, la risposta di Apertus e com'è andata, più le risposte condivise, senza nomi.",
						"Il tuo nome compare solo se scegli di essere citato. Le classifiche mostrano solo i nomi citati.",
					],
				},
				{
					title: "Chi ci aiuta a gestirlo",
					body: [
						"Cloudflare ospita il sito e il database. Apertus gira sull'inferenza di Public AI. Ad Apertus mandiamo il testo del gioco, mai il tuo nome. Le e-mail di recupero passano da Infomaniak, in Svizzera.",
						"Misuriamo la velocità delle pagine con numeri anonimi, senza identificativo né indirizzo.",
					],
				},
				{
					title: "I tuoi diritti",
					body: [
						"Secondo la legge federale sulla protezione dei dati puoi consultare, correggere, esportare e cancellare i tuoi dati. Trovi tutto sulla tua pagina: scaricare tutto in un file, dimenticare le tue risposte o cancellare l'account con tutto ciò che vi è collegato.",
					],
				},
			],
		},
		terms: {
			title: "Condizioni",
			lead: "Un gioco gratuito, per divertirsi e per la ricerca aperta. Regole brevi, perché tutti passino una bella serata.",
			sections: [
				{
					title: "Sii gentile",
					body: [
						"Niente odio, niente molestie, niente di sessuale e nessun dato personale su nessuno, nemmeno su di te. Scegli un nome che diresti ad alta voce a una festa.",
						"Possiamo rimuovere risposte e nomi che non rispettano queste regole. Puoi segnalare un nome pubblico dalla sua pagina.",
					],
				},
				{
					title: "Cosa condividi",
					body: [
						"Finché la condivisione è attiva (impostazione predefinita), le tue risposte vengono pubblicate nel dataset aperto con licenza CC BY-SA 4.0, senza il tuo nome a meno che tu non chieda di essere citato. Puoi disattivare la condivisione e far dimenticare le tue risposte in ogni momento.",
					],
				},
				{
					title: "Apertus può sbagliare",
					body: ["È un'IA e fa errori. È proprio il senso del gioco. Niente di quello che dice qui è un consiglio."],
				},
				{
					title: "Nessuna garanzia",
					body: ["Il gioco è offerto così com'è, gratuitamente, e può cambiare o fermarsi. Si applica il diritto svizzero."],
				},
			],
		},
	},
};
