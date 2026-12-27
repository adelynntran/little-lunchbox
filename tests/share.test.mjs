import assert from "node:assert/strict";
import test from "node:test";
import { CODE_LETTERS, makeCode, readCode, toSharedDish } from "../app/share.ts";

const own = {
  id: "soup-1", name: " Fish soup ", type: "main", families: ["Vietnamese"], servings: 3, symbol: "x",
  ingredients: [{ name: "Fish", amount: 400, unit: "g", aisle: "Meat & seafood" }], recipe: "Simmer for 20 minutes.",
};

test("codes are 6 letters and numbers without lookalikes", () => {
  const codes = Array.from({ length: 500 }, makeCode);
  assert.ok(codes.every((code) => code.length === 6 && [...code].every((letter) => CODE_LETTERS.includes(letter))));
  assert.doesNotMatch(CODE_LETTERS, /[O0IL1SZU]/);
  assert.ok(new Set(codes).size > 495);
});

test("capitals, spaces and dashes in a typed code do not matter", () => {
  assert.equal(readCode(" k7m-4qp "), "K7M4QP");
});

test("a home dish travels with its note but without its id", () => {
  const dish = toSharedDish(own);
  assert.equal(dish.name, "Fish soup");
  assert.equal(dish.recipe, "Simmer for 20 minutes.");
  assert.equal(dish.id, "");
  assert.deepEqual(dish.ingredients, own.ingredients);
});

test("a website recipe travels as ingredients and link, without note or photo", () => {
  const dish = toSharedDish({ ...own, link: "https://example.com/soup", image: "https://example.com/soup.jpg", source: "Example" });
  assert.equal(dish.link, "https://example.com/soup");
  assert.ok(!("recipe" in dish) && !("image" in dish) && !("source" in dish));
});

test("a TheMealDB dish keeps its number, photo and credit", () => {
  const image = "https://www.themealdb.com/images/media/meals/a.jpg";
  const dish = toSharedDish({ ...own, id: "mealdb-53238", source: "TheMealDB", image, link: "https://www.themealdb.com/meal/53238" });
  assert.deepEqual([dish.id, dish.source, dish.image], ["mealdb-53238", "TheMealDB", image]);
});

test("unsafe links and broken dishes are refused", () => {
  assert.ok(!("link" in toSharedDish({ ...own, link: "javascript:alert(1)" })));
  for (const bad of [null, "soup", {}, { ...own, type: "toString" }, { ...own, ingredients: [] }, { ...own, name: " " }]) {
    assert.equal(toSharedDish(bad), null);
  }
});
