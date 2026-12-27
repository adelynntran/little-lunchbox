"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { AccountSpot, SignInAgain } from "./account";
import { DishFrame, Visitors } from "./doodles";
import {
  carryFridge, countMealsOver, getFridge, keepFoodOf, MEAL_OVER_AT, sayNotCooked, sayNotEaten, takeFromFreezer, takePortion,
  type FoodAction, type FridgeFood,
} from "./fridge";
import { FridgeScreen } from "./fridge-screen";
import { HomeScreenGuide } from "./home-screen";
import { IdeasScreen } from "./ideas-screen";
import {
  buildWeek, composeMeal, formatAmount, getCalendarWeek, getWeekOf, isLead, DISH_TYPES, MEAL_TIMES, TYPE_SYMBOLS,
  type Dish, type DishType, type Ingredient, type KitchenState, type MealSlot, type MealTime, type View, type WeekPlan,
} from "./plan";
import { AddFromCode, AddWays, DishFacts, ShareDish } from "./sharing";
import { useDialog } from "./use-dialog";
import { forgetKitchen, hasUnsavedChanges, useKitchen } from "./use-kitchen";
import { useWords } from "./use-words";
import { WeekScreen, type WeekView } from "./week-screen";
import { nameOf, oneLetterEach, plainLetters, savedFamily } from "./words";

const LEGACY_STARTER_DISH_IDS = new Set([
  "viet-pork", "ginger-salmon", "miso-chicken", "tomato-eggs", "lemon-chicken",
  "rice", "udon", "pasta", "cucumber", "broccoli", "garlic-greens", "squash",
  "yogurt-bowl", "egg-toast", "banana-oats", "pho",
]);

function removeLegacyStarterData(state: KitchenState) {
  const dishes = state.dishes.filter((dish) => !LEGACY_STARTER_DISH_IDS.has(dish.id));
  const planUsesStarterData = MEAL_TIMES.some((time) =>
    state.plan[time].some((meal) => meal.componentIds.some((id) => LEGACY_STARTER_DISH_IDS.has(id))),
  );
  if (dishes.length === state.dishes.length && !planUsesStarterData) return state;

  const seed = state.seed + 1;
  return {
    dishes,
    plan: buildWeek(dishes, seed),
    pantryItems: [],
    checkedItems: [],
    seed,
  };
}

const blankIngredient = (): Ingredient => ({ name: "", amount: 1, unit: "", aisle: "Produce" });

const makeId = (prefix: string) => `${prefix}-${globalThis.crypto.randomUUID()}`;

const blankDish = () => ({
  name: "", type: "main" as DishType, families: "", servings: 2, recipe: "", link: "", ingredients: [blankIngredient()],
});

