import assert from "node:assert/strict";
import test from "node:test";
import { chooseKitchen, keepBothKitchens } from "../app/kitchen-sync.ts";

const kitchen = (...ids) => ({ dishes: ids.map((id) => ({ id })), plan: {}, pantryItems: [], checkedItems: [], seed: 0 });
const saved = (state, revision = 5, account = "me") => ({ account, revision, state });
const note = (dirty, revision = 5, account = "me") => ({ account, revision, dirty });

test("an empty browser never replaces a saved kitchen", () => {
  assert.equal(chooseKitchen(null, null, saved(kitchen("pork"))), "saved");
  assert.equal(chooseKitchen(kitchen(), null, saved(kitchen("pork"))), "saved");
});

test("offline changes are sent when nothing newer was saved, and asked about when it was", () => {
  assert.equal(chooseKitchen(kitchen("pork", "egg"), note(true), saved(kitchen("pork"))), "device");
  assert.equal(chooseKitchen(kitchen("pork", "egg"), note(true, 4), saved(kitchen("pork", "rice"))), "ask");
  assert.equal(chooseKitchen(kitchen("pork"), note(false, 4), saved(kitchen("pork", "rice"))), "saved");
  assert.equal(chooseKitchen(kitchen("pork"), note(true, 4), saved(kitchen("pork"))), "saved");
});

test("a browser kitchen from before sign-in is asked about, or kept if nothing is saved", () => {
  assert.equal(chooseKitchen(kitchen("egg"), null, saved(kitchen("pork"))), "ask");
  assert.equal(chooseKitchen(kitchen("egg"), null, saved(null, 0)), "device");
});

test("one person's browser copy never enters another person's kitchen", () => {
  assert.equal(chooseKitchen(kitchen("pork"), note(true, 5, "friend"), saved(null, 0)), "saved");
});

test("keeping both joins the dishes without doubles", () => {
  assert.deepEqual(keepBothKitchens(kitchen("pork", "rice"), kitchen("rice", "egg")).dishes.map((dish) => dish.id), ["pork", "rice", "egg"]);
});
