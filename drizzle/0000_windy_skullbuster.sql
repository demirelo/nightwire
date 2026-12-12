CREATE TABLE `broadcasts` (
	`id` integer PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`depth` integer NOT NULL,
	`received` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `broadcasts_payload_unique` ON `broadcasts` (`payload`);--> statement-breakpoint
CREATE INDEX `broadcasts_open` ON `broadcasts` (`id`) WHERE "broadcasts"."depth" < 8;--> statement-breakpoint
CREATE INDEX `broadcasts_received` ON `broadcasts` (`received`);