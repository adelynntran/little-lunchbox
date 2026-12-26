import type { Fridge } from "./fridge";

export type DishType = "main" | "base" | "side" | "breakfast" | "complete";
export type MealTime = "breakfast" | "lunch" | "dinner";
export type View = "week" | "kitchen" | "ideas" | "grocery" | "leftovers";
export type SyncStatus = "loading" | "saving" | "synced" | "local" | "offline" | "signin";

export type Ingredient = {
  name: string;
  amount: number;
  unit: string;
  aisle: string;
};

export type Dish = {
  id: string;
  name: string;
  type: DishType;
  families: string[];
  servings: number;
  ingredients: Ingredient[];
  recipe?: string;
  link?: string;
  symbol: string;
  image?: string;
  source?: string;
};

export type Meal = {
  id: string;
  componentIds: string[];
  batchIds: Record<string, string>;
  leftover: boolean;
  cookedAt?: string;
};

/**
 * weekOf is the Monday the menu was mixed for, and mixedAt the moment it was mixed: meals before that were never cooked.
 * Menus saved before these existed have none. The fridge is stored with the menu because most of it follows from it.
 */
export type WeekPlan = Record<MealTime, Meal[]> & { weekOf?: string; mixedAt?: number; fridge?: Fridge };

export type KitchenState = {
  dishes: Dish[];
  plan: WeekPlan;
  pantryItems: string[];
  checkedItems: string[];
  seed: number;
};

export const WEEKDAYS = [
  { short: "Mon", long: "Monday" },
  { short: "Tue", long: "Tuesday" },
  { short: "Wed", long: "Wednesday" },
  { short: "Thu", long: "Thursday" },
  { short: "Fri", long: "Friday" },
  { short: "Sat", long: "Saturday" },
  { short: "Sun", long: "Sunday" },
];

function localDateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** The visitor's own date, such as "2026-12-21". */
export const toDateKey = (date: Date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, "0")).join("-");

/** The Monday of a date's week. */
export const getWeekOf = (date: Date) =>
  toDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7)));

export function getCalendarWeek(referenceDate: Date) {
  const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  start.setDate(start.getDate() - (start.getDay() === 0 ? 6 : start.getDay() - 1));

  const days = WEEKDAYS.map((weekday, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { ...weekday, date: String(date.getDate()), key: localDateKey(date) };
  });
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const monthName = (date: Date) => date.toLocaleDateString("en-US", { month: "long" });
  const label = start.getMonth() === end.getMonth()
    ? `${monthName(start)} ${start.getDate()}—${end.getDate()}`
    : `${monthName(start)} ${start.getDate()}—${monthName(end)} ${end.getDate()}`;

  return { days, label, todayKey: localDateKey(referenceDate) };
}

export const TYPE_LABELS: Record<DishType, string> = {
  main: "main dish",
  base: "base",
  side: "side dish",
  breakfast: "breakfast",
  complete: "complete meal",
};

export const TYPE_SYMBOLS: Record<DishType, string> = {
  main: "◒",
  base: "▱",
  side: "❋",
  breakfast: "☼",
  complete: "✦",
};

function rotate<T>(items: T[], amount: number) {
  if (!items.length) return items;
  const point = amount % items.length;
  return [...items.slice(point), ...items.slice(0, point)];
}

export function compatible(a: Dish, b: Dish) {
  return a.families.some((family) => b.families.includes(family) || b.families.includes("Neutral"));
}

/** A main brings a base and a side with it. A complete meal, such as pho, stands alone. */
export function composeMeal(lead: Dish, dishes: Dish[], turn = 0): Dish[] {
  if (lead.type === "complete") return [lead];
  const pick = (type: DishType, index: number) => {
    const matches = dishes.filter((dish) => dish.type === type && compatible(lead, dish));
    return matches[index % Math.max(matches.length, 1)];
  };
  return [lead, pick("base", turn), pick("side", turn)].filter(Boolean);
}

export const isLead = (dish: Dish) => dish.type === "main" || dish.type === "complete";

