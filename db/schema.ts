import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Only deliberately broadcast tunes enter this rolling playlist. The payload
// contains the station, notes and stamps without the final check symbols.
export const broadcasts = sqliteTable(
  "broadcasts",
  {
    id: integer("id").primaryKey(),
    payload: text("payload").notNull().unique(),
    depth: integer("depth").notNull(),
    received: integer("received").notNull(),
  },
  (table) => [
    index("broadcasts_open").on(table.id).where(sql`${table.depth} < 8`),
    index("broadcasts_received").on(table.received),
  ],
);

// A live room holds two anonymous search IDs and six packed choices per
// side. The credentials themselves and the players' personal data stay out.
export const liveRooms = sqliteTable(
  "live_rooms",
  {
    room: text("room").primaryKey(),
    mode: text("mode", { enum: ["random", "invite"] }).notNull(),
    host: text("host").notNull().unique(),
    guest: text("guest").unique(),
    created: integer("created").notNull(),
    expires: integer("expires").notNull(),
    start: integer("start").notNull().default(0),
    seed: integer("seed").notNull(),
    hostPicks: integer("host_picks").notNull().default(0),
    guestPicks: integer("guest_picks").notNull().default(0),
    hostAgain: integer("host_again").notNull().default(0),
    guestAgain: integer("guest_again").notNull().default(0),
    hostLeft: integer("host_left").notNull().default(0),
    guestLeft: integer("guest_left").notNull().default(0),
  },
  (table) => [
    index("live_rooms_waiting").on(table.mode, table.created).where(sql`${table.guest} IS NULL`),
    index("live_rooms_expires").on(table.expires),
    index("live_rooms_created").on(table.created),
  ],
);