export default function Home() {
  const t = useWords();
  const [calendarDate, setCalendarDate] = useState(() => new Date());
  const [view, setView] = useState<View>("week");
  const [weekView, setWeekView] = useState<WeekView>("today");
  const { kitchen, update, opened, status, email, conflict, resolveConflict, retry } = useKitchen(removeLegacyStarterData);
  const { dishes, pantryItems, checkedItems, seed } = kitchen;
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | DishType>("all");
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [showAddDish, setShowAddDish] = useState(false);
  const [showHomeGuide, setShowHomeGuide] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [signInLater, setSignInLater] = useState(false);
  const [showPantry, setShowPantry] = useState(false);
  const [toast, setToast] = useState("");
  const [undo, setUndo] = useState<{ run: () => void } | null>(null);
  const [newDish, setNewDish] = useState(blankDish);
  const [editing, setEditing] = useState<Dish | null>(null);

  const thisWeek = getWeekOf(calendarDate);
  const dishMap = useMemo(() => new Map(dishes.map((dish) => [dish.id, dish])), [dishes]);
  const plan = useMemo(
    () => kitchen.plan.weekOf && kitchen.plan.weekOf !== thisWeek
      ? { ...buildWeek([], 0, thisWeek), mixedAt: calendarDate.getTime(), fridge: carryFridge(kitchen.plan, dishMap, calendarDate) }
      : kitchen.plan,
    [kitchen.plan, dishMap, thisWeek, calendarDate],
  );

  const set = <Part extends keyof KitchenState>(part: Part, change: (value: KitchenState[Part]) => KitchenState[Part]) =>
    update((current) => ({ ...current, [part]: change(current[part]) }));

  useEffect(() => {
    let timer = 0;
    const refreshCalendar = () => {
      const now = new Date();
      setCalendarDate(now);
      // Look again when a meal is over, and at midnight.
      const next = [MEAL_OVER_AT.lunch, MEAL_OVER_AT.dinner, 24]
        .map((hour) => new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 1).getTime() - now.getTime())
        .find((wait) => wait > 0);
      window.clearTimeout(timer);
      timer = window.setTimeout(refreshCalendar, next);
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshCalendar();
    };

    refreshCalendar();
    window.addEventListener("focus", refreshCalendar);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refreshCalendar);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => { setToast(""); setUndo(null); }, undo ? 8000 : 2600);
    return () => window.clearTimeout(timer);
  }, [toast, undo]);

  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  const closeDish = () => setSelectedDish(null);
  const closeAddDish = () => { setShowAddDish(false); setEditing(null); setNewDish(blankDish()); };
  const dishDialog = useDialog<HTMLElement>(!!selectedDish, closeDish);
  const addDishDialog = useDialog<HTMLFormElement>(showAddDish, closeAddDish);
  const conflictDialog = useDialog<HTMLElement>(!!conflict, () => undefined);

  const filteredDishes = useMemo(() => {
    const needle = plainLetters(query.trim());
    return dishes.filter((dish) => {
      const matchesType = typeFilter === "all" || dish.type === typeFilter;
      const matchesQuery = !needle || plainLetters(dish.name).includes(needle) || dish.ingredients.some((item) => plainLetters(item.name).includes(needle));
      return matchesType && matchesQuery;
    });
  }, [dishes, query, typeFilter]);

  const groceryItems = useMemo(() => {
    const cookedBatches = new Set<string>();
    const totals = new Map<string, Ingredient>();

    MEAL_TIMES.forEach((time) => {
      plan[time].forEach((meal) => {
        meal.componentIds.forEach((dishId) => {
          const batchId = meal.batchIds[dishId] || `${meal.id}-${dishId}`;
          if (cookedBatches.has(batchId)) return;
          cookedBatches.add(batchId);
          const dish = dishMap.get(dishId);
          dish?.ingredients.forEach((ingredient) => {
            const key = `${ingredient.name.toLowerCase()}|${ingredient.unit.toLowerCase()}`;
            const current = totals.get(key);
            totals.set(key, current ? { ...current, amount: current.amount + ingredient.amount } : { ...ingredient });
          });
        });
      });
    });

    return [...totals.entries()].map(([key, ingredient]) => ({ key, ...ingredient }));
  }, [plan, dishMap]);

  const toBuy = useMemo(() => groceryItems.filter((item) => !pantryItems.includes(item.key)), [groceryItems, pantryItems]);
  const boughtCount = toBuy.filter((item) => checkedItems.includes(item.key)).length;
  const hiddenItems = groceryItems.filter((item) => pantryItems.includes(item.key));
  const groceryGroups = useMemo(() => toBuy.reduce<Record<string, typeof toBuy>>((groups, item) => {
    (groups[item.aisle] ||= []).push(item);
    return groups;
  }, {}), [toBuy]);

  // Reads the saved menu, not this week's, so last week's food is still there on Monday.
  const fridge = useMemo(() => getFridge(kitchen.plan, dishMap, calendarDate), [kitchen.plan, dishMap, calendarDate]);

  function notify(message: string, undoWith?: () => void) {
    setToast(message);
    setUndo(undoWith ? { run: undoWith } : null);
  }

  /** Puts back the menu as it is now, whatever happens to the dishes in the meantime. */
  function menuUndo() {
    const before = { plan: kitchen.plan, seed, checkedItems };
    return () => update((current) => ({ ...current, ...before }));
  }

  function regenerateWeek() {
    if (!dishes.some((dish) => isLead(dish) || dish.type === "breakfast")) {
      notify(t.needMainFirst);
      return;
    }
    const undoMenu = menuUndo();
    const now = new Date();
    update((current) => ({
      ...current,
      seed: current.seed + 1,
      checkedItems: [],
      plan: {
        ...buildWeek(current.dishes, current.seed + 1, thisWeek, countMealsOver(thisWeek, now)),
        mixedAt: now.getTime(),
        fridge: carryFridge(current.plan, dishMap, now),
      },
    }));
    notify(t.weekMixed, undoMenu);
  }

  function regenerateMeal(time: MealTime, dayIndex: number) {
    const choices = dishes.filter(time === "breakfast" ? (dish) => dish.type === "breakfast" : isLead);
    const currentIndex = choices.findIndex((dish) => plan[time][dayIndex]?.componentIds.includes(dish.id));
    const next = choices[(currentIndex + 1) % choices.length];
    if (!next) return;
    if (choices.length === 1 && currentIndex === 0) {
      notify(t.onlyChoice(next.name));
      return;
    }
    const components = time === "breakfast" ? [next] : composeMeal(next, dishes);
    const id = makeId("swap");
    const meal = {
      id,
      componentIds: components.map((dish) => dish.id),
      batchIds: Object.fromEntries(components.map((dish) => [dish.id, `${id}-${dish.id}`])),
      leftover: false,
    };
    const undoMenu = menuUndo();
    set("plan", () => ({ ...plan, [time]: plan[time].map((old, index) => index === dayIndex ? meal : old) }));
    notify(t.mealSwapped(dayIndex, time), undoMenu);
  }

  function takeFood(food: FridgeFood, action: FoodAction) {
    const undoMenu = menuUndo();
    const next = takePortion(kitchen.plan, dishMap, new Date(), food, action);
    set("plan", () => next);
    notify(t.foodDone[action](food.name), undoMenu);
  }

  function thaw(id: string) {
    const undoMenu = menuUndo();
    set("plan", (current) => takeFromFreezer(current, id));
    notify(t.tookOneOut, undoMenu);
  }

  function correctMeal(slot: MealSlot, message: string, correct: (plan: WeekPlan, slot: MealSlot) => WeekPlan) {
    const undoMenu = menuUndo();
    set("plan", (current) => correct(current, slot));
    notify(message, undoMenu);
  }

  function undoLast() {
    undo?.run();
    notify(t.putBackDone);
  }

  function addDish(dish: Dish) {
    set("dishes", (current) => [...current.filter(({ id }) => id !== dish.id), dish]);
    notify(t.inKitchen(dish.name), () => set("dishes", (current) => current.filter(({ id }) => id !== dish.id)));
  }

  /** A friend's dish becomes a copy of its own, and never replaces one that is already here. */
  function addSharedDish(dish: Dish) {
    const free = dish.id && !dishes.some(({ id }) => id === dish.id);
    addDish({ ...dish, id: free ? dish.id : makeId("shared") });
    setShowCode(false);
    closeAddDish();
  }

  async function signOut() {
    await retry();
    if (hasUnsavedChanges()) {
      notify(t.notSavedYet);
      return;
    }
    forgetKitchen();
    // Cloudflare's own address for signing out. It only exists online, where Cloudflare stands in front of the app.
    window.location.assign("/cdn-cgi/access/logout");
  }

  function openAddDish(type: DishType = "main") {
    notify("");
    setNewDish({ ...blankDish(), type });
    setShowAddDish(true);
  }

  function openEditDish(dish: Dish) {
    setNewDish({
      name: dish.name, type: dish.type, families: dish.families.map((family) => nameOf(t.families, family)).join(", "), servings: dish.servings,
      recipe: dish.recipe ?? "", link: dish.link ?? "", ingredients: dish.ingredients,
    });
    setEditing(dish);
    setSelectedDish(null);
    setShowAddDish(true);
  }

  function submitDish(event: FormEvent) {
    event.preventDefault();
    const validIngredients = newDish.ingredients
      .filter((ingredient) => ingredient.name.trim())
      .map((ingredient) => ({ ...ingredient, name: oneLetterEach(ingredient.name), unit: oneLetterEach(ingredient.unit) }));
    if (!newDish.name.trim() || !validIngredients.length) return;
    const dish: Dish = {
      ...(editing && { image: editing.image, source: editing.source }),
      id: editing?.id ?? makeId(newDish.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
      name: oneLetterEach(newDish.name.trim()),
      type: newDish.type,
      families: newDish.families.split(",").map((family) => savedFamily(oneLetterEach(family.trim()))).filter(Boolean),
      servings: Math.max(1, Number(newDish.servings)),
      ingredients: validIngredients,
      recipe: oneLetterEach(newDish.recipe.trim()) || undefined,
      link: newDish.link.trim() || undefined,
      symbol: TYPE_SYMBOLS[newDish.type],
    };
    if (editing) {
      set("dishes", (current) => current.map((old) => old.id === dish.id ? dish : old));
      notify(t.dishSaved(dish.name));
    } else addDish(dish);
    closeAddDish();
  }

  function removeDish(dish: Dish) {
    const before = dishes;
    update((current) => ({
      ...current,
      dishes: current.dishes.filter(({ id }) => id !== dish.id),
      plan: keepFoodOf(current.plan, dishMap, new Date(), dish.id),
    }));
    setSelectedDish(null);
    notify(t.dishRemoved(dish.name), () => set("dishes", () => before));
  }

  function updateIngredient(index: number, key: keyof Ingredient, value: string | number) {
    setNewDish((current) => ({
      ...current,
      ingredients: current.ingredients.map((ingredient, itemIndex) => itemIndex === index ? { ...ingredient, [key]: key === "amount" ? Number(value) : value } : ingredient),
    }));
  }

  const navItems = (["week", "kitchen", "grocery", "leftovers"] as const).map((id) => ({ id, label: t.nav[id] }));
  // An empty kitchen looks like lost food to someone who picked another Google address by mistake.
  const otherAddress = email && status === "synced" && (
    <p className="other-address">
      {t.signedInAs(email)} <button className="text-button" onClick={() => void signOut()}>{t.switchAddress}</button>
    </p>
  );
  const savedMessage = t.saved[status];
  const activeTab = view === "ideas" ? "kitchen" : view;
  const calendarWeek = getCalendarWeek(calendarDate, t);
  const bought = boughtCount / Math.max(toBuy.length, 1);

  return (
    <main className={`site-shell view-${view}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => setView("week")} aria-label={t.home}>
          <i className="lunchbox-mark" />
          <span>little lunchbox</span>
        </button>
        <nav className="main-nav" aria-label={t.mainNavigation}>
          {navItems.map((item) => (
            <button key={item.id} className={`nav-item ${activeTab === item.id ? "active" : ""}`} aria-current={activeTab === item.id ? "page" : undefined} onClick={() => setView(item.id)}>
              <i className={`nav-icon is-${item.id}`} />
              <span>{item.label}</span>
              {item.id === "grocery" && toBuy.length > boughtCount && <small>{toBuy.length - boughtCount}</small>}
            </button>
          ))}
        </nav>
        <AccountSpot email={email} signedOut={status === "signin"} savedMessage={savedMessage} onSignOut={() => void signOut()} className="in-sidebar" />
      </aside>

      <section className="content">
        <Visitors view={view} />
        {view === "week" && (
          <WeekScreen
            calendarDate={calendarDate}
            plan={plan}
            dishMap={dishMap}
            short={fridge.short}
            opening={!opened}
            view={weekView}
            onChangeView={setWeekView}
            onBrowseIdeas={() => setView("ideas")}
            onOpenDish={setSelectedDish}
            onSwapMeal={regenerateMeal}
            onNewWeek={regenerateWeek}
            onAddDish={openAddDish}
            otherAddress={otherAddress}
          />
        )}

        {view === "ideas" && (
          <IdeasScreen dishes={dishes} pantryItems={pantryItems} onAdd={addDish} onProblem={notify} onDone={() => setView("kitchen")} />
        )}

        {view === "kitchen" && (
          <>
            <header className="screen-header">
              <div>
                <h1>{t.nav.kitchen}</h1>
                <p>{t.dishCount(dishes.length)}</p>
              </div>
              <div className="kitchen-actions">
                <button className="button" onClick={() => openAddDish()}>{t.addDish}</button>
                <button className="button is-quiet" onClick={() => setView("ideas")}>{t.browseIdeas}</button>
              </div>
            </header>
            {!!dishes.length && (
              <>
                <input className="search-field" type="search" aria-label={t.search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.search} />
                <div className="chip-row" role="group" aria-label={t.kindOfDish}>
                  {(["all", ...DISH_TYPES] as const).map((type) => (
                    <button key={type} aria-pressed={typeFilter === type} onClick={() => setTypeFilter(type)}>{type === "all" ? t.all : t.types[type]}</button>
                  ))}
                </div>
              </>
            )}
            <div className="dish-grid">
              {filteredDishes.map((dish) => (
                <button className="recipe-card" key={dish.id} onClick={() => setSelectedDish(dish)}>
                  <DishFrame dish={dish} className="card-picture" />
                  <strong>{dish.name}</strong>
                  <span className="card-note">{t.typeAndMakes(t.types[dish.type], dish.servings)}</span>
                </button>
              ))}
            </div>
            {!dishes.length ? (
              <div className="empty-state"><i className="cat" /><h2>{t.kitchenEmpty}</h2><p>{t.kitchenEmptyHelp}</p>{otherAddress}</div>
            ) : !filteredDishes.length && (
              <div className="empty-state"><h2>{t.noMatch}</h2><button className="button is-quiet" onClick={() => { setQuery(""); setTypeFilter("all"); }}>{t.showAll}</button></div>
            )}
          </>
        )}

        {view === "grocery" && (
          <>
            <header className="screen-header">
              <div>
                <h1>{t.nav.grocery}</h1>
                <p suppressHydrationWarning>{calendarWeek.label}</p>
              </div>
            </header>
            {!groceryItems.length ? (
              <div className="empty-state"><i className="cat" /><h2>{t.nothingToBuy}</h2><p>{t.nothingToBuyHelp}</p><button className="button" onClick={() => setView("week")}>{t.goToWeek}</button></div>
            ) : (
              <>
                <div className="grocery-progress">
                  <div className="river" style={{ "--done": bought } as React.CSSProperties} aria-hidden="true"><i className="river-swum" /><i className="trout" /></div>
                  <p>{boughtCount === toBuy.length ? t.allBought : t.inBasket(boughtCount, toBuy.length)}</p>
                </div>
                <div className="grocery-columns">
                  {Object.entries(groceryGroups).map(([aisle, items]) => (
                    <section className="aisle-group" key={aisle}>
                      <h2>{nameOf(t.aisles, aisle)}</h2>
                      {items.map((item) => {
                        const done = checkedItems.includes(item.key);
                        return (
                          <div className={`grocery-item ${done ? "is-done" : ""}`} key={item.key}>
                            <button className="check-button" aria-pressed={done} onClick={() => set("checkedItems", (current) => done ? current.filter((key) => key !== item.key) : [...current, item.key])}>
                              <i className="check-mark" aria-hidden="true" />
                              <span>{item.name}</span>
                              <span className="grocery-amount">{formatAmount(item, t)}</span>
                            </button>
                            <button className="pantry-button" onClick={() => set("pantryItems", (current) => [...current, item.key])} aria-label={t.haveAtHome(item.name)}>{t.haveIt}</button>
                          </div>
                        );
                      })}
                    </section>
                  ))}
                </div>
                <div className="pantry-tray">
                  <button className="text-button" aria-expanded={showPantry} onClick={() => setShowPantry(!showPantry)}>{t.atHome(showPantry, hiddenItems.length)}</button>
                  {showPantry && (hiddenItems.length
                    ? <ul>{hiddenItems.map((item) => <li key={item.key}>{item.name}<button className="text-button" aria-label={t.backOnList(item.name)} onClick={() => set("pantryItems", (items) => items.filter((key) => key !== item.key))}>{t.putBack}</button></li>)}</ul>
                    : <p>{t.atHomeHelp}</p>)}
                </div>
              </>
            )}
          </>
        )}

        {view === "leftovers" && (
          <FridgeScreen
            fridge={fridge}
            now={calendarDate}
            onTake={takeFood}
            onTakeFromFreezer={thaw}
            onNotEaten={(slot) => correctMeal(slot, t.backInFridge, sayNotEaten)}
            onNotCooked={(slot) => correctMeal(slot, t.outOfWeek, sayNotCooked)}
            onOpenWeek={() => setView("week")}
          />
        )}
        <AccountSpot email={email} signedOut={status === "signin"} savedMessage={savedMessage} onSignOut={() => void signOut()} className="on-page" />
        <button className="text-button home-offer" onClick={() => setShowHomeGuide(true)}>{t.homeScreen}</button>
      </section>

      {selectedDish && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label={t.closeDish} onClick={() => setSelectedDish(null)} />
          <section ref={dishDialog} className="dish-detail" role="dialog" aria-modal="true" aria-label={selectedDish.name}>
            <button className="modal-close" onClick={() => setSelectedDish(null)} aria-label={t.close} />
            <DishFacts dish={selectedDish} />
            <ShareDish key={selectedDish.id} dish={selectedDish} />
            <div className="detail-actions">
              <button className="button is-quiet" onClick={() => openEditDish(selectedDish)}>{t.edit}</button>
              <button className="text-button" onClick={() => removeDish(selectedDish)}>{t.removeFromKitchen}</button>
            </div>
          </section>
        </div>
      )}

      {showAddDish && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label={t.closeForm} onClick={closeAddDish} />
          <form ref={addDishDialog} role="dialog" aria-modal="true" aria-label={editing ? t.editDish : t.addDish} className="add-dish-modal" onSubmit={submitDish}>
            <button type="button" className="modal-close" onClick={closeAddDish} aria-label={t.close} />
            <h2>{editing ? t.editDish : t.addDish}</h2>
            {!editing && <AddWays way="write" onChange={() => { setShowAddDish(false); setShowCode(true); }} />}
            <div className="form-grid two">
              <label><span>{t.dishName}</span><input required value={newDish.name} onChange={(event) => setNewDish({ ...newDish, name: event.target.value })} placeholder={t.dishNameExample} /></label>
              <label><span>{t.type}</span><select value={newDish.type} onChange={(event) => setNewDish({ ...newDish, type: event.target.value as DishType })}>{DISH_TYPES.map((type) => <option value={type} key={type}>{t.types[type]}</option>)}</select></label>
              <label><span>{t.pairing}</span><input required value={newDish.families} onChange={(event) => setNewDish({ ...newDish, families: event.target.value })} placeholder={t.pairingExample} /><small>{t.pairingHelp}</small></label>
              <label><span>{t.servings}</span><input type="number" min="1" max="8" required value={newDish.servings} onChange={(event) => setNewDish({ ...newDish, servings: Number(event.target.value) })} /></label>
            </div>
            <div className="ingredient-editor">
              <div className="editor-heading"><h3>{t.ingredients}</h3><button type="button" onClick={() => setNewDish((current) => ({ ...current, ingredients: [...current.ingredients, blankIngredient()] }))} className="text-button">{t.addAnother}</button></div>
              {newDish.ingredients.map((ingredient, index) => (
                <div className="ingredient-row" key={index}>
                  <input aria-label={t.ingredientName} required value={ingredient.name} onChange={(event) => updateIngredient(index, "name", event.target.value)} placeholder={t.ingredient} />
                  <input aria-label={t.amount} type="number" min="0" step="any" required value={ingredient.amount} onChange={(event) => updateIngredient(index, "amount", event.target.value)} />
                  <input aria-label={t.unit} value={ingredient.unit} onChange={(event) => updateIngredient(index, "unit", event.target.value)} placeholder={t.unit} />
                  <select aria-label={t.aisle} value={ingredient.aisle} onChange={(event) => updateIngredient(index, "aisle", event.target.value)}>
                    {["Produce", "Meat & seafood", "Dairy & eggs", "Pantry", "Bakery", "Frozen", "Other"].map((aisle) => <option key={aisle} value={aisle}>{nameOf(t.aisles, aisle)}</option>)}
                  </select>
                  {newDish.ingredients.length > 1 && <button type="button" className="remove-ingredient" onClick={() => setNewDish((current) => ({ ...current, ingredients: current.ingredients.filter((_, itemIndex) => itemIndex !== index) }))} aria-label={t.removeIngredient}>×</button>}
                </div>
              ))}
            </div>
            <div className="form-grid two">
              <label><span>{t.recipeNote} <i>{t.optional}</i></span><textarea value={newDish.recipe} onChange={(event) => setNewDish({ ...newDish, recipe: event.target.value })} placeholder={t.recipeNoteExample} /></label>
              <label><span>{t.recipeLink} <i>{t.optional}</i></span><input type="url" value={newDish.link} onChange={(event) => setNewDish({ ...newDish, link: event.target.value })} placeholder="https://..." /></label>
            </div>
            <button className="button form-submit" type="submit">{editing ? t.saveChanges : t.putInKitchen}</button>
          </form>
        </div>
      )}

      {showHomeGuide && <HomeScreenGuide onClose={() => setShowHomeGuide(false)} />}

      {showCode && <AddFromCode dishes={dishes} onAdd={addSharedDish} onWrite={() => { setShowCode(false); setShowAddDish(true); }} onClose={() => { setShowCode(false); closeAddDish(); }} />}

      {/* Waits for an open window to close, so nothing half typed is lost. */}
      {status === "signin" && !signInLater && !showAddDish && !selectedDish && !showCode && !showHomeGuide && (
        <SignInAgain unsaved={hasUnsavedChanges()} onLater={() => setSignInLater(true)} />
      )}

      {conflict && (
        <div className="modal-backdrop">
          <section ref={conflictDialog} className="dish-detail week-choice" role="dialog" aria-modal="true" aria-label={t.twoKitchens}>
            <h2>{t.twoKitchens}</h2>
            <p>{t.twoKitchensWhy(conflict.device.dishes.length, conflict.saved.dishes.length)}</p>
            <button className="button" onClick={() => resolveConflict("both")}>{t.keepBoth}</button>
            <button className="button is-quiet" onClick={() => resolveConflict("saved")}>{t.useOnline}</button>
            <button className="button is-quiet" onClick={() => resolveConflict("device")}>{t.useDevice}</button>
          </section>
        </div>
      )}

      {status === "offline" && opened && !dishes.length && (
        <div className="offline-notice" role="alert">
          <p>{t.couldNotOpen}</p>
          <button className="button" onClick={() => void retry()}>{t.tryAgain}</button>
        </div>
      )}

      <div role="status">
        {toast && <div className="toast">{toast}{undo && <button onClick={undoLast}>{t.undo}</button>}</div>}
      </div>
    </main>
  );
}
