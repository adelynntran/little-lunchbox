import assert from "node:assert/strict";
import test from "node:test";
import { carryFridge, countMealsOver, getFridge, keepFoodOf, sayNotCooked, sayNotEaten, takeFromFreezer, takePortion } from "../app/fridge.ts";
import { buildWeek, isCookedFresh } from "../app/plan.ts";

const dish = (id, servings, type = "complete") => ({ id, name: id, type, servings, families: ["Neutral"], ingredients: [], symbol: "" });
const dishes = new Map([dish("pho", 4), dish("egg", 2), dish("oats", 4, "breakfast")].map((item) => [item.id, item]));
// Pho: Mon lunch, Mon dinner, Tue lunch and one extra. Egg: Tue dinner, Wed lunch. Pho again from Wed dinner.
const week = () => buildWeek([...dishes.values()], 0, "2026-12-21");
const at = (day, hour) => new Date(2026, 11, day, hour);
const list = (plan, now) => getFridge(plan, dishes, now).food.map(({ name, left, eatBy }) => `${name} ${left} ${eatBy}`);

test("only cooked food that is not eaten yet is listed, oldest first, with the extra portion", () => {
  assert.deepEqual(list(week(), at(21, 9)), []);
  assert.deepEqual(list(week(), at(21, 15)), ["pho 3 2026-12-24"]);
  assert.deepEqual(list(week(), at(22, 15)), ["pho 1 2026-12-24"]);
  assert.deepEqual(list(week(), at(22, 21)), ["pho 1 2026-12-24", "egg 1 2026-12-25"]);
});

test("the three buttons take one portion, and freezing puts it in the freezer", () => {
  const now = at(22, 15);
  const [pho] = getFridge(week(), dishes, now).food;
  assert.deepEqual(list(takePortion(week(), dishes, now, pho, "ate"), now), []);
  assert.deepEqual(list(takePortion(week(), dishes, now, pho, "threw"), now), []);
  const frozen = takePortion(week(), dishes, now, pho, "froze");
  assert.deepEqual(list(frozen, now), []);
  assert.equal(getFridge(frozen, dishes, now).frozen[0].left, 1);
  assert.equal(getFridge(takeFromFreezer(frozen, pho.id), dishes, now).frozen.length, 0);
});

test("eating tonight's planned meal early is not counted twice", () => {
  const now = at(21, 18);
  const [pho] = getFridge(week(), dishes, now).food;
  const plan = takePortion(week(), dishes, now, pho, "ate");
  assert.deepEqual(list(plan, now), ["pho 2 2026-12-24"]);
  assert.deepEqual(list(plan, at(21, 21)), ["pho 2 2026-12-24"]);
});

test("a planned meal without food left is pointed out", () => {
  const now = at(21, 15);
  let plan = week();
  for (let portion = 0; portion < 2; portion += 1) plan = takePortion(plan, dishes, now, getFridge(plan, dishes, now).food[0], "threw");
  assert.deepEqual([...getFridge(plan, dishes, now).short], ["lunch-1"]);
});

test("saying a meal was not eaten or not cooked corrects the fridge", () => {
  const now = at(22, 21);
  assert.deepEqual(getFridge(week(), dishes, now).counted.map(({ dayIndex, time, cooked }) => [dayIndex, time, cooked]), [
    [1, "dinner", true], [1, "lunch", false], [0, "dinner", false], [0, "lunch", true],
  ]);
  assert.deepEqual(list(sayNotEaten(week(), { dayIndex: 1, time: "lunch" }), now), ["pho 2 2026-12-24", "egg 1 2026-12-25"]);
  const notCooked = sayNotCooked(week(), { dayIndex: 1, time: "dinner" });
  assert.deepEqual(list(notCooked, now), ["pho 1 2026-12-24"]);
  assert.equal(isCookedFresh(notCooked, { dayIndex: 2, time: "lunch" }), true);
});

test("cooked food survives a new menu, a new week and a removed dish", () => {
  const now = at(22, 15);
  const mix = (plan, when, weekOf) => ({
    ...buildWeek([...dishes.values()], 1, weekOf, countMealsOver(weekOf, when)), mixedAt: when.getTime(), fridge: carryFridge(plan, dishes, when),
  });
  const mixed = mix(week(), now, "2026-12-21");
  assert.deepEqual(list(mixed, now), ["pho 1 2026-12-24"]);
  assert.equal(isCookedFresh(mixed, { dayIndex: 1, time: "dinner" }), true);

  const sunday = getFridge(week(), dishes, at(27, 21)).food.map(({ id }) => id);
  assert.ok(sunday.length);
  assert.deepEqual(getFridge(mix(week(), at(28, 9), "2026-12-28"), dishes, at(28, 9)).food.map(({ id }) => id), sunday);

  const monday = at(21, 15);
  const eaten = takePortion(week(), dishes, monday, getFridge(week(), dishes, monday).food[0], "threw");
  const kept = keepFoodOf(eaten, dishes, monday, "pho");
  const without = new Map([...dishes].filter(([id]) => id !== "pho"));
  assert.deepEqual(getFridge(kept, without, monday).food.map(({ name, left }) => [name, left]), [["pho", 2]]);
  assert.deepEqual(getFridge(kept, dishes, monday).food.map(({ name, left }) => [name, left]), [["pho", 2]]);
});

test("meals from before the first mix were never cooked, and forgotten food leaves after a week", () => {
  const plan = { ...buildWeek([...dishes.values()], 0, "2026-12-21", 3), mixedAt: at(22, 16).getTime() };
  assert.deepEqual(list(plan, at(22, 17)), []);
  assert.deepEqual(list(week(), at(29, 9)).filter((food) => food.startsWith("pho 1 2026-12-24")), []);
});
