import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

const recipes = [...readFileSync("docs/SAFETY.md", "utf8").matchAll(/```sql\n([\s\S]*?)```/g)].map(([, sql]) => sql);
const forAnna = (sql, day = "2026-12-24") => sql.replaceAll("FRIEND", "anna@example.com").replaceAll("YYYY-MM-DD", day);

function database() {
  const db = new DatabaseSync(":memory:");
  for (const file of ["state", "share"]) {
    const code = readFileSync(`app/api/${file}/route.ts`, "utf8");
    for (const [, sql] of code.matchAll(/`(\s*CREATE TABLE[\s\S]*?)`/g)) db.exec(sql);
  }
  for (const who of ["anna", "ben"]) {
    db.exec(`INSERT INTO app_state VALUES ('${who}@example.com', '["now"]', '{}', '[]', '[]', 5, 9, 1)`);
    db.exec(`INSERT INTO app_state_backup VALUES ('${who}@example.com', '2026-12-24', '["${who} before"]', '{"x":1}', '["salt"]', '[]', 3, 4)`);
    db.exec(`INSERT INTO share_tries VALUES ('${who}@example.com', 1, 1), ('making codes: ${who}@example.com', 1, 1)`);
  }
  return db;
}
const count = (db, table, who) => db.prepare(`SELECT count(*) AS n FROM ${table} WHERE owner LIKE ?`).get(`%${who}@%`).n;

test("bringing back a day changes one kitchen and makes it the newest", () => {
  const db = database();
  db.exec(forAnna(recipes[1]));
  const [anna, ben] = db.prepare("SELECT * FROM app_state ORDER BY owner").all();
  assert.deepEqual([anna.dishes_json, anna.pantry_items_json, anna.seed, anna.revision], ['["anna before"]', '["salt"]', 3, 10]);
  assert.deepEqual([ben.dishes_json, ben.revision], ['["now"]', 9]);
});

test("bringing back a day that was never kept changes nothing", () => {
  const db = database();
  db.exec(forAnna(recipes[1], "2020-01-01"));
  assert.equal(db.prepare("SELECT dishes_json AS d FROM app_state WHERE owner LIKE 'anna%'").get().d, '["now"]');
});

test("deleting a friend leaves nothing of theirs and everything of the others", () => {
  const db = database();
  db.exec(forAnna(recipes[2]));
  for (const [table, rows] of [["app_state", 1], ["app_state_backup", 1], ["share_tries", 2]]) {
    assert.equal(count(db, table, "anna"), 0, table);
    assert.equal(count(db, table, "ben"), rows, table);
  }
});
