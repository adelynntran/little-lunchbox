import type { ReactNode } from "react";
import type { Dish, DishType, View } from "./plan";

type Food = DishType | "fish" | "noodles" | "egg" | "toast" | "cucumber" | "fruit";

/** The first match in the dish's name wins; anything else gets the drawing for its type. */
const foods = (words: string) => new RegExp(`(?:^|[^\\p{L}])(?:${words})(?![\\p{L}])`, "iu");
const NAMED_FOODS: [RegExp, Food][] = [
  [foods("toast|bread|sandwich(?:es)?|bánh mì"), "toast"],
  [foods("salmon|\\p{L}*fish|tuna|mackerels?|sardines?|trout|cod|cá"), "fish"],
  [foods("noodles?|udon|ramen|soba|pasta|spaghetti|linguine|pho|phở|bún|miến|hủ tiếu|mì"), "noodles"],
  [foods("eggs?|omelettes?|trứng"), "egg"],
  [foods("cucumbers?|courgettes?|zucchini|dưa chuột|dưa leo"), "cucumber"],
  [foods("bananas?|yogh?urt|fruits?|\\p{L}*berr(?:y|ies)|smoothies?|chuối|sữa chua|trái cây|hoa quả"), "fruit"],
];

export function DishArt({ type, name = "" }: { type: DishType; name?: string }) {
  const food = NAMED_FOODS.find(([words]) => words.test(name.normalize("NFC")))?.[1] ?? type;
  return <i className="dish-art" style={{ backgroundImage: `url(/art/paint/food-${food}.webp)` }} aria-hidden="true" />;
}

/** The dish's own photo when it has one, otherwise a small painting. */
export function DishPicture({ dish, size = "small" }: { dish: Pick<Dish, "name" | "type" | "image">; size?: "small" | "medium" }) {
  return dish.image
    // eslint-disable-next-line @next/next/no-img-element -- the photo already comes in the size we need
    ? <img className="dish-photo" src={`${dish.image}/${size}`} alt="" loading="lazy" />
    : <DishArt type={dish.type} name={dish.name} />;
}

const Star = () => <i className="star" />;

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

/** The brushed colour behind a dish. Names of odd and even length get different brushwork, so neighbours vary. */
export const washOf = ({ type, name = "" }: { type: DishType; name?: string }) => `wash is-${type} brush-${(name.length % 2) + 1}`;

/** A framed picture of the dish: its photo, or a painting on brushed colour. */
export function DishFrame({ dish, className }: { dish: Pick<Dish, "name" | "type" | "image">; className: string }) {
  return (
    <span className={`${className} ${dish.image ? "" : washOf(dish)}`}>
      <DishPicture dish={dish} size="medium" />
    </span>
  );
}
