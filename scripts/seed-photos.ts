/**
 * npm run seed:photos — copies the demo photos of db/seed-photos/ to <UPLOADS_DIR or uploads>/seed/.
 * Used by the Render build (T-66): the disk is ephemeral, but what the build leaves is there
 * on every start. Does not touch the database.
 */
import { join, resolve } from "node:path";
import { copySeedPhotos } from "./db-reset.ts";

// Same folder as the server (config.ts): UPLOADS_DIR, or uploads/ in the project root.
const uploadsDir = resolve(process.env["UPLOADS_DIR"] ?? "uploads");
copySeedPhotos("db/seed-photos", uploadsDir);
console.log(`Demo photos copied to ${join(uploadsDir, "seed")}.`);
