import { fromAnotherSite, getOwner, otherSiteRefused, unauthorized } from "../owner";

type StoredState = {
  dishes: unknown[];
  plan: Record<string, unknown[]>;
  pantryItems: string[];
  checkedItems: string[];
  seed: number;
};

type StateRow = {
  dishes_json: string;
  plan_json: string;
  pantry_items_json: string;
  checked_items_json: string;
  seed: number;
  revision: number;
  updated_at: number;
};

const createStateTableSql = `
  CREATE TABLE IF NOT EXISTS app_state (
    owner TEXT PRIMARY KEY NOT NULL,
    dishes_json TEXT NOT NULL,
    plan_json TEXT NOT NULL,
    pantry_items_json TEXT NOT NULL DEFAULT '[]',
    checked_items_json TEXT NOT NULL DEFAULT '[]',
    seed INTEGER NOT NULL DEFAULT 0,
    revision INTEGER NOT NULL DEFAULT 1,
    updated_at INTEGER NOT NULL
  )
`;

// The first copy of each day is kept, so a bad save can be undone by hand.
const createBackupTableSql = `
  CREATE TABLE IF NOT EXISTS app_state_backup (
    owner TEXT NOT NULL,
    day TEXT NOT NULL,
    dishes_json TEXT NOT NULL,
    plan_json TEXT NOT NULL,
    pantry_items_json TEXT NOT NULL,
    checked_items_json TEXT NOT NULL,
    seed INTEGER NOT NULL,
    revision INTEGER NOT NULL,
    PRIMARY KEY (owner, day)
  )
`;
const BACKUP_DAYS = 30;
const LONGEST_KITCHEN = 1_000_000;
const PRIVATE = { "cache-control": "no-store" };

function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The details go to Cloudflare's log. The visitor only hears that it did not work. */
function failed(message: string, error: unknown) {
  console.error(message, error);
  return Response.json({ error: message }, { status: 500 });
}

/** Lets a browser notice that a different person signed in, without storing their address. */
async function accountId(owner: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(owner));
  return [...new Uint8Array(digest).slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function isStoredState(value: unknown): value is StoredState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<StoredState>;
  return Array.isArray(state.dishes)
    && !!state.plan
    && typeof state.plan === "object"
    && Array.isArray(state.pantryItems)
    && Array.isArray(state.checkedItems)
    && typeof state.seed === "number";
}

async function ensureSchema() {
  const { getD1 } = await import("../../../db");
  const d1 = getD1();
  await d1.batch([d1.prepare(createStateTableSql), d1.prepare(createBackupTableSql)]);
  return d1;
}

export async function GET(request: Request) {
  const owner = getOwner(request);
  if (!owner) return unauthorized();

  try {
    const d1 = await ensureSchema();
    const row = await d1
      .prepare(`
        SELECT dishes_json, plan_json, pantry_items_json, checked_items_json,
               seed, revision, updated_at
        FROM app_state
        WHERE owner = ?1
      `)
      .bind(owner)
      .first<StateRow>();

    const account = await accountId(owner);
    if (!row) return Response.json({ account, email: owner, revision: 0, state: null }, { headers: PRIVATE });

    return Response.json({
      account,
      email: owner,
      state: {
        dishes: JSON.parse(row.dishes_json),
        plan: JSON.parse(row.plan_json),
        pantryItems: JSON.parse(row.pantry_items_json),
        checkedItems: JSON.parse(row.checked_items_json),
        seed: row.seed,
      },
      revision: row.revision,
      updatedAt: row.updated_at,
    }, { headers: PRIVATE });
  } catch (error) {
    return failed("Unable to load your kitchen.", error);
  }
}

export async function PUT(request: Request) {
  const owner = getOwner(request);
  if (!owner) return unauthorized();

  if (fromAnotherSite(request)) return otherSiteRefused();

  const body = await request.text();
  if (body.length > LONGEST_KITCHEN) {
    return Response.json({ error: "Kitchen data is too large." }, { status: 413 });
  }

  try {
    const payload = readJson(body);
    if (!isStoredState(payload)) {
      return Response.json({ error: "Invalid Little Lunchbox state." }, { status: 400 });
    }

    const { baseRevision } = payload as { baseRevision?: unknown };
    if (typeof baseRevision !== "number" || !Number.isInteger(baseRevision) || baseRevision < 0) {
      return Response.json({ error: "Reload Little Lunchbox before saving." }, { status: 400 });
    }

    const now = Date.now();
    const day = (time: number) => new Date(time).toISOString().slice(0, 10);
    const values = [
      owner,
      JSON.stringify(payload.dishes),
      JSON.stringify(payload.plan),
      JSON.stringify(payload.pantryItems),
      JSON.stringify(payload.checkedItems),
      payload.seed,
      now,
    ];
    const d1 = await ensureSchema();
    const save = baseRevision === 0
      ? d1.prepare(`
          INSERT INTO app_state (
            owner, dishes_json, plan_json, pantry_items_json,
            checked_items_json, seed, revision, updated_at
          ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7)
          ON CONFLICT(owner) DO NOTHING
        `).bind(...values)
      : d1.prepare(`
          UPDATE app_state SET
            dishes_json = ?2, plan_json = ?3, pantry_items_json = ?4,
            checked_items_json = ?5, seed = ?6, revision = revision + 1, updated_at = ?7
          WHERE owner = ?1 AND revision = ?8
        `).bind(...values, baseRevision);

    const [, saved] = await d1.batch([
      d1.prepare(`
        INSERT OR IGNORE INTO app_state_backup
        SELECT owner, ?2, dishes_json, plan_json, pantry_items_json, checked_items_json, seed, revision
        FROM app_state WHERE owner = ?1 AND revision = ?3
      `).bind(owner, day(now), baseRevision),
      save,
      d1.prepare("DELETE FROM app_state_backup WHERE owner = ?1 AND day < ?2")
        .bind(owner, day(now - BACKUP_DAYS * 86_400_000)),
    ]);
    if (!saved.meta.changes) {
      return Response.json({ error: "A newer copy of this kitchen is already saved." }, { status: 409 });
    }

    return Response.json({ saved: true, revision: baseRevision + 1, updatedAt: now });
  } catch (error) {
    return failed("Unable to save your kitchen.", error);
  }
}
