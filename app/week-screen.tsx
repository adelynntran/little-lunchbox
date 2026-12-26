import { useState } from "react";
import { DishArt, DishPicture } from "./doodles";
import { Paint } from "./paint";
import { useDialog } from "./use-dialog";
import {
  describeCooking, describeSlots, getBatchSlots, getCalendarWeek, isCookedFresh, MEAL_TIMES, TYPE_LABELS, WEEKDAYS,
  type Dish, type DishType, type MealTime, type MealSlot, type WeekPlan,
} from "./plan";

export type WeekView = "today" | "calendar";

type WeekScreenProps = {
  view: WeekView;
  onChangeView: (view: WeekView) => void;
  onBrowseIdeas: () => void;
  calendarDate: Date;
  plan: WeekPlan;
  dishMap: Map<string, Dish>;
  /** Planned leftovers that are already gone, as "dinner-5". */
  short: Set<string>;
  opening: boolean;
  savedMessage: string;
  onOpenDish: (dish: Dish) => void;
  onSwapMeal: (time: MealTime, dayIndex: number) => void;
  onNewWeek: () => void;
  onAddDish: (type: DishType) => void;
};

export function WeekScreen({
  view, onChangeView, onBrowseIdeas, calendarDate, plan, dishMap, short, opening, savedMessage, onOpenDish, onSwapMeal, onNewWeek, onAddDish,
}: WeekScreenProps) {
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [openMeal, setOpenMeal] = useState<MealSlot | null>(null);
  const mealDialog = useDialog<HTMLElement>(!!openMeal, () => setOpenMeal(null));
  const week = getCalendarWeek(calendarDate);
  const todayIndex = week.days.findIndex((day) => day.key === week.todayKey);
  const hasPlan = MEAL_TIMES.some((time) => plan[time].some((meal) => meal.componentIds.some((id) => dishMap.has(id))));

  const mealDishes = (time: MealTime, dayIndex: number) =>
    (plan[time][dayIndex]?.componentIds ?? []).flatMap((id) => dishMap.get(id) ?? []);

  function renderMeal(slot: MealSlot, Heading: "h2" | "h3" | "h4") {
    const { dayIndex, time } = slot;
    const dishes = mealDishes(time, dayIndex);
    const name = `${WEEKDAYS[dayIndex].long} ${time}`;
    const title = Heading === "h2" ? name : time;

    if (!dishes.length) {
      const type = time === "breakfast" ? "breakfast" : "main";
      return (
        <section className="meal" key={time} aria-label={name}>
          <div className="meal-head"><Heading>{title}</Heading></div>
          <button className="meal-missing" onClick={() => { setOpenMeal(null); onAddDish(type); }}>
            Nothing planned. Add a {TYPE_LABELS[type]}
          </button>
        </section>
      );
    }

    const fresh = isCookedFresh(plan, slot);
    const gone = short.has(`${time}-${dayIndex}`);
    const batch = getBatchSlots(plan, slot);
    const later = describeSlots(batch.slice(1));
    return (
      <section className={`meal ${fresh ? "" : "is-leftovers"}`} key={time} aria-label={name}>
        <div className="meal-head">
          <Heading>{title}</Heading>
          <p>
            <strong>{fresh ? (time === "breakfast" ? "Make" : "Cook") : gone ? "None left" : "Leftovers"}</strong>
            {gone && ", swap it for something else"}
            {!fresh && !gone && ` from ${describeSlots([batch[0]])}`}
            {fresh && later && `, enough for ${later}`}
          </p>
          <button className="swap" onClick={() => { setOpenMeal(null); onSwapMeal(time, dayIndex); }} aria-label={`Swap ${name}`}>Swap</button>
        </div>
        <div className={`lunchbox holds-${dishes.length}`}>
          {dishes.map((dish) => (
            <button className="compartment painted" key={dish.id} onClick={() => { setOpenMeal(null); onOpenDish(dish); }}>
              <Paint type={dish.type} name={dish.name} />
              <DishPicture dish={dish} size="medium" />
              <span><span className="sr-only">{TYPE_LABELS[dish.type]}: </span>{dish.name}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  const renderMeals = (dayIndex: number, Heading: "h3" | "h4") => (
    <div className="day-meals">{MEAL_TIMES.map((time) => renderMeal({ dayIndex, time }, Heading))}</div>
  );

  function renderCalendar() {
    return (
      <section className="calendar" aria-label="Weekly calendar">
        <div className="calendar-times" aria-hidden="true">{MEAL_TIMES.map((time) => <span key={time}>{time}</span>)}</div>
        <ol>
          {week.days.map((day, dayIndex) => (
            <li key={day.key} className={dayIndex === todayIndex ? "is-today" : ""}>
              <h2>{day.short} <b>{day.date}</b>{dayIndex === todayIndex && <span className="sr-only"> (today)</span>}</h2>
              {MEAL_TIMES.map((time) => {
                const [lead] = mealDishes(time, dayIndex);
                const fresh = isCookedFresh(plan, { dayIndex, time });
                const state = fresh ? (time === "breakfast" ? "make" : "cook") : short.has(`${time}-${dayIndex}`) ? "none left" : "leftovers";
                return (
                  <button
                    key={time}
                    className={`calendar-meal painted ${lead ? fresh ? "" : "is-leftovers" : "is-missing"}`}
                    aria-label={`${day.long} ${time}: ${lead ? `${lead.name}, ${state}` : "nothing planned"}`}
                    onClick={() => setOpenMeal({ dayIndex, time })}
                  >
                    {lead && fresh && <><Paint type={lead.type} name={lead.name} /><DishPicture dish={lead} size="medium" /></>}
                    <span>{lead ? lead.name : "Add"}</span>
                    {lead && time !== "breakfast" && <small>{state}</small>}
                  </button>
                );
              })}
            </li>
          ))}
        </ol>
        <button className="button is-quiet" onClick={onNewWeek}>Mix a new week</button>
      </section>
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
                      {main && (isCookedFresh(plan, { dayIndex, time }) ? <em className="cook">cook</em> : <em>{short.has(`${time}-${dayIndex}`) ? "none left" : "leftovers"}</em>)}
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

  const goneToday = MEAL_TIMES.filter((time) => short.has(`${time}-${todayIndex}`));
  const comingDays = WEEKDAYS.map((_, index) => index).filter((index) => index > todayIndex);
  const earlierDays = WEEKDAYS.map((_, index) => index).filter((index) => index < todayIndex);

  return (
    <div className="week-screen">
      <header className="screen-header">
        <div>
          <h1>What are we eating?</h1>
          {/* The server may be in another time zone, so the key redraws the date in the visitor's own. */}
          <p key={String(opening)} suppressHydrationWarning>{week.label}</p>
        </div>
        {hasPlan && (
          <div className="view-switch" role="group" aria-label="Show">
            <button aria-pressed={view === "today"} onClick={() => onChangeView("today")}>Today</button>
            <button aria-pressed={view === "calendar"} onClick={() => onChangeView("calendar")}>Calendar</button>
          </div>
        )}
      </header>

      {!hasPlan && opening && <p className="week-opening" role="status">Opening your kitchen…</p>}

      {!hasPlan && !opening && (
        <section className="week-empty">
          <div className="lunchbox holds-3" aria-hidden="true">
            <span className="compartment painted"><Paint type="main" /><DishArt type="main" />a main</span>
            <span className="compartment painted"><Paint type="base" /><DishArt type="base" />rice or noodles</span>
            <span className="compartment painted"><Paint type="side" /><DishArt type="side" />a side</span>
          </div>
          <div>
            {dishMap.size ? (
              <>
                <h2>{dishMap.size === 1 ? "One dish is" : `${dishMap.size} dishes are`} in your kitchen.</h2>
                <p>Mix them into a week now, or add more first for more variety.</p>
                <button className="button" onClick={onNewWeek}>Mix my week</button>
                <button className="button is-quiet" onClick={onBrowseIdeas}>Browse recipe ideas</button>
              </>
            ) : (
              <>
                <h2>Your lunchbox is empty.</h2>
                <p>Pick a few dishes you like, or add your own. Lunches, dinners, leftovers and the grocery list are worked out from there.</p>
                <button className="button" onClick={onBrowseIdeas}>Browse recipe ideas</button>
                <button className="button is-quiet" onClick={() => onAddDish("main")}>Add my own dish</button>
              </>
            )}
          </div>
        </section>
      )}

      {hasPlan && view === "calendar" && renderCalendar()}
      {hasPlan && view === "today" && (
        <div className="week-layout">
          <section className="today-panel" aria-labelledby="today-title">
            <h2 id="today-title">Today, {WEEKDAYS[todayIndex].long}</h2>
            <p className="cooking-today">{goneToday.length ? `No food left for ${goneToday.join(" and ")}. Swap ${goneToday.length > 1 ? "them" : "it"} for something else.` : describeCooking(plan, todayIndex)}</p>
            {renderMeals(todayIndex, "h3")}
          </section>
          <section className="week-list" aria-label="Other days this week">
            {!!comingDays.length && <><h2>Coming up</h2><ul>{comingDays.map(renderDayRow)}</ul></>}
            {!!earlierDays.length && <><h2>Earlier this week</h2><ul>{earlierDays.map(renderDayRow)}</ul></>}
            <button className="button is-quiet" onClick={onNewWeek}>Mix a new week</button>
          </section>
        </div>
      )}
      {openMeal && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label="Close meal" onClick={() => setOpenMeal(null)} />
          <section ref={mealDialog} className="meal-dialog" role="dialog" aria-modal="true" aria-label={`${WEEKDAYS[openMeal.dayIndex].long} ${openMeal.time}`}>
            {renderMeal(openMeal, "h2")}
            <button className="button is-quiet" onClick={() => setOpenMeal(null)}>Close</button>
          </section>
        </div>
      )}
      <p className="week-saved">{savedMessage}</p>
    </div>
  );
}
