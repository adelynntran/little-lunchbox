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
  buildWeek, composeMeal, formatAmount, getCalendarWeek, getWeekOf, isLead, MEAL_TIMES, TYPE_LABELS, TYPE_SYMBOLS, WEEKDAYS,
  type Dish, type DishType, type Ingredient, type KitchenState, type MealSlot, type MealTime, type View, type WeekPlan,
} from "./plan";
import { AddFromCode, AddWays, DishFacts, ShareDish } from "./sharing";
import { useDialog } from "./use-dialog";
import { forgetKitchen, hasUnsavedChanges, useKitchen } from "./use-kitchen";
import { WeekScreen, type WeekView } from "./week-screen";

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
    const needle = query.trim().toLowerCase();
    return dishes.filter((dish) => {
      const matchesType = typeFilter === "all" || dish.type === typeFilter;
      const matchesQuery = !needle || dish.name.toLowerCase().includes(needle) || dish.ingredients.some((item) => item.name.toLowerCase().includes(needle));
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
      notify("Add a main dish, a complete meal or a breakfast first.");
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
    notify("New week mixed.", undoMenu);
  }

  function regenerateMeal(time: MealTime, dayIndex: number) {
    const choices = dishes.filter(time === "breakfast" ? (dish) => dish.type === "breakfast" : isLead);
    const currentIndex = choices.findIndex((dish) => plan[time][dayIndex]?.componentIds.includes(dish.id));
    const next = choices[(currentIndex + 1) % choices.length];
    if (!next) return;
    if (choices.length === 1 && currentIndex === 0) {
      notify(`${next.name} is your only choice here. Add another dish to swap.`);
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
    notify(`${WEEKDAYS[dayIndex].long} ${time} swapped.`, undoMenu);
  }

  function takeFood(food: FridgeFood, action: FoodAction) {
    const undoMenu = menuUndo();
    const next = takePortion(kitchen.plan, dishMap, new Date(), food, action);
    set("plan", () => next);
    notify({ ate: `Ate 1 ${food.name}.`, froze: `1 ${food.name} is in the freezer.`, threw: `Threw out 1 ${food.name}.` }[action], undoMenu);
  }

  function thaw(id: string) {
    const undoMenu = menuUndo();
    set("plan", (current) => takeFromFreezer(current, id));
    notify("Took 1 out of the freezer.", undoMenu);
  }

  function correctMeal(slot: MealSlot, message: string, correct: (plan: WeekPlan, slot: MealSlot) => WeekPlan) {
    const undoMenu = menuUndo();
    set("plan", (current) => correct(current, slot));
    notify(message, undoMenu);
  }

  function undoLast() {
    undo?.run();
    notify("Put back.");
  }

  function addDish(dish: Dish) {
    set("dishes", (current) => [...current.filter(({ id }) => id !== dish.id), dish]);
    notify(`${dish.name} is in your kitchen.`, () => set("dishes", (current) => current.filter(({ id }) => id !== dish.id)));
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
      notify("Your last changes are not saved online yet. Try again in a moment.");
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
      name: dish.name, type: dish.type, families: dish.families.join(", "), servings: dish.servings,
      recipe: dish.recipe ?? "", link: dish.link ?? "", ingredients: dish.ingredients,
    });
    setEditing(dish);
    setSelectedDish(null);
    setShowAddDish(true);
  }

  function submitDish(event: FormEvent) {
    event.preventDefault();
    const validIngredients = newDish.ingredients.filter((ingredient) => ingredient.name.trim());
    if (!newDish.name.trim() || !validIngredients.length) return;
    const dish: Dish = {
      ...(editing && { image: editing.image, source: editing.source }),
      id: editing?.id ?? makeId(newDish.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
      name: newDish.name.trim(),
      type: newDish.type,
      families: newDish.families.split(",").map((family) => family.trim()).filter(Boolean),
      servings: Math.max(1, Number(newDish.servings)),
      ingredients: validIngredients,
      recipe: newDish.recipe.trim() || undefined,
      link: newDish.link.trim() || undefined,
      symbol: TYPE_SYMBOLS[newDish.type],
    };
    if (editing) {
      set("dishes", (current) => current.map((old) => old.id === dish.id ? dish : old));
      notify(`${dish.name} saved.`);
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
    notify(`${dish.name} removed.`, () => set("dishes", () => before));
  }

  function updateIngredient(index: number, key: keyof Ingredient, value: string | number) {
    setNewDish((current) => ({
      ...current,
      ingredients: current.ingredients.map((ingredient, itemIndex) => itemIndex === index ? { ...ingredient, [key]: key === "amount" ? Number(value) : value } : ingredient),
    }));
  }

  const navItems: { id: View; label: string }[] = [
    { id: "week", label: "This week" },
    { id: "kitchen", label: "My kitchen" },
    { id: "grocery", label: "Grocery list" },
    { id: "leftovers", label: "Leftovers" },
  ];
  // An empty kitchen looks like lost food to someone who picked another Google address by mistake.
  const otherAddress = email && status === "synced" && (
    <p className="other-address">
      You’re signed in as {email}. Used another address before? <button className="text-button" onClick={() => void signOut()}>Sign out and switch</button>
    </p>
  );
  const savedMessage = {
    loading: "Opening your kitchen…",
    saving: "Saving…",
    synced: "Saved across devices",
    local: "Saved on this device",
    offline: "Offline, saved on this device",
    signin: "Signed out, saved on this device",
  }[status];
  const activeTab = view === "ideas" ? "kitchen" : view;
  const calendarWeek = getCalendarWeek(calendarDate);
  const bought = boughtCount / Math.max(toBuy.length, 1);

  return (
    <main className={`site-shell view-${view}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => setView("week")} aria-label="Little Lunchbox home">
          <i className="lunchbox-mark" />
          <span>little lunchbox</span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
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
                <h1>My kitchen</h1>
                <p>{dishes.length === 1 ? "1 dish" : `${dishes.length || "No"} dishes`} to mix your weeks from.</p>
              </div>
              <div className="kitchen-actions">
                <button className="button" onClick={() => openAddDish()}>Add a dish</button>
                <button className="button is-quiet" onClick={() => setView("ideas")}>Browse recipe ideas</button>
              </div>
            </header>
            {!!dishes.length && (
              <>
                <input className="search-field" type="search" aria-label="Search dishes or ingredients" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dishes or ingredients" />
                <div className="chip-row" role="group" aria-label="Kind of dish">
                  {(["all", "main", "base", "side", "breakfast", "complete"] as const).map((type) => (
                    <button key={type} aria-pressed={typeFilter === type} onClick={() => setTypeFilter(type)}>{type === "all" ? "all" : TYPE_LABELS[type]}</button>
                  ))}
                </div>
              </>
            )}
            <div className="dish-grid">
              {filteredDishes.map((dish) => (
                <button className="recipe-card" key={dish.id} onClick={() => setSelectedDish(dish)}>
                  <DishFrame dish={dish} className="card-picture" />
                  <strong>{dish.name}</strong>
                  <span className="card-note">{TYPE_LABELS[dish.type]}, makes {dish.servings}</span>
                </button>
              ))}
            </div>
            {!dishes.length ? (
              <div className="empty-state"><i className="cat" /><h2>Nothing in here yet.</h2><p>Add a dish you already cook, or pick one from the recipe ideas.</p>{otherAddress}</div>
            ) : !filteredDishes.length && (
              <div className="empty-state"><h2>No dish like that.</h2><button className="button is-quiet" onClick={() => { setQuery(""); setTypeFilter("all"); }}>Show all dishes</button></div>
            )}
          </>
        )}

        {view === "grocery" && (
          <>
            <header className="screen-header">
              <div>
                <h1>Grocery list</h1>
                <p suppressHydrationWarning>{calendarWeek.label}</p>
              </div>
            </header>
            {!groceryItems.length ? (
              <div className="empty-state"><i className="cat" /><h2>Nothing to shop for yet.</h2><p>Mix a week and everything you need will be listed here.</p><button className="button" onClick={() => setView("week")}>Go to this week</button></div>
            ) : (
              <>
                <div className="grocery-progress">
                  <div className="river" style={{ "--done": bought } as React.CSSProperties} aria-hidden="true"><i className="river-swum" /><i className="trout" /></div>
                  <p>{boughtCount === toBuy.length ? "All done. Time to cook!" : `${boughtCount} of ${toBuy.length} in the basket`}</p>
                </div>
                <div className="grocery-columns">
                  {Object.entries(groceryGroups).map(([aisle, items]) => (
                    <section className="aisle-group" key={aisle}>
                      <h2>{aisle}</h2>
                      {items.map((item) => {
                        const done = checkedItems.includes(item.key);
                        return (
                          <div className={`grocery-item ${done ? "is-done" : ""}`} key={item.key}>
                            <button className="check-button" aria-pressed={done} onClick={() => set("checkedItems", (current) => done ? current.filter((key) => key !== item.key) : [...current, item.key])}>
                              <i className="check-mark" aria-hidden="true" />
                              <span>{item.name}</span>
                              <span className="grocery-amount">{formatAmount(item)}</span>
                            </button>
                            <button className="pantry-button" onClick={() => set("pantryItems", (current) => [...current, item.key])} aria-label={`I have ${item.name} at home`}>have it</button>
                          </div>
                        );
                      })}
                    </section>
                  ))}
                </div>
                <div className="pantry-tray">
                  <button className="text-button" aria-expanded={showPantry} onClick={() => setShowPantry(!showPantry)}>{showPantry ? "Hide" : "Show"} what you have at home ({hiddenItems.length})</button>
                  {showPantry && (hiddenItems.length
                    ? <ul>{hiddenItems.map((item) => <li key={item.key}>{item.name}<button className="text-button" aria-label={`Put ${item.name} back on the list`} onClick={() => set("pantryItems", (items) => items.filter((key) => key !== item.key))}>Put back</button></li>)}</ul>
                    : <p>Press “have it” beside anything you don’t need to buy, and it moves here.</p>)}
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
            onNotEaten={(slot) => correctMeal(slot, "Back in the fridge.", sayNotEaten)}
            onNotCooked={(slot) => correctMeal(slot, "Taken out of your week.", sayNotCooked)}
            onOpenWeek={() => setView("week")}
          />
        )}
        <AccountSpot email={email} signedOut={status === "signin"} savedMessage={savedMessage} onSignOut={() => void signOut()} className="on-page" />
        <button className="text-button home-offer" onClick={() => setShowHomeGuide(true)}>Put it on your home screen</button>
      </section>

      {selectedDish && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label="Close dish details" onClick={() => setSelectedDish(null)} />
          <section ref={dishDialog} className="dish-detail" role="dialog" aria-modal="true" aria-label={selectedDish.name}>
            <button className="modal-close" onClick={() => setSelectedDish(null)} aria-label="Close" />
            <DishFacts dish={selectedDish} />
            <ShareDish key={selectedDish.id} dish={selectedDish} />
            <div className="detail-actions">
              <button className="button is-quiet" onClick={() => openEditDish(selectedDish)}>Edit</button>
              <button className="text-button" onClick={() => removeDish(selectedDish)}>Remove from kitchen</button>
            </div>
          </section>
        </div>
      )}

      {showAddDish && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label="Close add dish form" onClick={closeAddDish} />
          <form ref={addDishDialog} role="dialog" aria-modal="true" aria-label={editing ? "Edit dish" : "Add a dish"} className="add-dish-modal" onSubmit={submitDish}>
            <button type="button" className="modal-close" onClick={closeAddDish} aria-label="Close" />
            <h2>{editing ? "Edit dish" : "Add a dish"}</h2>
            {!editing && <AddWays way="write" onChange={() => { setShowAddDish(false); setShowCode(true); }} />}
            <div className="form-grid two">
              <label><span>Dish name</span><input required value={newDish.name} onChange={(event) => setNewDish({ ...newDish, name: event.target.value })} placeholder="e.g. lemongrass pork" /></label>
              <label><span>Type</span><select value={newDish.type} onChange={(event) => setNewDish({ ...newDish, type: event.target.value as DishType })}>{(Object.keys(TYPE_LABELS) as DishType[]).map((type) => <option value={type} key={type}>{TYPE_LABELS[type]}</option>)}</select></label>
              <label><span>Pairing family</span><input required value={newDish.families} onChange={(event) => setNewDish({ ...newDish, families: event.target.value })} placeholder="Vietnamese, Neutral" /><small>Separate multiple families with commas.</small></label>
              <label><span>Meals from one batch</span><input type="number" min="1" max="8" required value={newDish.servings} onChange={(event) => setNewDish({ ...newDish, servings: Number(event.target.value) })} /></label>
            </div>
            <div className="ingredient-editor">
              <div className="editor-heading"><h3>Ingredients</h3><button type="button" onClick={() => setNewDish((current) => ({ ...current, ingredients: [...current.ingredients, blankIngredient()] }))} className="text-button">Add another</button></div>
              {newDish.ingredients.map((ingredient, index) => (
                <div className="ingredient-row" key={index}>
                  <input aria-label="Ingredient name" required value={ingredient.name} onChange={(event) => updateIngredient(index, "name", event.target.value)} placeholder="Ingredient" />
                  <input aria-label="Amount" type="number" min="0" step="any" required value={ingredient.amount} onChange={(event) => updateIngredient(index, "amount", event.target.value)} />
                  <input aria-label="Unit" value={ingredient.unit} onChange={(event) => updateIngredient(index, "unit", event.target.value)} placeholder="Unit" />
                  <select aria-label="Aisle" value={ingredient.aisle} onChange={(event) => updateIngredient(index, "aisle", event.target.value)}>
                    {["Produce", "Meat & seafood", "Dairy & eggs", "Pantry", "Bakery", "Frozen", "Other"].map((aisle) => <option key={aisle}>{aisle}</option>)}
                  </select>
                  {newDish.ingredients.length > 1 && <button type="button" className="remove-ingredient" onClick={() => setNewDish((current) => ({ ...current, ingredients: current.ingredients.filter((_, itemIndex) => itemIndex !== index) }))} aria-label="Remove ingredient">×</button>}
                </div>
              ))}
            </div>
            <div className="form-grid two">
              <label><span>Recipe note <i>optional</i></span><textarea value={newDish.recipe} onChange={(event) => setNewDish({ ...newDish, recipe: event.target.value })} placeholder="A few steps or reminders..." /></label>
              <label><span>Recipe link <i>optional</i></span><input type="url" value={newDish.link} onChange={(event) => setNewDish({ ...newDish, link: event.target.value })} placeholder="https://..." /></label>
            </div>
            <button className="button form-submit" type="submit">{editing ? "Save changes" : "Put it in my kitchen"}</button>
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
          <section ref={conflictDialog} className="dish-detail week-choice" role="dialog" aria-modal="true" aria-label="Two versions of your kitchen">
            <h2>Two versions of your kitchen</h2>
            <p>This device has {conflict.device.dishes.length} dishes. The one saved online has {conflict.saved.dishes.length}. They were changed separately, so please choose.</p>
            <button className="button" onClick={() => resolveConflict("both")}>Keep the dishes from both</button>
            <button className="button is-quiet" onClick={() => resolveConflict("saved")}>Use the online one</button>
            <button className="button is-quiet" onClick={() => resolveConflict("device")}>Use this device’s</button>
          </section>
        </div>
      )}

      {status === "offline" && opened && !dishes.length && (
        <div className="offline-notice" role="alert">
          <p>Your saved kitchen could not be opened just now. Nothing has been changed.</p>
          <button className="button" onClick={() => void retry()}>Try again</button>
        </div>
      )}

      <div role="status">
        {toast && <div className="toast">{toast}{undo && <button onClick={undoLast}>Undo</button>}</div>}
      </div>
    </main>
  );
}
