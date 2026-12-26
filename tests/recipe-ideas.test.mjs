import assert from "node:assert/strict";
import test from "node:test";
import { buildWeek, formatAmount, getWeekOf } from "../app/plan.ts";
import { guessAisle, parseMeasure, toDish } from "../app/recipe-ideas.ts";

test("recipe amounts become numbers the grocery list can add", () => {
  const cases = {
    "1 ½ tbsp": [1.5, "tbsp"], "2-1/2 cups": [2.5, "cup"], "½ tsp": [0.5, "tsp"], "3/4 cup": [0.75, "cup"], "200g": [200, "g"],
    "1.2 kg": [1200, "g"], "2 x 400g tins": [800, "g"], "2-3 tbsp": [3, "tbsp"], "4 - 6": [6, ""], "6oz/180g": [6, "oz"],
    "8-ounce sliced": [8, "oz"], "2 cloves minced": [2, "clove"], "4 fillets": [4, "fillet"], "3 chopped": [3, ""], "1 tblsp": [1, "tbsp"],
    "Juice of 3": [3, ""], pinch: [1, "pinch"], "To taste": [0, "some"], "": [0, "some"],
  };
  for (const [text, [amount, unit]] of Object.entries(cases)) assert.deepEqual(parseMeasure(text), { amount, unit }, text);
});

test("amounts read naturally", () => {
  const read = (amount, unit = "") => formatAmount({ amount, unit });
  assert.deepEqual([read(1.25, "cup"), read(1 / 3), read(2), read(0, "some"), read(1200, "g"), read(0.75)], ["1¼ cup", "⅓", "2", "some", "1200 g", "¾"]);
});

test("ingredients land in a sensible aisle", () => {
  const aisles = { "Red Pepper": "Produce", "Black Pepper": "Pantry", "Chicken Stock": "Pantry", "Chicken Thighs": "Meat & seafood", "Coconut Milk": "Pantry", Milk: "Dairy & eggs", Aubergine: "Produce", "Rice Noodles": "Pantry", Eggs: "Dairy & eggs" };
  for (const [name, aisle] of Object.entries(aisles)) assert.equal(guessAisle(name), aisle, name);
});

test("an idea becomes a dish with credit, without water", () => {
  const dish = toDish({ id: "1", name: "Beef pho", image: "x.jpg", cuisine: "Vietnamese" }, { strCategory: "Beef", strIngredient1: "rice noodles", strMeasure1: "200g", strIngredient2: "Water", strMeasure2: "1 L", strIngredient3: "" });
  assert.equal(dish.type, "complete");
  assert.equal(dish.source, "TheMealDB");
  assert.deepEqual(dish.ingredients, [{ name: "Rice noodles", aisle: "Pantry", amount: 200, unit: "g" }]);
});

test("complete meals are planned alone, and the week remembers its Monday", () => {
  const dish = (id, type) => ({ id, name: id, type, servings: 2, families: ["Neutral"], ingredients: [], symbol: "" });
  const plan = buildWeek([dish("pho", "complete"), dish("pork", "main"), dish("rice", "base")], 0, "2026-12-21");
  assert.deepEqual(plan.lunch[0].componentIds, ["pho"]);
  assert.deepEqual(plan.lunch[1].componentIds, ["pork", "rice"]);
  assert.equal(plan.weekOf, "2026-12-21");
  assert.equal(getWeekOf(new Date(2026, 11, 27)), "2026-12-21");
  assert.equal(getWeekOf(new Date(2026, 11, 28)), "2026-12-28");
});
