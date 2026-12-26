import { addDays, MEAL_OVER_AT, type FoodAction, type FridgeFood, type getFridge } from "./fridge";
import { DishFrame } from "./doodles";
import { describeSlots, toDateKey, WEEKDAYS, type MealSlot } from "./plan";

type FridgeScreenProps = {
  fridge: ReturnType<typeof getFridge>;
  now: Date;
  onTake: (food: FridgeFood, action: FoodAction) => void;
  onTakeFromFreezer: (id: string) => void;
  onNotEaten: (slot: MealSlot) => void;
  onNotCooked: (slot: MealSlot) => void;
  onOpenWeek: () => void;
};

const BUTTONS: [FoodAction, string][] = [["ate", "Ate it"], ["froze", "Freeze it"], ["threw", "Threw it out"]];
const portions = (count: number) => `${count} ${count === 1 ? "portion" : "portions"}`;
const dayName = (dateKey: string) => addDays(dateKey, 0).toLocaleDateString("en-US", { weekday: "short", day: "numeric" }).replace(/^(\d+) (\w+)$/, "$2 $1");

function describeEatBy({ eatBy }: FridgeFood, now: Date) {
  const today = toDateKey(now);
  if (eatBy < today) return `Past its day, ${dayName(eatBy)}`;
  if (eatBy === today) return "Eat today";
  if (eatBy === toDateKey(addDays(today, 1))) return "Eat by tomorrow";
  return `Eat by ${dayName(eatBy)}`;
}

function describePlans({ left, planned }: FridgeFood) {
  const extra = left - planned.length;
  if (!planned.length) return "Extra, not in your week";
  return `Planned for ${describeSlots(planned)}${extra ? `, and ${extra} extra` : ""}`;
}

export function FridgeScreen({ fridge, now, onTake, onTakeFromFreezer, onNotEaten, onNotCooked, onOpenWeek }: FridgeScreenProps) {
  const { food, frozen, counted } = fridge;
  const total = food.reduce((sum, { left }) => sum + left, 0);
  const soon = toDateKey(addDays(toDateKey(now), 1));

  return (
    <>
      <header className="screen-header">
        <div>
          <h1>What’s in the fridge?</h1>
          {!!total && <p>{portions(total)} already cooked. Start at the top.</p>}
        </div>
      </header>

      {!total && (
        <div className="empty-state">
          <i className="cat" />
          <h2>Nothing to eat up.</h2>
          <p>Food shows up here once a planned meal is cooked and some is left.</p>
          <button className="button" onClick={onOpenWeek}>Go to this week</button>
        </div>
      )}

      <ul className="batch-list">
        {food.map((item) => (
          <li key={item.id}>
            <DishFrame dish={item} className="card-picture" />
            <div>
              <h2>{item.name}</h2>
              <p className={item.eatBy <= soon ? "is-soon" : ""}><b>{describeEatBy(item, now)}</b></p>
              <p>{portions(item.left)} left, cooked {dayName(item.cookedOn)}</p>
              <p>{describePlans(item)}</p>
            </div>
            <div className="food-actions">
              {BUTTONS.map(([action, label]) => (
                <button key={action} className={action === (item.eatBy < toDateKey(now) ? "threw" : "ate") ? "is-likely" : ""} onClick={() => onTake(item, action)}>{label}<span className="sr-only">: one portion of {item.name}</span></button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      {!!frozen.length && (
        <section className="food-rows">
          <h2>In the freezer</h2>
          <ul>
            {frozen.map((item) => (
              <li key={item.id}>
                <p><b>{item.name}</b><br />{portions(item.left)}, frozen {addDays(item.frozenOn, 0).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</p>
                <button className="text-button" onClick={() => onTakeFromFreezer(item.id)}>Take one out<span className="sr-only">: {item.name}</span></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!counted.length && (
        <section className="food-rows">
          <h2>Counted as eaten</h2>
          <p>Planned meals count as eaten after {MEAL_OVER_AT.lunch - 12} pm and {MEAL_OVER_AT.dinner - 12} pm. Plans changed? Say so here.</p>
          <ul>
            {counted.map((meal) => {
              const slot = `${WEEKDAYS[meal.dayIndex].short} ${meal.time}`;
              return (
                <li key={slot}>
                  <p><b>{meal.name}</b><br />{slot}</p>
                  <div>
                    <button className="text-button" onClick={() => onNotEaten(meal)}>Didn’t eat it<span className="sr-only">: {slot}</span></button>
                    {meal.cooked && <button className="text-button" onClick={() => onNotCooked(meal)}>Didn’t cook it<span className="sr-only">: {slot}</span></button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!!total && (
        <p className="food-advice">Cooked food keeps 3 to 4 days in the fridge, says the <a href="https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/leftovers-and-food-safety" target="_blank" rel="noreferrer">US food safety service</a>. The days here use 3.</p>
      )}
    </>
  );
}
