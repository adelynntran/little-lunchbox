import { makeCode, readCode, SHARE_HOURS, toSharedDish, CODE_LENGTH } from "../../share";
import { fromAnotherSite, getOwner, otherSiteRefused, unauthorized } from "../owner";

type D1 = Awaited<ReturnType<typeof ensureSchema>>;

const HOUR = 3_600_000;
const TIMES_PER_HOUR = 20;
// Kept a little longer than it works, so a late friend hears "run out" instead of "wrong code".
const KEEP_FOR = 7 * 24 * HOUR;

const createSharedDishTableSql = `
  CREATE TABLE IF NOT EXISTS shared_dish (
    code TEXT PRIMARY KEY NOT NULL,
    dish_json TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  )
`;
const createTriesTableSql = `
  CREATE TABLE IF NOT EXISTS share_tries (
    owner TEXT PRIMARY KEY NOT NULL,
    hour INTEGER NOT NULL,
    tries INTEGER NOT NULL
  )
`;

async function ensureSchema() {
  const { getD1 } = await import("../../../db");
  const d1 = getD1();
  await d1.batch([d1.prepare(createSharedDishTableSql), d1.prepare(createTriesTableSql)]);
  return d1;
}

/**
 * True once someone has done this 20 times within the hour. Making codes and looking them up are counted apart.
 * Counted before the work is done, so many requests sent at once cannot slip past.
 */
async function tooOften(d1: D1, who: string, now: number) {
  const counted = await d1
    .prepare(`
      INSERT INTO share_tries (owner, hour, tries) VALUES (?1, ?2, 1)
      ON CONFLICT(owner) DO UPDATE SET tries = CASE WHEN hour = ?2 THEN tries + 1 ELSE 1 END, hour = ?2
      RETURNING tries
    `)
    .bind(who, Math.floor(now / HOUR))
    .first<{ tries: number }>();
  return !counted || counted.tries > TIMES_PER_HOUR;
}

const clearOldCodes = (d1: D1, now: number) => d1.prepare("DELETE FROM shared_dish WHERE expires_at < ?1").bind(now - KEEP_FOR).run();

const refuse = (reason: string, status: number) => Response.json({ reason }, { status });

/** Puts a copy of a dish on the shelf for a day and returns its code. */
export async function POST(request: Request) {
  const owner = getOwner(request);
  if (!owner) return unauthorized();
  if (fromAnotherSite(request)) return otherSiteRefused();
  const body = await request.text();
  if (body.length > 60_000) return refuse("too-large", 413);

  let dish;
  try {
    dish = toSharedDish(JSON.parse(body));
  } catch {
    dish = null;
  }
  if (!dish) return refuse("not-a-dish", 400);

  try {
    const d1 = await ensureSchema();
    const now = Date.now();
    const expiresAt = now + SHARE_HOURS * HOUR;
    if (await tooOften(d1, `making codes: ${owner}`, now)) return refuse("too-many", 429);
    await clearOldCodes(d1, now);
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeCode();
      const saved = await d1
        .prepare("INSERT INTO shared_dish (code, dish_json, expires_at) VALUES (?1, ?2, ?3) ON CONFLICT(code) DO NOTHING")
        .bind(code, JSON.stringify(dish), expiresAt)
        .run();
      if (saved.meta.changes) return Response.json({ code, expiresAt });
    }
    return refuse("failed", 500);
  } catch {
    return refuse("failed", 500);
  }
}

/** Shows the dish behind a code. Several friends can use the same one. */
export async function GET(request: Request) {
  const owner = getOwner(request);
  if (!owner) return unauthorized();
  const code = readCode(new URL(request.url).searchParams.get("code") ?? "");
  if (code.length !== CODE_LENGTH) return refuse("unknown", 404);

  try {
    const d1 = await ensureSchema();
    const now = Date.now();
    if (await tooOften(d1, owner, now)) return refuse("too-many", 429);
    await clearOldCodes(d1, now);

    const row = await d1
      .prepare("SELECT dish_json, expires_at FROM shared_dish WHERE code = ?1")
      .bind(code)
      .first<{ dish_json: string; expires_at: number }>();
    if (!row) return refuse("unknown", 404);
    if (row.expires_at <= now) return refuse("expired", 410);
    return Response.json({ dish: JSON.parse(row.dish_json) }, { headers: { "cache-control": "no-store" } });
  } catch {
    return refuse("failed", 500);
  }
}
