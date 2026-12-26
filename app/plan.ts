export type DishType = "main" | "base" | "side" | "breakfast" | "complete";
export type MealTime = "breakfast" | "lunch" | "dinner";
export type View = "week" | "kitchen" | "grocery" | "leftovers";
export type SyncStatus = "loading" | "saving" | "synced" | "local" | "offline";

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
};

export type Meal = {
  id: string;
  componentIds: string[];
  batchIds: Record<string, string>;
  leftover: boolean;
  cookedAt?: string;
};

export type WeekPlan = Record<MealTime, Meal[]>;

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
  const monthName = (date: Date) => date.toLocaleDateString("en-US", { month: "long" }).toUpperCase();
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

export function buildWeek(dishes: Dish[], seed = 0): WeekPlan {
  const breakfasts = rotate(dishes.filter((dish) => dish.type === "breakfast"), seed);
  const mains = rotate(dishes.filter((dish) => dish.type === "main"), seed);
  const bases = dishes.filter((dish) => dish.type === "base");
  const sides = dishes.filter((dish) => dish.type === "side");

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
    const matchingBases = bases.filter((dish) => compatible(main, dish));
    const matchingSides = sides.filter((dish) => compatible(main, dish));
    const base = matchingBases[(block + seed) % Math.max(matchingBases.length, 1)];
    const side = matchingSides[(block * 2 + seed) % Math.max(matchingSides.length, 1)];
    const components = [main, base, side].filter(Boolean) as Dish[];
    const uses = Math.min(Math.max(main.servings, 2), 3, 14 - slot);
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
    breakfast,
    lunch: WEEKDAYS.map((_, index) => savory[index * 2]),
    dinner: WEEKDAYS.map((_, index) => savory[index * 2 + 1]),
  };
}
