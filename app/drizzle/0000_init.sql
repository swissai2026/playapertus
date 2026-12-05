CREATE TABLE `answers` (
	`id` text PRIMARY KEY NOT NULL,
	`evidence_id` text NOT NULL,
	`player_id` text NOT NULL,
	`text` text NOT NULL,
	`language` text NOT NULL,
	`canton` text,
	`votes` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`evidence_id`) REFERENCES `evidence`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `answers_player` ON `answers` (`player_id`);--> statement-breakpoint
CREATE TABLE `calls` (
	`id` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL,
	`party` text,
	`game` text,
	`purpose` text NOT NULL,
	`model` text NOT NULL,
	`prompt_tokens` integer NOT NULL,
	`completion_tokens` integer NOT NULL,
	`reasoning_tokens` integer NOT NULL,
	`cached_tokens` integer NOT NULL,
	`latency_ms` integer NOT NULL,
	`attempts` integer NOT NULL,
	`ok` integer NOT NULL,
	`status` integer,
	`error` text,
	`source` text DEFAULT 'play' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `calls_at` ON `calls` (`at`);--> statement-breakpoint
CREATE TABLE `challenges` (
	`id` text PRIMARY KEY NOT NULL,
	`challenge` text NOT NULL,
	`player_id` text,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `contributions` (
	`evidence_id` text NOT NULL,
	`player_id` text NOT NULL,
	`role` text NOT NULL,
	`points` integer NOT NULL,
	`correct` integer,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`evidence_id`, `player_id`, `role`),
	FOREIGN KEY (`evidence_id`) REFERENCES `evidence`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `contributions_player` ON `contributions` (`player_id`);--> statement-breakpoint
CREATE TABLE `daily_answers` (
	`day` text NOT NULL,
	`player_id` text NOT NULL,
	`choice` text NOT NULL,
	`correct` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`day`, `player_id`)
);
--> statement-breakpoint
CREATE INDEX `daily_answers_player` ON `daily_answers` (`player_id`);--> statement-breakpoint
CREATE TABLE `daily_puzzles` (
	`day` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`evidence_id` text NOT NULL,
	`options` text NOT NULL,
	`answer` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`evidence_id`) REFERENCES `evidence`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `email_tokens` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`player_id` text NOT NULL,
	`email` text NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `email_tokens_player` ON `email_tokens` (`player_id`);--> statement-breakpoint
CREATE TABLE `evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`game` text NOT NULL,
	`party` text NOT NULL,
	`round` integer NOT NULL,
	`created_at` integer NOT NULL,
	`model` text NOT NULL,
	`language` text NOT NULL,
	`canton` text,
	`item` text,
	`level` text DEFAULT 'medium' NOT NULL,
	`topic` text NOT NULL,
	`prompt` text NOT NULL,
	`model_output` text NOT NULL,
	`score` real NOT NULL,
	`outcome` text NOT NULL,
	`reason` text,
	`detail` text NOT NULL,
	`reactions` integer DEFAULT 0 NOT NULL,
	`source` text DEFAULT 'play' NOT NULL
);
--> statement-breakpoint
CREATE INDEX `evidence_created` ON `evidence` (`created_at`);--> statement-breakpoint
CREATE INDEX `evidence_canton` ON `evidence` (`canton`);--> statement-breakpoint
CREATE INDEX `evidence_item` ON `evidence` (`game`,`item`);--> statement-breakpoint
CREATE TABLE `flags` (
	`evidence_id` text NOT NULL,
	`player_id` text NOT NULL,
	`verdict` text DEFAULT 'wrong' NOT NULL,
	`reason` text,
	`note` text,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`evidence_id`, `player_id`),
	FOREIGN KEY (`evidence_id`) REFERENCES `evidence`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `flags_player` ON `flags` (`player_id`);--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`party` text NOT NULL,
	`game` text NOT NULL,
	`model` text NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer NOT NULL,
	`log` text NOT NULL,
	`source` text DEFAULT 'play' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `mail_attempts` (
	`key` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mail_attempts_key` ON `mail_attempts` (`key`,`at`);--> statement-breakpoint
CREATE TABLE `passkeys` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`public_key` text NOT NULL,
	`counter` integer NOT NULL,
	`transports` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `passkeys_player` ON `passkeys` (`player_id`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`canton` text,
	`locale` text NOT NULL,
	`languages` text DEFAULT '[]' NOT NULL,
	`share` integer DEFAULT false NOT NULL,
	`handle` text,
	`credit` integer DEFAULT false NOT NULL,
	`recovery_email` text,
	`source` text DEFAULT 'play' NOT NULL,
	`created_at` integer NOT NULL,
	`last_seen` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_handle_unique` ON `players` (`handle`);--> statement-breakpoint
CREATE UNIQUE INDEX `players_recovery_email_unique` ON `players` (`recovery_email`);--> statement-breakpoint
CREATE TABLE `reports` (
	`handle` text NOT NULL,
	`reporter_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`handle`, `reporter_id`)
);
--> statement-breakpoint
CREATE TABLE `retired_handles` (
	`handle` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`retired_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_seen` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sessions_player` ON `sessions` (`player_id`);