/** mealsOver is how many lunches and dinners have passed: the next one is cooked fresh, not leftovers of a meal nobody made. */
export function buildWeek(dishes: Dish[], seed = 0, weekOf?: string, mealsOver = 0): WeekPlan {
  const breakfasts = rotate(dishes.filter((dish) => dish.type === "breakfast"), seed);
  const mains = rotate(dishes.filter(isLead), seed);

  const breakfast: Meal[] = WEEKDAYS.map((_, dayIndex) => {
    const dish = breakfasts[dayIndex % Math.max(breakfasts.length, 1)];
    return {
      id: `breakfast-${seed}-${dayIndex}`,
      componentIds: dish ? [dish.id] : [],
      batchIds: dish ? { [dish.id]: `bf-${seed}-${dayIndex}-${dish.id}` } : {},
      leftover: false,
    };
  });

  const savory: Meal[] = [];
  let slot = 0;
  let block = 0;
  while (slot < 14 && mains.length) {
    const main = mains[block % mains.length];
    const components = composeMeal(main, dishes, block + seed);
    const uses = Math.min(Math.max(main.servings, 2), 3, (slot < mealsOver ? mealsOver : 14) - slot);
    const batchIds = Object.fromEntries(components.map((dish) => [dish.id, `batch-${seed}-${block}-${dish.id}`]));

    for (let use = 0; use < uses; use += 1) {
      savory.push({
        id: `meal-${seed}-${slot}`,
        componentIds: components.map((dish) => dish.id),
        batchIds,
        leftover: use > 0,
        cookedAt: use > 0 ? `${WEEKDAYS[Math.floor(slot / 2)].short}` : undefined,
      });
      slot += 1;
    }
    block += 1;
  }

  while (savory.length < 14) {
    savory.push({ id: `empty-${savory.length}`, componentIds: [], batchIds: {}, leftover: false });
  }

  return {
    ...(weekOf && { weekOf }),
    breakfast,
    lunch: WEEKDAYS.map((_, index) => savory[index * 2]),
    dinner: WEEKDAYS.map((_, index) => savory[index * 2 + 1]),
  };
}

export const MEAL_TIMES: MealTime[] = ["breakfast", "lunch", "dinner"];

export type MealSlot = { dayIndex: number; time: MealTime };

/** Every meal that eats from the same cooked batch, in the order they are eaten. */
export function getBatchSlots(plan: WeekPlan, slot: MealSlot): MealSlot[] {
  const meal = plan[slot.time][slot.dayIndex];
  const batchId = meal?.batchIds[meal.componentIds[0]];
  if (!batchId) return [slot];

  return WEEKDAYS.flatMap((_, dayIndex) => MEAL_TIMES.map((time) => ({ dayIndex, time })))
    .filter(({ dayIndex, time }) => {
      const other = plan[time][dayIndex];
      return other?.componentIds.some((id) => other.batchIds[id] === batchId);
    });
}

/** A meal is cooked the first time its batch is eaten; every later meal is leftovers. */
export function isCookedFresh(plan: WeekPlan, slot: MealSlot) {
  const [first] = getBatchSlots(plan, slot);
  return first.dayIndex === slot.dayIndex && first.time === slot.time;
}

export function describeCooking(plan: WeekPlan, dayIndex: number) {
  const hasMeal = (time: MealTime) => !!plan[time][dayIndex]?.componentIds.length;
  if (!hasMeal("lunch") || !hasMeal("dinner")) return "";
  const lunch = isCookedFresh(plan, { dayIndex, time: "lunch" });
  const dinner = isCookedFresh(plan, { dayIndex, time: "dinner" });
  if (lunch && dinner) return "Cook lunch and dinner.";
  if (lunch) return "Cook lunch. Dinner is leftovers.";
  if (dinner) return "Lunch is leftovers. Cook dinner.";
  return "Nothing to cook. Lunch and dinner are leftovers.";
}

/** "Sun lunch and dinner", naming each day once. */
export function describeSlots(slots: MealSlot[]) {
  return slots
    .map(({ dayIndex, time }, index) => slots[index - 1]?.dayIndex === dayIndex ? time : `${WEEKDAYS[dayIndex].short} ${time}`)
    .join(" and ");
}

const FRACTION_SIGNS: [number, string][] = [[1 / 8, "⅛"], [1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"]];

/** "1½ cup", or only the words when a recipe gives no number ("some"). */
export function formatAmount({ amount, unit }: Pick<Ingredient, "amount" | "unit">) {
  if (!amount) return unit;
  const whole = Math.floor(amount + 0.01);
  const sign = FRACTION_SIGNS.find(([value]) => Math.abs(amount - whole - value) < 0.02)?.[1];
  const number = Math.abs(amount - whole) < 0.02 ? String(whole) : sign ? `${whole || ""}${sign}` : amount.toFixed(1);
  return `${number} ${unit}`.trim();
}
