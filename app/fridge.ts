import { getWeekOf, toDateKey, type Dish, type DishType, type MealSlot, type WeekPlan } from "./plan.ts";

/** Health Canada says 3 to 4 days in the fridge for most cooked dishes, and 2 to 3 for soup. Three fits both. */
const EAT_WITHIN_DAYS = 3;
/** Food nobody reported on leaves the list a week after cooking. */
const FORGET_AFTER_DAYS = 7;
/** A planned meal counts as cooked and eaten from this hour. Breakfasts are made fresh each day, so none is stored. */
export const MEAL_OVER_AT = { lunch: 14, dinner: 20 } as const;
const STORED_TIMES = ["lunch", "dinner"] as const;
type StoredTime = (typeof STORED_TIMES)[number];

type Portions = { id: string; dishId: string; name: string; type: DishType; image?: string; left: number };
type CookedFood = Portions & { cookedOn: string; time: StoredTime };
export type FridgeFood = CookedFood & { eatBy: string; planned: MealSlot[] };
export type FrozenFood = Portions & { frozenOn: string };

export type Fridge = {
  /** Cooked food whose menu has been replaced or whose dish has been removed. */
  kept: CookedFood[];
  /** Portions eaten, frozen or thrown out besides the planned meals, by batch. */
  out: Record<string, number>;
  /** Planned portions where the person said something else than the plan. */
  said: Record<string, "eaten" | "not eaten">;
  frozen: FrozenFood[];
};

const EMPTY: Fridge = { kept: [], out: {}, said: {}, frozen: [] };
const getStored = (plan: WeekPlan) => plan.fridge ?? EMPTY;
const change = (plan: WeekPlan, part: Partial<Fridge>): WeekPlan => ({ ...plan, fridge: { ...getStored(plan), ...part } });

export function addDays(dateKey: string, days: number, hour = 0) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day + days, hour);
}

type PlannedPortion = MealSlot & { time: StoredTime; date: string; key: string; over: boolean };
type Batch = { id: string; dish: Dish; portions: PlannedPortion[] };

const storedSlots = Array.from({ length: 7 }, (_, dayIndex) => STORED_TIMES.map((time) => ({ dayIndex, time }))).flat();

export const countMealsOver = (weekOf: string, now: Date) =>
  storedSlots.filter(({ dayIndex, time }) => addDays(weekOf, dayIndex, MEAL_OVER_AT[time]) <= now).length;

/** Everything the menu cooks, with the meals that eat it. */
function getBatches(plan: WeekPlan, dishes: Map<string, Dish>, now: Date) {
  const weekOf = plan.weekOf ?? getWeekOf(now);
  const batches = new Map<string, Batch>();
  for (const { dayIndex, time } of storedSlots) {
    const meal = plan[time][dayIndex];
    const overAt = addDays(weekOf, dayIndex, MEAL_OVER_AT[time]);
    if (!meal || (plan.mixedAt && overAt.getTime() <= plan.mixedAt)) continue;
    for (const dishId of meal.componentIds) {
      const dish = dishes.get(dishId);
      const id = meal.batchIds[dishId];
      if (!dish || !id) continue;
      const batch = batches.get(id) ?? { id, dish, portions: [] };
      batch.portions.push({ dayIndex, time, date: toDateKey(overAt), key: `${meal.id}|${id}`, over: overAt <= now });
      batches.set(id, batch);
    }
  }
  return [...batches.values()];
}

export type CountedMeal = MealSlot & { name: string; cooked: boolean };

