/** What the app knows about its own front door. Neither value is a secret: the login page's address shows both. */
export type Door = { teamDomain: string; appTag: string };
type Key = JsonWebKey & { kid?: string };
type FetchKeys = (address: string) => Promise<Response>;

/** Cloudflare's public keys could not be read, so nobody can be checked right now. */
export class KeysUnavailable extends Error {}

const KEEP_KEYS_FOR = 3_600_000;
// If Cloudflare's key page is down, a key it gave less than a day ago is still good enough.
const USE_OLD_KEYS_FOR = 24 * KEEP_KEYS_FOR;
const ASK_AGAIN_AFTER = 30_000;
const CLOCK_SLACK = 30;
const store = new Map<string, { keys: Key[]; readAt: number }>();

async function findKey(teamDomain: string, kid: string, now: number, fetchKeys: FetchKeys) {
  const known = store.get(teamDomain);
  const age = known ? now - known.readAt : Infinity;
  const key = known?.keys.find((item) => item.kid === kid);
  if (key && age < KEEP_KEYS_FOR) return key;
  // Cloudflare changes its keys now and then. An unknown one is looked up, but made-up ones cannot cause a flood.
  if (!key && age < ASK_AGAIN_AFTER) return null;

  let keys: Key[];
  try {
    const response = await fetchKeys(`${teamDomain}/cdn-cgi/access/certs`);
    if (!response.ok) throw new Error(`status ${response.status}`);
    ({ keys } = await response.json() as { keys: Key[] });
    if (!Array.isArray(keys)) throw new Error("no keys");
  } catch (error) {
    if (key && age < USE_OLD_KEYS_FOR) return key;
    throw new KeysUnavailable("Could not read Cloudflare's keys", { cause: error });
  }
  store.set(teamDomain, { keys, readAt: now });
  return keys.find((item) => item.kid === kid) ?? null;
}

function bytes(part: string) {
  const text = atob(part.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}
const readPart = (part: string) => JSON.parse(new TextDecoder().decode(bytes(part))) as Record<string, unknown>;

/**
 * The email address in Cloudflare's login note, or null when the note is not real, not for this app or too old.
 * The address is only ever taken from inside the signed note.
 */
export async function readLogin(note: string | null, door: Door, now = Date.now(), fetchKeys: FetchKeys = (address) => fetch(address, { signal: AbortSignal.timeout(5000) })) {
  const parts = note?.split(".") ?? [];
  if (parts.length !== 3 || !door.teamDomain || !door.appTag) return null;

  let head, body, signature;
  try {
    [head, body, signature] = [readPart(parts[0]), readPart(parts[1]), bytes(parts[2])];
  } catch {
    return null;
  }
  if (head?.alg !== "RS256" || typeof head.kid !== "string") return null;

  const key = await findKey(door.teamDomain, head.kid, now, fetchKeys);
  if (!key) return null;
  try {
    const rsa = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const publicKey = await crypto.subtle.importKey("jwk", { kty: key.kty, n: key.n, e: key.e }, rsa, false, ["verify"]);
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    if (!await crypto.subtle.verify(rsa, publicKey, signature, signed)) return null;
  } catch {
    return null;
  }

  const seconds = now / 1000;
  const apps = Array.isArray(body?.aud) ? body.aud : [body?.aud];
  const real = body?.iss === door.teamDomain
    && apps.includes(door.appTag)
    && typeof body.exp === "number" && body.exp > seconds
    && (body.nbf === undefined || (typeof body.nbf === "number" && body.nbf <= seconds + CLOCK_SLACK));
  const email = real && typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  return email || null;
}
