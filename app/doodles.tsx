import type { ReactNode } from "react";
import type { Dish, DishType, View } from "./plan";

// Small pictures in the hand of the painted patterns: a loose colour patch with a navy line on top.
const line = { fill: "none", stroke: "#26345c", strokeWidth: 2.3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

type Food = DishType | "fish" | "noodles" | "egg" | "toast" | "cucumber" | "fruit";
const FOOD: Record<Food, ReactNode> = {
  main: (
    <>
      <path fill="#e98a4b" d="M9 25C8 14 19 7 29 10c10 2 13 12 8 20-5 9-13 10-20 9-6-1-8-7-8-14Z" />
      <path fill="#fff3dc" d="m35 31 8 7c3 0 4 3 2 5 0 3-3 4-5 2l-7-9Z" />
      <path {...line} d="M10 27C7 16 16 9 26 9c11 0 15 10 10 19-4 8-10 11-17 10-6 0-8-5-9-11ZM35 31l7 6c4-1 5 3 2 5 0 4-4 4-5 1l-6-8M17 19c2-3 5-4 8-4" />
    </>
  ),
  base: (
    <>
      <path fill="#fffdf6" d="M10 24c1-9 8-13 15-13s13 5 14 13Z" />
      <path fill="#7ea6dd" d="M7 25h36c0 9-6 16-14 17h-8C13 41 7 34 7 25Z" />
      <path {...line} d="M10 23c1-8 7-12 14-12s14 4 15 12M6 24h37c0 9-5 15-12 17H18C11 39 6 33 6 24ZM18 18l2 1M25 15l2 1M30 20l2-1M14 31c5 2 8-1 11 0s7 2 11 0" />
    </>
  ),
  side: (
    <>
      <path fill="#7dbb92" d="M24 27C12 27 7 18 10 8c9 0 16 5 16 14 2-7 8-11 15-10 1 9-5 16-14 16Z" />
      <path fill="#f4f3cf" d="M20 27h10l2 14c-4 3-10 3-14 0Z" />
      <path {...line} d="M23 27C12 27 7 17 9 7c10 0 17 7 16 17 2-8 8-13 16-12 1 9-5 15-14 15M19 27h11l2 13c-4 4-11 4-15 0ZM15 13c4 3 6 6 8 11M25 32v6" />
    </>
  ),
  fish: (
    <>
      <path fill="#7ea6dd" d="M5 26c6-10 21-13 31-2l9-7c-2 6-2 12 1 18l-10-6C27 39 12 37 5 26Z" />
      <path fill="#fffdf6" d="M7 28c8 3 18 4 27 2-7 7-20 7-27-2Z" />
      <path {...line} d="M4 26c6-11 21-14 31-2l10-8c-2 7-2 13 1 20l-11-7C26 40 11 38 4 26ZM12 23v1M18 19c3 4 3 9 0 13M25 21c1 2 1 4 0 6" />
    </>
  ),
  noodles: (
    <>
      <path fill="#f8dc87" d="M9 24c0-8 5-11 9-9 3-5 11-5 14 0 5-2 9 2 9 9Z" />
      <path fill="#7ea6dd" d="M7 25h36c0 9-6 16-14 17h-8C13 41 7 34 7 25Z" />
      <path {...line} d="M6 24h37c0 9-5 15-12 17H18C11 39 6 33 6 24ZM9 23c-1-7 5-10 9-7 2 2 1 5-1 6M18 16c3-6 12-6 14 0 1 3-2 6-5 4M32 16c5-2 9 1 8 7M34 13l6-10M39 15l6-9M18 30v1M30 30v1M22 33c2 2 3 2 5 0" />
    </>
  ),
  egg: (
    <>
      <path fill="#fffdf6" d="M6 27C6 15 14 8 25 8s19 7 19 18-8 17-19 17S6 38 6 27Z" />
      <circle cx="20" cy="22" r="6.500" fill="#f8c83d" /><circle cx="32" cy="30" r="6" fill="#e5646a" />
      <path {...line} d="M5 27C5 14 14 7 25 7s20 7 20 19-9 18-20 18S5 38 5 27ZM14 23c-1-5 5-9 9-6 5 3 3 11-3 11-3 0-5-2-6-5ZM26 30c0-4 6-7 10-3 3 4 0 9-4 9s-6-3-6-6ZM34 15l1 1M15 35l1 1" />
    </>
  ),
  toast: (
    <>
      <path fill="#e9a765" d="M10 21c-6-4-2-13 6-13h19c8 0 12 9 5 13v18c0 2-1 3-3 3H13c-2 0-3-1-3-3Z" />
      <path fill="#fff0cd" d="M14 20c-4-3-2-8 3-8h17c5 0 7 6 2 8v18H14Z" />
      <path {...line} d="M9 21C3 17 7 7 16 7h19c9 0 13 10 6 14v18c0 3-1 4-4 4H13c-3 0-4-1-4-4ZM20 24v1M30 24v1M22 29c2 2 4 2 6 0" />
    </>
  ),
  cucumber: (
    <>
      <circle cx="18" cy="20" r="13" fill="#7dbb92" /><circle cx="18" cy="20" r="9" fill="#eef5cf" />
      <circle cx="33" cy="32" r="12" fill="#7dbb92" /><circle cx="33" cy="32" r="8" fill="#eef5cf" />
      <path {...line} d="M21 32C12 35 5 28 5 20S11 6 19 7s13 7 12 13c-9 0-12 7-10 12ZM21 32c1-8 6-12 12-12 8 0 12 6 12 12s-5 13-12 13-12-6-12-13ZM15 17v2M20 17v2M16 24h2M30 29v2M36 29v2M31 36c2 1 3 1 4 0" />
    </>
  ),
  fruit: (
    <>
      <path fill="#ffd65c" d="M36 5c4 14 0 33-18 37-6 1-11-1-12-5 15 0 24-12 25-31Z" />
      <path {...line} d="M30 6c1 18-8 31-24 31 1 5 7 6 13 5C36 38 41 20 37 6l-1-3-5 1ZM33 12c1 12-5 23-17 27" />
    </>
  ),
  breakfast: (
    <>
      <path fill="#fffdf6" d="M9 20c4-9 12-6 17-10 7-4 15 2 15 9 0 6 4 8 1 14-4 8-12 4-18 8C16 45 8 38 9 32c0-4-2-8 0-12Z" />
      <circle cx="25" cy="25" r="9" fill="#f8c83d" />
      <path {...line} d="M8 20c4-9 11-6 17-10 7-5 15 1 15 9 0 5 5 8 2 14-4 8-12 4-18 8C16 44 7 38 8 31c1-4-2-7 0-11ZM21 24v1M28 24v1M22 28c2 2 4 2 5 0" />
    </>
  ),
  complete: (
    <>
      <path fill="#f8dc87" d="M11 24c2-7 9-9 15-9s11 3 13 9Z" />
      <path fill="#e5646a" d="M7 25h36c0 9-6 16-14 17h-8C13 41 7 34 7 25Z" />
      <path {...line} d="M6 24h37c0 9-5 15-12 17H18C11 39 6 33 6 24ZM12 23c1-6 6-5 6-1 1-7 8-7 8 0 1-6 7-5 7 0M30 22 41 5M35 23 46 9M14 32c4 2 7-1 11 0s7 2 11 0" />
    </>
  ),
};

/** The first match in the dish's name wins; anything else gets the drawing for its type. */
const NAMED_FOODS: [RegExp, Food][] = [
  [/salmon|fish|tuna|mackerel|sardine|trout|\bcod\b|\bcá\b/i, "fish"],
  [/noodle|udon|ramen|soba|pasta|spaghetti|linguine|\bpho\b|phở|\bbún\b|\bmì\b/i, "noodles"],
  [/toast|bread|sandwich|bánh mì/i, "toast"],
  [/\beggs?\b|omelette|trứng/i, "egg"],
  [/cucumber|courgette|zucchini/i, "cucumber"],
  [/banana|yogh?urt|fruit|berry|berries|smoothie/i, "fruit"],
];

export function DishArt({ type, name = "" }: { type: DishType; name?: string }) {
  const food = NAMED_FOODS.find(([words]) => words.test(name))?.[1] ?? type;
  return <svg className="dish-art" viewBox="0 0 50 50" aria-hidden="true">{FOOD[food]}</svg>;
}

/** The dish's own photo when it has one, otherwise a small drawing. */
export function DishPicture({ dish, size = "small" }: { dish: Pick<Dish, "name" | "type" | "image">; size?: "small" | "medium" }) {
  return dish.image
    // eslint-disable-next-line @next/next/no-img-element -- the photo already comes in the size we need
    ? <img className="dish-photo" src={`${dish.image}/${size}`} alt="" loading="lazy" />
    : <DishArt type={dish.type} name={dish.name} />;
}

function Star() {
  return (
    <svg className="star" viewBox="0 0 60 78" aria-hidden="true">
      <path {...line} strokeWidth="2.6" d="M24 50c-1 8-4 13-7 21" />
      <path {...line} strokeWidth="2.6" d="M36 51c0 8-2 14-4 22" />
      <path fill="#fdeeb0" stroke="#f0b92e" strokeWidth="5" strokeLinejoin="round" d="M36 6c3 6 3 12 4 18 6 1 11 1 16 3-4 5-10 7-15 10 2 6 4 11 4 17-6-3-10-7-15-10-5 3-10 6-16 7 1-6 3-11 4-17C13 30 8 26 4 20c7-1 13 0 19 1 4-5 8-10 13-15Z" />
      <circle cx="26" cy="28" r="1.9" fill="#26345c" /><circle cx="35" cy="30" r="1.9" fill="#26345c" />
      <path {...line} strokeWidth="1.8" d="M27 34c2 2 4 3 6 1" />
    </svg>
  );
}

/** The app's mark: a small packed lunchbox. */
export function LunchboxMark() {
  return (
    <svg className="lunchbox-mark" viewBox="0 0 50 44" aria-hidden="true">
      <path fill="#fffdf6" d="M5 12c0-4 3-6 7-6h27c4 0 6 3 6 7v18c0 5-3 7-7 7H12c-5 0-7-3-7-7Z" />
      <path fill="#f3a088" d="M9 11h16v23H12c-2 0-3-1-3-3Z" /><path fill="#f8cf58" d="M28 10h10c2 0 3 1 3 3v8H28Z" /><path fill="#8cc5a0" d="M28 24h13v7c0 2-1 3-3 3H28Z" />
      <path {...line} strokeWidth="2.6" d="M4 12c0-5 3-7 8-7h27c5 0 7 3 7 8v18c0 5-3 8-8 8H12c-5 0-8-3-8-8ZM26.500 7v30M27 22.500h17M14 20v1M20 20v1M15 25c2 2 3 2 5 0" />
    </svg>
  );
}

const NAV: Partial<Record<View, string>> = {
  week: "M5 9c0-3 1-4 4-4h15c3 0 4 1 4 4v15c0 3-2 4-5 4H9c-3 0-4-1-4-4ZM5 12h23M11 2v5M22 2v5M11 18h3M19 18h3M11 23h3",
  kitchen: "M6 14h21v8c0 4-2 6-6 6h-9c-4 0-6-2-6-6ZM2 16h4M27 16h4M11 10c-2-3 2-4 0-7M17 10c-2-3 2-4 0-7M23 10c-2-3 2-4 0-7",
  grocery: "M4 13h25l-3 13c0 2-1 2-3 2H10c-2 0-3 0-3-2ZM9 13l5-9M24 13l-5-9M12 18l1 5M21 18l-1 5M16.500 18v5",
  leftovers: "M4 9h25v5H4ZM6 14h21l-2 12c0 2-1 2-3 2H11c-2 0-3 0-3-2ZM12 5c3-2 6-2 9 0M13 20c2 2 5 2 7 0",
};
export function NavIcon({ view }: { view: View }) {
  return <svg className="nav-icon" viewBox="0 0 33 31" aria-hidden="true"><path {...line} stroke="currentColor" d={NAV[view]} /></svg>;
}

const VISITORS: Record<View, ReactNode> = {
  week: <i className="cat" />,
  kitchen: <><i className="blueberry" /><i className="blueberry is-big" /><i className="blueberry" /></>,
  ideas: <Star />,
  grocery: <><i className="sardine" /><i className="mackerel" /></>,
  leftovers: <><Star /><Star /><Star /></>,
};
/** Whoever is sitting on the edge of the page. */
export function Visitors({ view }: { view: View }) {
  return <div className={`visitors on-${view}`} aria-hidden="true">{VISITORS[view]}</div>;
}