export function getFridge(plan: WeekPlan, dishes: Map<string, Dish>, now: Date) {
  const { kept, out, said, frozen } = getStored(plan);
  const batches = getBatches(plan, dishes, now);
  const today = toDateKey(now);
  /** Planned meals whose food has already gone, as "dinner-5". */
  const short = new Set<string>();

  const cooked = batches.filter((batch) => batch.portions[0].over).map(({ id, dish, portions }) => {
    const eaten = portions.filter(({ key, over }) => said[key] ? said[key] === "eaten" : over).length;
    const left = Math.max(0, Math.max(dish.servings, portions.length) - eaten - (out[id] ?? 0));
    const coming = portions.filter(({ key, over }) => !over && said[key] !== "eaten");
    for (const { time, dayIndex } of coming.slice(left)) {
      if (plan[time][dayIndex].componentIds[0] === dish.id) short.add(`${time}-${dayIndex}`);
    }
    return {
      id, dishId: dish.id, name: dish.name, type: dish.type, image: dish.image, left,
      cookedOn: portions[0].date, time: portions[0].time,
      planned: coming.slice(0, left).map(({ dayIndex, time }) => ({ dayIndex, time })),
    };
  });
  const older = kept
    .filter(({ id }) => !batches.some((batch) => batch.id === id))
    .map((food) => ({ ...food, left: food.left - (out[food.id] ?? 0), planned: [] }));

  const food: FridgeFood[] = [...older, ...cooked]
    .filter(({ left, cookedOn }) => left > 0 && toDateKey(addDays(cookedOn, FORGET_AFTER_DAYS)) >= today)
    .map((item) => ({ ...item, eatBy: toDateKey(addDays(item.cookedOn, EAT_WITHIN_DAYS)) }))
    .sort((a, b) => a.cookedOn.localeCompare(b.cookedOn) || STORED_TIMES.indexOf(a.time) - STORED_TIMES.indexOf(b.time));

  /** Meals of today and yesterday that were counted as eaten without anyone saying so, newest first. */
  const counted: CountedMeal[] = [];
  for (const { dish, portions } of batches) {
    portions.forEach(({ dayIndex, time, key, over, date }, index) => {
      if (!over || said[key] || date < toDateKey(addDays(today, -1)) || plan[time][dayIndex].componentIds[0] !== dish.id) return;
      counted.push({ dayIndex, time, name: dish.name, cooked: index === 0 });
    });
  }
  counted.sort((a, b) => b.dayIndex - a.dayIndex || STORED_TIMES.indexOf(b.time as StoredTime) - STORED_TIMES.indexOf(a.time as StoredTime));

  return { food, frozen, counted, short };
}

export type FoodAction = "ate" | "froze" | "threw";

/** Takes one portion out of the fridge. */
export function takePortion(plan: WeekPlan, dishes: Map<string, Dish>, now: Date, food: FridgeFood, action: FoodAction): WeekPlan {
  const { out, said, frozen } = getStored(plan);
  if (action === "ate") {
    // Eating today's planned meal must not be counted again when its hour comes.
    const planned = getBatches(plan, dishes, now).find(({ id }) => id === food.id)?.portions
      .find(({ key, over, date }) => !over && !said[key] && date === toDateKey(now));
    if (planned) return change(plan, { said: { ...said, [planned.key]: "eaten" } });
  }
  const taken = { out: { ...out, [food.id]: (out[food.id] ?? 0) + 1 } };
  if (action !== "froze") return change(plan, taken);

  const { id, dishId, name, type, image } = food;
  const before = frozen.find((item) => item.id === id);
  const portion: FrozenFood = { id, dishId, name, type, image, left: (before?.left ?? 0) + 1, frozenOn: toDateKey(now) };
  return change(plan, { ...taken, frozen: [...frozen.filter((item) => item !== before), portion] });
}

export function takeFromFreezer(plan: WeekPlan, id: string): WeekPlan {
  const frozen = getStored(plan).frozen.map((item) => item.id === id ? { ...item, left: item.left - 1 } : item);
  return change(plan, { frozen: frozen.filter(({ left }) => left > 0) });
}

/** The planned meal was not eaten, so its portions are still in the fridge. */
export function sayNotEaten(plan: WeekPlan, { time, dayIndex }: MealSlot): WeekPlan {
  const meal = plan[time][dayIndex];
  const portions = Object.values(meal.batchIds).map((batchId) => [`${meal.id}|${batchId}`, "not eaten"] as const);
  return change(plan, { said: { ...getStored(plan).said, ...Object.fromEntries(portions) } });
}

/** The meal was never made. Emptying it lets the next meal of the batch become the cooking day. */
export function sayNotCooked(plan: WeekPlan, { time, dayIndex }: MealSlot): WeekPlan {
  return { ...plan, [time]: plan[time].map((meal, index) => index === dayIndex ? { ...meal, componentIds: [], batchIds: {} } : meal) };
}

const toKept = ({ id, dishId, name, type, image, left, cookedOn, time }: FridgeFood): CookedFood =>
  ({ id, dishId, name, type, image, left, cookedOn, time });

/** What a new menu takes over from the old one: food does not disappear because the plan changed. */
export function carryFridge(plan: WeekPlan, dishes: Map<string, Dish>, now: Date): Fridge {
  const { food, frozen } = getFridge(plan, dishes, now);
  return { ...EMPTY, kept: food.map(toKept), frozen };
}

/** Call before a dish leaves the kitchen, so portions already cooked stay in the fridge. */
export function keepFoodOf(plan: WeekPlan, dishes: Map<string, Dish>, now: Date, dishId: string): WeekPlan {
  const { kept, out } = getStored(plan);
  const cooked = getFridge(plan, dishes, now).food
    .filter((food) => food.dishId === dishId && !kept.some(({ id }) => id === food.id))
    .map((food) => ({ ...toKept(food), left: food.left + (out[food.id] ?? 0) }));
  return cooked.length ? change(plan, { kept: [...kept, ...cooked] }) : plan;
}
