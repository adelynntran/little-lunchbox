import { addDays, MEAL_OVER_AT, type FoodAction, type FridgeFood, type getFridge } from "./fridge";
import { DishFrame } from "./doodles";
import { toDateKey, type MealSlot } from "./plan";
import { useWords } from "./use-words";
import type { Words } from "./words";

type FridgeScreenProps = {
  fridge: ReturnType<typeof getFridge>;
  now: Date;
  onTake: (food: FridgeFood, action: FoodAction) => void;
  onTakeFromFreezer: (id: string) => void;
  onNotEaten: (slot: MealSlot) => void;
  onNotCooked: (slot: MealSlot) => void;
  onOpenWeek: () => void;
};

const ACTIONS: FoodAction[] = ["ate", "froze", "threw"];

function describeEatBy({ eatBy }: FridgeFood, now: Date, t: Words) {
  const today = toDateKey(now);
  if (eatBy < today) return t.pastItsDay(t.shortDate(addDays(eatBy, 0)));
  if (eatBy === today) return t.eatToday;
  if (eatBy === toDateKey(addDays(today, 1))) return t.eatByTomorrow;
  return t.eatBy(t.shortDate(addDays(eatBy, 0)));
}

export function FridgeScreen({ fridge, now, onTake, onTakeFromFreezer, onNotEaten, onNotCooked, onOpenWeek }: FridgeScreenProps) {
  const t = useWords();
  const { food, frozen, counted } = fridge;
  const total = food.reduce((sum, { left }) => sum + left, 0);
  const soon = toDateKey(addDays(toDateKey(now), 1));

  return (
    <>
      <header className="screen-header">
        <div>
          <h1>{t.inTheFridge}</h1>
          {!!total && <p>{t.portionsCooked(total)}</p>}
        </div>
      </header>

      {!total && (
        <div className="empty-state">
          <i className="cat" />
          <h2>{t.fridgeEmpty}</h2>
          <p>{t.fridgeEmptyHelp}</p>
          <button className="button" onClick={onOpenWeek}>{t.goToWeek}</button>
        </div>
      )}

      <ul className="batch-list">
        {food.map((item) => (
          <li key={item.id}>
            <DishFrame dish={item} className="card-picture" />
            <div>
              <h2>{item.name}</h2>
              <p className={item.eatBy <= soon ? "is-soon" : ""}><b>{describeEatBy(item, now, t)}</b></p>
              <p>{t.leftAndCooked(item.left, t.shortDate(addDays(item.cookedOn, 0)))}</p>
              <p>{item.planned.length ? t.plannedFor(t.slots(item.planned), item.left - item.planned.length) : t.notInWeek}</p>
            </div>
            <div className="food-actions">
              {ACTIONS.map((action) => (
                <button key={action} className={action === (item.eatBy < toDateKey(now) ? "threw" : "ate") ? "is-likely" : ""} onClick={() => onTake(item, action)}>{t.foodButtons[action]}<span className="sr-only">: {t.onePortionOf(item.name)}</span></button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {!!frozen.length && (
        <section className="food-rows">
          <h2>{t.freezer}</h2>
          <ul>
            {frozen.map((item) => (
              <li key={item.id}>
                <p><b>{item.name}</b><br />{t.frozenOn(item.left, t.monthDate(addDays(item.frozenOn, 0)))}</p>
                <button className="text-button" onClick={() => onTakeFromFreezer(item.id)}>{t.takeOneOut}<span className="sr-only">: {item.name}</span></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!counted.length && (
        <section className="food-rows">
          <h2>{t.countedAsEaten}</h2>
          <p>{t.countedHelp(t.hour(MEAL_OVER_AT.lunch), t.hour(MEAL_OVER_AT.dinner))}</p>
          <ul>
            {counted.map((meal) => {
              const slot = t.slots([meal]);
              return (
                <li key={slot}>
                  <p><b>{meal.name}</b><br />{slot}</p>
                  <div>
                    <button className="text-button" onClick={() => onNotEaten(meal)}>{t.notEaten}<span className="sr-only">: {slot}</span></button>
                    {meal.cooked && <button className="text-button" onClick={() => onNotCooked(meal)}>{t.notCooked}<span className="sr-only">: {slot}</span></button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!!total && (
        <p className="food-advice">{t.keeps[0]} <a href="https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety" target="_blank" rel="noreferrer">{t.keeps[1]}</a>{t.keeps[2]}</p>
      )}
    </>
  );
}
