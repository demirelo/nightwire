CREATE TABLE `live_rooms` (
	`room` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`host` text NOT NULL,
	`guest` text,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`start` integer DEFAULT 0 NOT NULL,
	`seed` integer NOT NULL,
	`host_picks` integer DEFAULT 0 NOT NULL,
	`guest_picks` integer DEFAULT 0 NOT NULL,
	`host_again` integer DEFAULT 0 NOT NULL,
	`guest_again` integer DEFAULT 0 NOT NULL,
	`host_left` integer DEFAULT 0 NOT NULL,
	`guest_left` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `live_rooms_host_unique` ON `live_rooms` (`host`);--> statement-breakpoint
CREATE UNIQUE INDEX `live_rooms_guest_unique` ON `live_rooms` (`guest`);--> statement-breakpoint
CREATE INDEX `live_rooms_waiting` ON `live_rooms` (`mode`,`created`) WHERE "live_rooms"."guest" IS NULL;--> statement-breakpoint
CREATE INDEX `live_rooms_expires` ON `live_rooms` (`expires`);--> statement-breakpoint
CREATE INDEX `live_rooms_created` ON `live_rooms` (`created`);