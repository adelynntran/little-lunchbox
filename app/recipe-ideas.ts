import { TYPE_SYMBOLS, type Dish, type DishType, type Ingredient } from "./plan.ts";

// TheMealDB's free key, meant for personal projects: https://www.themealdb.com/documentation
const API = "https://www.themealdb.com/api/json/v1/1";
const BATCH_SIZE = 4;

/** To add a cuisine, add its name here and the word TheMealDB uses for it. */
export const CUISINES = {
  Vietnamese: "Vietnamese", Chinese: "Chinese", Thai: "Thai", Italian: "Italian",
  Indian: "India", Japanese: "Japanese", Mexican: "Mexican",
} as const;
export type Cuisine = keyof typeof CUISINES;

export type RecipeIdea = { id: string; name: string; image: string; cuisine: Cuisine };
export type MealRecord = Record<string, string | null>;

const FRACTIONS: Record<string, string> = { "¼": "1/4", "½": "1/2", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" };
const UNITS: [RegExp, string, number?][] = [
  [/^(tbsp?s?|tbls?p?s?|tablespoons?)$/, "tbsp"], [/^(tsps?|teaspoons?)$/, "tsp"], [/^cups?$/, "cup"],
  [/^(g|grams?)$/, "g"], [/^(kg|kilos?)$/, "g", 1000], [/^ml$/, "ml"], [/^(l|litres?|liters?)$/, "ml", 1000],
  [/^(lbs?|pounds?)$/, "lb"], [/^(oz|ounces?)$/, "oz"], [/^cloves?$/, "clove"], [/^(tins?|cans?)$/, "can"],
  [/^slices?$/, "slice"], [/^bunch(es)?$/, "bunch"], [/^(fillets?|sticks?|heads?|jars?|bottles?|packs?|pots?|stalks?)$/, ""],
];

/** Turns "1 ½ tbsp chopped" into an amount the grocery list can add up. */
export function parseMeasure(measure: string | null | undefined): { amount: number; unit: string } {
  const text = (measure ?? "").toLowerCase().replace(/[¼½¾⅓⅔⅛]/g, (sign) => ` ${FRACTIONS[sign]}`).trim();
  const times = text.match(/^(\d+)\s*x\s*(\d+)\s*(g|ml)\b/);
  if (times) return { amount: Number(times[1]) * Number(times[2]), unit: times[3] };

  const mixed = text.match(/^(\d+)[\s-]+(\d+)\/(\d+)/);
  const fraction = text.match(/^(\d+)\/(\d+)/);
  const range = text.match(/^(\d+)\s*-\s*(\d+)/);
  const plain = text.match(/^\d+(\.\d+)?/);
  const found = mixed ?? fraction ?? range ?? plain;
  if (!found) {
    const small = text.match(/^(pinch|dash|handful|knob|bunch)/);
    if (small) return { amount: 1, unit: small[1] };
    const squeezed = text.match(/(?:juice|zest) of (\d+)/);
    return squeezed ? { amount: Number(squeezed[1]), unit: "" } : { amount: 0, unit: "some" };
  }
  const amount = mixed ? Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
    : fraction ? Number(fraction[1]) / Number(fraction[2])
    : Number(range ? range[2] : found[0]);
  const word = text.slice(found[0].length).match(/^[\s-]*([a-z]+)/)?.[1] ?? "";
  const unit = UNITS.find(([pattern]) => pattern.test(word));
  return { amount: amount * (unit?.[2] ?? 1), unit: unit ? unit[1] || word.replace(/s$/, "") : "" };
}

const AISLES: [RegExp, string][] = [
  [/stock|sauce|paste|powder|vinegar|\boil\b|sugar|flour|starch|\brice\b|noodle|pasta|spaghetti|linguine|fettuccine|farfalle|penne|rigat|macaroni|lasagne|seasoning|bamboo|\bsalt\b|black pepper|cayenne|^pepper$|flakes|honey|coconut|peanut|canned|chopped tomatoes|puree|ketchup|mirin|sake|sherry|wine|cumin|turmeric|paprika|masala|cinnamon|cardamom|star anise|nutmeg|allspice|oregano|seeds?\b|dal\b|chickpeas|(black|refried|borlotti) beans|quinoa|mayonnaise|mustard|spice|curry|syrup|dried|breadcrumbs|olives|dressing|salsa/, "Pantry"],
  [/beef|pork|chicken|lamb|duck|bacon|ham\b|sausage|chorizo|steak|mince|turkey|salmon|tuna|cod\b|fish|prawn|shrimp|squid|crab|mussel|bass\b/, "Meat & seafood"],
  [/milk|cream|cheese|mozzarella|parmesan|parmigiano|butter|yogurt|yoghurt|ghee|\beggs?\b|fromage|ricotta/, "Dairy & eggs"],
  [/bread|tortilla|taco|\bbuns?\b|baguette|pitta|naan/, "Bakery"],
  [/onion|scallion|shallot|garlic|ginger|galangal|lemon|lime|orange|chill?i|pepper|carrot|cabbage|tomato|potato|cucumber|lettuce|avocado|basil|mint|coriander|cilantro|parsley|chives|broccoli|spinach|mushroom|celery|aubergine|squash|courgette|sprouts|beans|peas|sweetcorn|bay lea|pak choi|bok choy|leaves|jalapeno|mango|radish/, "Produce"],
];
export const guessAisle = (name: string) => AISLES.find(([words]) => words.test(name.toLowerCase()))?.[1] ?? "Other";

const WHOLE_MEAL = /noodle|\brice\b|pho\b|pad (thai|kee)|ramen|udon|soup|stew|pasta|spaghetti|lasagne|linguine|fettuccine|farfalle|risotto|biryani|taco|burrito|enchilada|tortilla|wraps?\b|\bbuns?\b|sandwich|banh mi|pizza/;

function guessType(category: string, name: string, ingredients: Ingredient[]): DishType {
  if (category === "Breakfast") return "breakfast";
  if (category === "Side" || category === "Starter") return "side";
  const hasBase = ingredients.some((item) => /noodles|\brice$|pasta|spaghetti|tortilla|lasagne/.test(item.name.toLowerCase()));
  return category === "Pasta" || hasBase || WHOLE_MEAL.test(name.toLowerCase()) ? "complete" : "main";
}

export function toDish(idea: RecipeIdea, meal: MealRecord): Dish {
  const ingredients = Array.from({ length: 20 }, (_, index) => index + 1).flatMap((slot) => {
    const name = meal[`strIngredient${slot}`]?.trim();
    if (!name || name.toLowerCase() === "water") return [];
    return [{ name: name[0].toUpperCase() + name.slice(1), aisle: guessAisle(name), ...parseMeasure(meal[`strMeasure${slot}`]) }];
  });
  const type = guessType(meal.strCategory ?? "", idea.name, ingredients);
  return {
    id: `mealdb-${idea.id}`,
    name: idea.name,
    type,
    families: [idea.cuisine],
    servings: BATCH_SIZE,
    ingredients,
    link: `https://www.themealdb.com/meal/${idea.id}`,
    image: idea.image,
    source: "TheMealDB",
    symbol: TYPE_SYMBOLS[type],
  };
}

async function getMeals(path: string): Promise<MealRecord[]> {
  const response = await fetch(`${API}/${path}`);
  if (!response.ok) throw new Error("TheMealDB did not answer");
  const { meals } = await response.json() as { meals: MealRecord[] | null | string };
  return Array.isArray(meals) ? meals : [];
}

let ideas: Promise<RecipeIdea[]> | null = null;
/** Every idea in a mixed order. The list is fetched once per visit. */
export function loadIdeas() {
  ideas ??= (async () => {
    const [desserts, ...lists] = await Promise.all([
      getMeals("filter.php?c=Dessert"),
      ...Object.values(CUISINES).map((area) => getMeals(`filter.php?a=${area}`)),
    ]);
    const skip = new Set(desserts.map((meal) => meal.idMeal));
    const all = (Object.keys(CUISINES) as Cuisine[]).flatMap((cuisine, index) =>
      lists[index].flatMap(({ idMeal: id, strMeal: name, strMealThumb: image }) =>
        id && name && image && !skip.has(id) ? [{ id, name, image, cuisine }] : []));
    return all.map((idea) => ({ idea, order: Math.random() })).sort((a, b) => a.order - b.order).map(({ idea }) => idea);
  })();
  ideas.catch(() => { ideas = null; });
  return ideas;
}

const dishes = new Map<string, Promise<Dish>>();
export function loadIdeaDish(idea: RecipeIdea) {
  const known = dishes.get(idea.id);
  if (known) return known;
  const loading = getMeals(`lookup.php?i=${idea.id}`).then(([meal]) => {
    if (!meal) throw new Error("Recipe not found");
    return toDish(idea, meal);
  });
  dishes.set(idea.id, loading);
  loading.catch(() => dishes.delete(idea.id));
  return loading;
}
