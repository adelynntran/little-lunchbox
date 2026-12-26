import { buildWeek, getWeekOf, TYPE_SYMBOLS, type Dish, type DishType, type Ingredient } from "./plan";
import { loadIdeaDish, type RecipeIdea } from "./recipe-ideas";

// Made-up dishes for looking at the app on your own computer: npm run dev, then open /?sample
const item = (name: string, amount: number, unit: string, aisle: string): Ingredient => ({ name, amount, unit, aisle });
const dish = (name: string, type: DishType, servings: number, ingredients: Ingredient[]): Dish => ({
  id: `sample-${name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
  name, type, servings, ingredients, families: ["Neutral"], symbol: TYPE_SYMBOLS[type],
});

const dishes = [
  dish("Lemongrass pork", "main", 3, [item("Pork shoulder", 500, "g", "Meat & seafood"), item("Lemongrass", 2, "stalk", "Produce")]),
  dish("Salmon with ginger and spring onion", "main", 2, [item("Salmon", 2, "fillet", "Meat & seafood"), item("Ginger", 1, "piece", "Produce")]),
  dish("Tomato egg", "main", 2, [item("Eggs", 4, "", "Dairy & eggs"), item("Tomatoes", 3, "", "Produce")]),
  dish("Rice", "base", 3, [item("Rice", 1.5, "cup", "Pantry")]),
  dish("Udon", "base", 2, [item("Udon", 2, "pack", "Pantry")]),
  dish("Cucumber salad", "side", 2, [item("Cucumber", 2, "", "Produce")]),
  dish("Garlic greens", "side", 2, [item("Bok choy", 400, "g", "Produce"), item("Garlic", 3, "clove", "Produce")]),
  dish("Egg on toast", "breakfast", 1, [item("Eggs", 2, "", "Dairy & eggs"), item("Bread", 2, "slice", "Bakery")]),
  dish("Yogurt and banana", "breakfast", 1, [item("Yogurt", 0.5, "cup", "Dairy & eggs"), item("Banana", 1, "", "Produce")]),
];

const photo = (file: string) => `https://www.themealdb.com/images/media/meals/${file}.jpg`;
const picked: RecipeIdea[] = [
  { id: "53238", name: "Beef pho", cuisine: "Vietnamese", image: photo("pbzcrx1763765096") },
  { id: "53191", name: "Pad Thai", cuisine: "Thai", image: photo("rg9ze01763479093") },
  { id: "52831", name: "Chicken Karaage", cuisine: "Japanese", image: photo("tyywsw1505930373") },
];

/** Fills an empty browser kitchen only; a kitchen with dishes in it is left alone. */
export async function fillEmptyKitchen() {
  if (JSON.parse(localStorage.getItem("little-lunchbox-dishes") || "[]").length) return;
  // Without internet the made-up dishes are enough.
  const recipes = await Promise.all(picked.map(loadIdeaDish)).catch((): Dish[] => []);
  const kitchen = [...recipes, ...dishes];
  const save = (part: string, value: unknown) => localStorage.setItem(`little-lunchbox-${part}`, JSON.stringify(value));
  save("dishes", kitchen);
  save("plan", buildWeek(kitchen, 0, getWeekOf(new Date())));
  save("pantry", ["rice|cup", "garlic|clove"]);
  save("checked", ["ginger|piece", "cucumber|", "banana|"]);
}
