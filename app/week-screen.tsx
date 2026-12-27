import { useState } from "react";
import { DishArt, DishPicture, washOf } from "./doodles";
import { useDialog } from "./use-dialog";
import {
  describeCooking, getBatchSlots, getCalendarWeek, isCookedFresh, MEAL_TIMES,
  type Dish, type DishType, type MealTime, type MealSlot, type WeekPlan,
} from "./plan";
import { useWords } from "./use-words";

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
  onOpenDish: (dish: Dish) => void;
  onSwapMeal: (time: MealTime, dayIndex: number) => void;
  onNewWeek: () => void;
  onAddDish: (type: DishType) => void;
  otherAddress: React.ReactNode;
};

export function WeekScreen({
  view, onChangeView, onBrowseIdeas, calendarDate, plan, dishMap, short, opening, onOpenDish, onSwapMeal, onNewWeek, onAddDish, otherAddress,
}: WeekScreenProps) {
  const t = useWords();
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [openMeal, setOpenMeal] = useState<MealSlot | null>(null);
  const mealDialog = useDialog<HTMLElement>(!!openMeal, () => setOpenMeal(null));
  const week = getCalendarWeek(calendarDate, t);
  const todayIndex = week.days.findIndex((day) => day.key === week.todayKey);
  const hasPlan = MEAL_TIMES.some((time) => plan[time].some((meal) => meal.componentIds.some((id) => dishMap.has(id))));

  const mealDishes = (time: MealTime, dayIndex: number) =>
    (plan[time][dayIndex]?.componentIds ?? []).flatMap((id) => dishMap.get(id) ?? []);

  function renderMeal(slot: MealSlot, Heading: "h2" | "h3" | "h4") {
    const { dayIndex, time } = slot;
    const dishes = mealDishes(time, dayIndex);
    const name = t.mealOn(dayIndex, time);
    const title = Heading === "h2" ? name : t.times[time];

    if (!dishes.length) {
      const type = time === "breakfast" ? "breakfast" : "main";
      return (
        <section className="meal" key={time} aria-label={name}>
          <div className="meal-head"><Heading>{title}</Heading></div>
          <button className="meal-missing" onClick={() => { setOpenMeal(null); onAddDish(type); }}>
            {t.addMissing[type]}
          </button>
        </section>
      );
    }

    const fresh = isCookedFresh(plan, slot);
    const gone = short.has(`${time}-${dayIndex}`);
    const batch = getBatchSlots(plan, slot);
    const later = t.slots(batch.slice(1));
    return (
      <section className={`meal ${fresh ? "" : "is-leftovers"}`} key={time} aria-label={name}>
        <div className="meal-head">
          <Heading>{title}</Heading>
          <p>
            <strong>{fresh ? (time === "breakfast" ? t.make : t.cook) : gone ? t.noneLeft : t.leftovers}</strong>
            {gone && t.swapForElse}
            {!fresh && !gone && t.leftoversFrom(t.slots([batch[0]]))}
            {fresh && later && t.enoughFor(later)}
          </p>
          <button className="swap" onClick={() => { setOpenMeal(null); onSwapMeal(time, dayIndex); }} aria-label={t.swapMeal(name)}>{t.swap}</button>
        </div>
        <div className={`lunchbox holds-${dishes.length}`}>
          {dishes.map((dish) => (
            <button className={`compartment ${washOf(dish)}`} key={dish.id} onClick={() => { setOpenMeal(null); onOpenDish(dish); }}>
              <DishPicture dish={dish} size="medium" />
              <span><span className="sr-only">{t.types[dish.type]}: </span>{dish.name}</span>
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
      <section className="calendar" aria-label={t.weeklyCalendar}>
        <div className="calendar-times" aria-hidden="true">{MEAL_TIMES.map((time) => <span key={time}>{t.shortTimes[time]}</span>)}</div>
        <ol>
          {week.days.map((day, dayIndex) => (
            <li key={day.key} className={dayIndex === todayIndex ? "is-today" : ""}>
              <h2>{day.short} <b>{day.date}</b>{dayIndex === todayIndex && <span className="sr-only"> {t.todayMark}</span>}</h2>
              {MEAL_TIMES.map((time) => {
                const [lead] = mealDishes(time, dayIndex);
                const fresh = isCookedFresh(plan, { dayIndex, time });
                const state = fresh ? (time === "breakfast" ? t.makeSmall : t.cookSmall) : short.has(`${time}-${dayIndex}`) ? t.noneLeftSmall : t.leftoversSmall;
                return (
                  <button
                    key={time}
                    className={`calendar-meal ${lead ? fresh ? washOf(lead) : "is-leftovers" : "is-missing"}`}
                    aria-label={`${t.mealOn(dayIndex, time)}: ${lead ? `${lead.name}, ${state}` : t.nothingPlanned}`}
                    onClick={() => setOpenMeal({ dayIndex, time })}
                  >
                    {lead && fresh && <DishPicture dish={lead} size="medium" />}
                    <span>{lead ? lead.name : t.add}</span>
                    {lead && time !== "breakfast" && <small>{state}</small>}
                  </button>
                );
              })}
            </li>
          ))}
        </ol>
        <button className="button is-quiet" onClick={onNewWeek}>{t.mixNewWeek}</button>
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
                    <i>{t.shortTimes[time]}</i>
                    <span>
                      {main ? main.name : t.nothingPlanned}
                      {main && " "}
                      {main && (isCookedFresh(plan, { dayIndex, time }) ? <em className="cook">{t.cookSmall}</em> : <em>{short.has(`${time}-${dayIndex}`) ? t.noneLeftSmall : t.leftoversSmall}</em>)}
                    </span>
                  </span>
                );
              })}
            </span>
            <i className="chevron" aria-hidden="true" />
          </button>
        </h3>
        <div id={`day-${dayIndex}`} hidden={!open}>{open && renderMeals(dayIndex, "h4")}</div>
      </li>
    );
  }

  const goneToday = MEAL_TIMES.filter((time) => short.has(`${time}-${todayIndex}`));
  const comingDays = week.days.map((_, index) => index).filter((index) => index > todayIndex);
  const earlierDays = week.days.map((_, index) => index).filter((index) => index < todayIndex);

  return (
    <div className="week-screen">
      <header className="screen-header">
        <div>
          <h1>{t.whatToEat}</h1>
          {/* The server may be in another time zone, so the key redraws the date in the visitor's own. */}
          <p key={String(opening)} suppressHydrationWarning>{week.label}</p>
        </div>
        {hasPlan && (
          <div className="view-switch" role="group" aria-label={t.show}>
            <button aria-pressed={view === "today"} onClick={() => onChangeView("today")}>{t.today}</button>
            <button aria-pressed={view === "calendar"} onClick={() => onChangeView("calendar")}>{t.calendar}</button>
          </div>
        )}
      </header>

      {!hasPlan && opening && <p className="week-opening" role="status">{t.saved.loading}</p>}

      {!hasPlan && !opening && (
        <section className="week-empty">
          <div className="lunchbox holds-3" aria-hidden="true">
            <span className={`compartment ${washOf({ type: "main" })}`}><DishArt type="main" />{t.aMain}</span>
            <span className={`compartment ${washOf({ type: "base" })}`}><DishArt type="base" />{t.aBase}</span>
            <span className={`compartment ${washOf({ type: "side" })}`}><DishArt type="side" />{t.aSide}</span>
          </div>
          <div>
            {dishMap.size ? (
              <>
                <h2>{t.dishesReady(dishMap.size)}</h2>
                <p>{t.mixThem}</p>
                <button className="button" onClick={onNewWeek}>{t.mixMyWeek}</button>
                <button className="button is-quiet" onClick={onBrowseIdeas}>{t.browseIdeas}</button>
              </>
            ) : (
              <>
                <h2>{t.lunchboxEmpty}</h2>
                <p>{t.lunchboxEmptyHelp}</p>
                <button className="button" onClick={onBrowseIdeas}>{t.browseIdeas}</button>
                <button className="button is-quiet" onClick={() => onAddDish("main")}>{t.addMyOwn}</button>
                {otherAddress}
              </>
            )}
          </div>
        </section>
      )}

      {hasPlan && view === "calendar" && renderCalendar()}
      {hasPlan && view === "today" && (
        <div className="week-layout">
          <section className="today-panel" aria-labelledby="today-title">
            <h2 id="today-title">{t.todayIs(todayIndex)}</h2>
            <p className="cooking-today">{goneToday.length ? t.foodGone(goneToday) : describeCooking(plan, todayIndex, t)}</p>
            {renderMeals(todayIndex, "h3")}
          </section>
          <section className="week-list" aria-label={t.otherDays}>
            {!!comingDays.length && <><h2>{t.comingUp}</h2><ul>{comingDays.map(renderDayRow)}</ul></>}
            {!!earlierDays.length && <><h2>{t.earlier}</h2><ul>{earlierDays.map(renderDayRow)}</ul></>}
            <button className="button is-quiet" onClick={onNewWeek}>{t.mixNewWeek}</button>
          </section>
        </div>
      )}
      {openMeal && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label={t.closeMeal} onClick={() => setOpenMeal(null)} />
          <section ref={mealDialog} className="meal-dialog" role="dialog" aria-modal="true" aria-label={t.mealOn(openMeal.dayIndex, openMeal.time)}>
            {renderMeal(openMeal, "h2")}
            <button className="button is-quiet" onClick={() => setOpenMeal(null)}>{t.close}</button>
          </section>
        </div>
      )}
    </div>
  );
}
