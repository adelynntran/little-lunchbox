import { useState } from "react";
import {
  describeCooking, describeSlots, getBatchSlots, getCalendarWeek, isCookedFresh, MEAL_TIMES, TYPE_LABELS, WEEKDAYS,
  type Dish, type DishType, type MealTime, type WeekPlan,
} from "./plan";

type WeekScreenProps = {
  calendarDate: Date;
  plan: WeekPlan;
  dishMap: Map<string, Dish>;
  opening: boolean;
  savedMessage: string;
  onOpenDish: (dish: Dish) => void;
  onSwapMeal: (time: MealTime, dayIndex: number) => void;
  onNewWeek: () => void;
  onAddDish: (type: DishType) => void;
};

export function WeekScreen({
  calendarDate, plan, dishMap, opening, savedMessage, onOpenDish, onSwapMeal, onNewWeek, onAddDish,
}: WeekScreenProps) {
  const [openDay, setOpenDay] = useState<number | null>(null);
  const week = getCalendarWeek(calendarDate);
  const todayIndex = week.days.findIndex((day) => day.key === week.todayKey);
  const hasPlan = MEAL_TIMES.some((time) => plan[time].some((meal) => meal.componentIds.some((id) => dishMap.has(id))));

  const mealDishes = (time: MealTime, dayIndex: number) =>
    (plan[time][dayIndex]?.componentIds ?? []).flatMap((id) => dishMap.get(id) ?? []);

  function renderMeals(dayIndex: number, Heading: "h3" | "h4") {
    return (
      <div className="day-meals">
        {MEAL_TIMES.map((time) => {
          const dishes = mealDishes(time, dayIndex);
          const slot = { dayIndex, time };
          const fresh = isCookedFresh(plan, slot);
          const batch = getBatchSlots(plan, slot);
          const name = `${WEEKDAYS[dayIndex].long} ${time}`;
          const later = describeSlots(batch.slice(1));

          if (!dishes.length) {
            const type = time === "breakfast" ? "breakfast" : "main";
            return (
              <section className="meal" key={time} aria-label={name}>
                <div className="meal-head"><Heading>{time}</Heading></div>
                <button className="meal-missing" onClick={() => onAddDish(type)}>
                  Nothing planned. Add a {TYPE_LABELS[type]}
                </button>
              </section>
            );
          }

          return (
            <section className={`meal ${fresh ? "" : "is-leftovers"}`} key={time} aria-label={name}>
              <div className="meal-head">
                <Heading>{time}</Heading>
                <p>
                  <strong>{fresh ? (time === "breakfast" ? "Make" : "Cook") : "Leftovers"}</strong>
                  {!fresh && ` from ${describeSlots([batch[0]])}`}
                  {fresh && later && `, enough for ${later}`}
                </p>
                <button className="swap" onClick={() => onSwapMeal(time, dayIndex)} aria-label={`Swap ${name}`}>Swap</button>
              </div>
              <div className={`lunchbox holds-${dishes.length}`}>
                {dishes.map((dish) => (
                  <button className={`compartment type-${dish.type}`} key={dish.id} onClick={() => onOpenDish(dish)}>
                    <span className="sr-only">{TYPE_LABELS[dish.type]}: </span>{dish.name}
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  function renderDayRow(dayIndex: number) {
    const day = week.days[dayIndex];
    const open = openDay === dayIndex;
    return (
      <li key={day.key}>
        <h3>
          <button className="day-row" aria-expanded={open} aria-controls={`day-${dayIndex}`} onClick={() => setOpenDay(open ? null : dayIndex)}>
            <span className="day-name">{day.short} <b>{day.date}</b></span>
            <span className="day-lines">
              {(["lunch", "dinner"] as MealTime[]).map((time) => {
                const [main] = mealDishes(time, dayIndex);
                return (
                  <span key={time}>
                    <i>{time}</i>
                    <span>
                      {main ? main.name : "nothing planned"}
                      {main && (isCookedFresh(plan, { dayIndex, time }) ? <em className="cook">cook</em> : <em>leftovers</em>)}
                    </span>
                  </span>
                );
              })}
            </span>
            <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true"><path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
          </button>
        </h3>
        <div id={`day-${dayIndex}`} hidden={!open}>{open && renderMeals(dayIndex, "h4")}</div>
      </li>
    );
  }

  const comingDays = WEEKDAYS.map((_, index) => index).filter((index) => index > todayIndex);
  const earlierDays = WEEKDAYS.map((_, index) => index).filter((index) => index < todayIndex);

  return (
    <div className="week-screen">
      <header className="week-header">
        <h1>What are we eating?</h1>
        {/* The server may be in another time zone, so the key redraws the date in the visitor's own. */}
        <p key={String(opening)} suppressHydrationWarning>{week.label}</p>
      </header>

      {!hasPlan && opening && <p className="week-opening" role="status">Opening your kitchen…</p>}

      {!hasPlan && !opening && (
        <section className="week-empty">
          <div className="lunchbox holds-3" aria-hidden="true">
            <span className="compartment type-main">a main</span>
            <span className="compartment type-base">rice, noodles or bread</span>
            <span className="compartment type-side">a side</span>
          </div>
          <div>
            {dishMap.size ? (
              <>
                <h2>{dishMap.size === 1 ? "One dish is" : `${dishMap.size} dishes are`} in your kitchen.</h2>
                <p>Mix them into a week now, or add more first for more variety.</p>
                <button className="week-action" onClick={onNewWeek}>Mix my week</button>
                <button className="week-action quiet" onClick={() => onAddDish("main")}>Add another dish</button>
              </>
            ) : (
              <>
                <h2>Your lunchbox is empty.</h2>
                <p>Add a main dish you already cook. Lunches, dinners, leftovers and the grocery list are worked out from there.</p>
                <button className="week-action" onClick={() => onAddDish("main")}>Add my first dish</button>
              </>
            )}
          </div>
        </section>
      )}

      {hasPlan && (
        <div className="week-layout">
          <section className="today-panel" aria-labelledby="today-title">
            <h2 id="today-title">Today, {WEEKDAYS[todayIndex].long}</h2>
            <p className="cooking-today">{describeCooking(plan, todayIndex)}</p>
            {renderMeals(todayIndex, "h3")}
          </section>
          <section className="week-list" aria-label="Other days this week">
            {!!comingDays.length && <><h2>Coming up</h2><ul>{comingDays.map(renderDayRow)}</ul></>}
            {!!earlierDays.length && <><h2>Earlier this week</h2><ul>{earlierDays.map(renderDayRow)}</ul></>}
            <button className="week-action quiet" onClick={onNewWeek}>Mix a new week</button>
          </section>
        </div>
      )}
      <p className="week-saved">{savedMessage}</p>
    </div>
  );
}
