import assert from "node:assert/strict";
import test from "node:test";
import { KeysUnavailable, readLogin } from "../worker/login.ts";

const now = Date.UTC(2026, 11, 26, 12);
const seconds = now / 1000;
const rsa = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const makeKeys = () => crypto.subtle.generateKey(rsa, true, ["sign", "verify"]);
const cloudflare = await makeKeys();
const stranger = await makeKeys();
const publicKey = { ...await crypto.subtle.exportKey("jwk", cloudflare.publicKey), kid: "key-1" };

const pack = (value) => Buffer.from(typeof value === "string" ? value : JSON.stringify(value)).toString("base64url");
async function makeNote(changes = {}, { head = {}, keys = cloudflare } = {}) {
  const claims = { aud: ["our-app"], email: "Me@Example.com", exp: seconds + 600, nbf: seconds - 10, iss: "https://team.example", type: "app", ...changes };
  const signed = `${pack({ alg: "RS256", kid: "key-1", ...head })}.${pack(claims)}`;
  const signature = await crypto.subtle.sign(rsa, keys.privateKey, new TextEncoder().encode(signed));
  return `${signed}.${Buffer.from(signature).toString("base64url")}`;
}

let asked = 0;
const fetchKeys = async () => { asked += 1; return Response.json({ keys: [publicKey] }); };
const door = { teamDomain: "https://team.example", appTag: "our-app" };
const read = (note, at = now, options = door) => readLogin(note, options, at, fetchKeys);

test("a real login note gives the address inside it", async () => {
  assert.equal(await read(await makeNote()), "me@example.com");
  assert.equal(await read(await makeNote({ aud: "our-app" })), "me@example.com");
});

test("a note signed by someone else is refused", async () => {
  assert.equal(await read(await makeNote({}, { keys: stranger })), null);
});

test("changing the address breaks the note", async () => {
  const [head, , signature] = (await makeNote()).split(".");
  const other = pack({ aud: ["our-app"], email: "friend@example.com", exp: seconds + 600, iss: "https://team.example" });
  assert.equal(await read(`${head}.${other}.${signature}`), null);
});

test("notes for another app, another team, too old or too early are refused", async () => {
  for (const change of [
    { aud: ["other-app"] }, { aud: [] }, { aud: undefined }, { iss: "https://other.example" }, { iss: undefined },
    { exp: seconds - 1 }, { exp: undefined }, { exp: "9999999999" }, { nbf: seconds + 300 }, { nbf: "soon" },
    { email: undefined }, { email: "" }, { email: ["me@example.com"] },
  ]) assert.equal(await read(await makeNote(change)), null, JSON.stringify(change));
});

test("tricks with the note's first part are refused", async () => {
  assert.equal(await read(await makeNote({}, { head: { alg: "none" } })), null);
  assert.equal(await read(await makeNote({}, { head: { alg: "HS256" } })), null);
  assert.equal(await read(await makeNote({}, { head: { kid: undefined } })), null);
  const [, body] = (await makeNote()).split(".");
  assert.equal(await read(`${pack({ alg: "none", kid: "key-1" })}.${body}.`), null);
});

test("missing or broken notes, and an app without its own details, let nobody in", async () => {
  for (const note of [null, "", "x", "local-test", "a.b.c", "..", `${pack("null")}.${pack("null")}.`]) assert.equal(await read(note), null, String(note));
  assert.equal(await read(await makeNote(), now, { teamDomain: "", appTag: "our-app" }), null);
  assert.equal(await read(await makeNote({ aud: [undefined] }), now, { teamDomain: "https://team.example", appTag: undefined }), null);
});

test("made-up key names do not make the app ask Cloudflare again and again", async () => {
  await read(await makeNote());
  const before = asked;
  for (let i = 0; i < 20; i += 1) assert.equal(await read(await makeNote({}, { head: { kid: `fake-${i}` } })), null);
  assert.equal(asked, before);
  assert.equal(await read(await makeNote({}, { head: { kid: "new-key" } }), now + 60_000), null);
  assert.equal(asked, before + 1);
});

test("when Cloudflare's keys cannot be read, nobody is let in and the app can say so", async () => {
  const other = { teamDomain: "https://down.example", appTag: "our-app" };
  const note = await makeNote({ iss: "https://down.example" });
  await assert.rejects(readLogin(note, other, now, async () => new Response("", { status: 500 })), KeysUnavailable);
  await assert.rejects(readLogin(note, other, now, async () => { throw new Error("offline"); }), KeysUnavailable);
});

test("a key read today still works while Cloudflare's key page is down, but not after a day", async () => {
  const down = async () => { throw new Error("offline"); };
  const late = { teamDomain: "https://late.example", appTag: "our-app" };
  const at = (hours) => now + hours * 3_600_000;
  const note = await makeNote({ iss: "https://late.example", exp: seconds + 90 * 3600 });
  assert.equal(await readLogin(note, late, now, fetchKeys), "me@example.com");
  assert.equal(await readLogin(note, late, at(5), down), "me@example.com");
  await assert.rejects(readLogin(note, late, at(25), down), KeysUnavailable);
});
