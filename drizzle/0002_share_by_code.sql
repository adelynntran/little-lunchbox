CREATE TABLE `share_tries` (
	`owner` text PRIMARY KEY NOT NULL,
	`hour` integer NOT NULL,
	`tries` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shared_dish` (
	`code` text PRIMARY KEY NOT NULL,
	`dish_json` text NOT NULL,
	`expires_at` integer NOT NULL
);
