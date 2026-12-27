import assert from "node:assert/strict";
import test from "node:test";
import { buildWeek, describeCooking, getBatchSlots, isCookedFresh, MEAL_TIMES } from "../app/plan.ts";
import { en, vi } from "../app/words.ts";

const dish = (id, type, servings = 2) => ({ id, name: id, type, servings, families: ["Neutral"], ingredients: [], symbol: "" });
const kitchen = [dish("pork", "main", 3), dish("egg", "main"), dish("rice", "base"), dish("greens", "side"), dish("toast", "breakfast", 1)];

test("a batch is cooked once, and its other meals are leftovers", () => {
  const plan = buildWeek(kitchen);
  const slots = getBatchSlots(plan, { dayIndex: 1, time: "lunch" });
  assert.deepEqual(slots, [
    { dayIndex: 0, time: "lunch" }, { dayIndex: 0, time: "dinner" }, { dayIndex: 1, time: "lunch" },
  ]);
  assert.equal(isCookedFresh(plan, slots[0]), true);
  assert.equal(isCookedFresh(plan, slots[2]), false);
  assert.equal(describeCooking(plan, 0), "Cook lunch. Dinner is leftovers.");
  assert.equal(describeCooking(plan, 1), "Lunch is leftovers. Cook dinner.");
});

test("swapping away the cooked meal makes the next one the cooking day", () => {
  const plan = buildWeek(kitchen);
  plan.lunch[0] = { id: "new", componentIds: ["egg"], batchIds: { egg: "new-egg" }, leftover: false };
  assert.equal(isCookedFresh(plan, { dayIndex: 0, time: "dinner" }), true);
  assert.equal(describeCooking(plan, 0), "Cook lunch and dinner.");
});

test("an empty kitchen gives an empty week without failing", () => {
  const plan = buildWeek([]);
  for (const time of MEAL_TIMES) assert.equal(plan[time].length, 7);
  assert.equal(describeCooking(plan, 3), "");
});

test("a day is named once when a batch covers two of its meals", () => {
  assert.equal(en.slots([{ dayIndex: 6, time: "lunch" }, { dayIndex: 6, time: "dinner" }]), "Sun lunch and dinner");
  assert.equal(en.slots([{ dayIndex: 5, time: "dinner" }, { dayIndex: 6, time: "lunch" }]), "Sat dinner and Sun lunch");
  assert.equal(vi.slots([{ dayIndex: 6, time: "lunch" }, { dayIndex: 6, time: "dinner" }]), "trưa và tối CN");
});
