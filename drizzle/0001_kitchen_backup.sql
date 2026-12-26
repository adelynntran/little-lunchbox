CREATE TABLE `app_state_backup` (
	`owner` text NOT NULL,
	`day` text NOT NULL,
	`dishes_json` text NOT NULL,
	`plan_json` text NOT NULL,
	`pantry_items_json` text NOT NULL,
	`checked_items_json` text NOT NULL,
	`seed` integer NOT NULL,
	`revision` integer NOT NULL,
	PRIMARY KEY(`owner`, `day`)
);
