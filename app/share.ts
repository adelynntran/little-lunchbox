import { TYPE_SYMBOLS, type Dish, type DishType, type Ingredient } from "./plan.ts";
import { oneLetterEach } from "./words.ts";

export const SHARE_HOURS = 24;
export const CODE_LENGTH = 6;
// Without letters that look like another one in the brush lettering: O and 0, I, L and 1, S (5), Z (2) and U (V).
export const CODE_LETTERS = "ABCDEFGHJKMNPQRTVWXY23456789";

export function makeCode() {
  let code = "";
  while (code.length < CODE_LENGTH) {
    const [byte] = crypto.getRandomValues(new Uint8Array(1));
    // Bytes past the last full round would make the first letters more likely.
    if (byte < 256 - (256 % CODE_LETTERS.length)) code += CODE_LETTERS[byte % CODE_LETTERS.length];
  }
  return code;
}

/** Capitals, spaces and dashes do not matter. */
export const readCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, "");

const text = (value: unknown, longest: number) => typeof value === "string" ? oneLetterEach(value).trim().slice(0, longest) : "";
const isWebLink = (link: string) => /^https?:\/\/[^\s]+$/i.test(link);

/**
 * The part of a dish that travels to a friend, or null when it is not a dish.
 * A recipe from a website goes as ingredients and a link: the note stays behind, because it may hold copied steps.
 */
export function toSharedDish(value: unknown): Dish | null {
  if (!value || typeof value !== "object") return null;
  const dish = value as Partial<Record<keyof Dish, unknown>>;
  const name = text(dish.name, 120);
  const type = dish.type as DishType;
  if (!name || !Object.hasOwn(TYPE_SYMBOLS, type) || !Array.isArray(dish.ingredients)) return null;

  const ingredients = dish.ingredients.slice(0, 60).flatMap((item: Partial<Ingredient> | null) => {
    const itemName = text(item?.name, 80);
    const amount = Number(item?.amount);
    return itemName ? [{
      name: itemName,
      amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
      unit: text(item?.unit, 20),
      aisle: text(item?.aisle, 30) || "Other",
    }] : [];
  });
  if (!ingredients.length) return null;

  const link = text(dish.link, 500);
  const note = text(dish.recipe, 4000);
  const fromMealDb = dish.source === "TheMealDB";
  const image = text(dish.image, 300);
  return {
    // TheMealDB's own number is kept, so the recipe ideas know this dish is already in the kitchen.
    id: fromMealDb && /^mealdb-\d+$/.test(text(dish.id, 40)) ? text(dish.id, 40) : "",
    name,
    type,
    families: (Array.isArray(dish.families) ? dish.families : []).map((family) => text(family, 40)).filter(Boolean).slice(0, 10),
    servings: Math.min(8, Math.max(1, Math.round(Number(dish.servings)) || 1)),
    ingredients,
    symbol: TYPE_SYMBOLS[type],
    ...(isWebLink(link) ? { link } : note && { recipe: note }),
    ...(fromMealDb && { source: "TheMealDB" }),
    ...(fromMealDb && image.startsWith("https://www.themealdb.com/images/") && { image }),
  };
}
