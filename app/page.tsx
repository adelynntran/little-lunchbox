"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { IdeasScreen } from "./ideas-screen";
import {
  buildWeek, composeMeal, formatAmount, getCalendarWeek, getWeekOf, isLead, MEAL_TIMES, TYPE_LABELS, TYPE_SYMBOLS, WEEKDAYS,
  type Dish, type DishType, type Ingredient, type KitchenState, type MealTime, type View,
} from "./plan";
import { useDialog } from "./use-dialog";
import { useKitchen } from "./use-kitchen";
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
  const { kitchen, update, opened, status, conflict, resolveConflict, retry } = useKitchen(removeLegacyStarterData);
  const { dishes, pantryItems, checkedItems, seed } = kitchen;
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | DishType>("all");
  const [selectedDish, setSelectedDish] = useState<Dish | null>(null);
  const [showAddDish, setShowAddDish] = useState(false);
  const [showPantry, setShowPantry] = useState(false);
  const [toast, setToast] = useState("");
  const [undo, setUndo] = useState<{ run: () => void } | null>(null);
  const [newDish, setNewDish] = useState(blankDish);
  const [editing, setEditing] = useState<Dish | null>(null);

  const thisWeek = getWeekOf(calendarDate);
  const plan = useMemo(
    () => kitchen.plan.weekOf && kitchen.plan.weekOf !== thisWeek ? buildWeek([], 0, thisWeek) : kitchen.plan,
    [kitchen.plan, thisWeek],
  );

  const set = <Part extends keyof KitchenState>(part: Part, change: (value: KitchenState[Part]) => KitchenState[Part]) =>
    update((current) => ({ ...current, [part]: change(current[part]) }));

  useEffect(() => {
    let midnightTimer = 0;
    const refreshCalendar = () => {
      const now = new Date();
      setCalendarDate(now);
      const nextMidnight = new Date(now);
      nextMidnight.setHours(24, 0, 1, 0);
      window.clearTimeout(midnightTimer);
      midnightTimer = window.setTimeout(refreshCalendar, nextMidnight.getTime() - now.getTime());
    };
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshCalendar();
    };

    refreshCalendar();
    window.addEventListener("focus", refreshCalendar);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearTimeout(midnightTimer);
      window.removeEventListener("focus", refreshCalendar);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => { setToast(""); setUndo(null); }, undo ? 8000 : 2600);
    return () => window.clearTimeout(timer);
  }, [toast, undo]);

  const closeDish = () => setSelectedDish(null);
  const closeAddDish = () => { setShowAddDish(false); setEditing(null); setNewDish(blankDish()); };
  const dishDialog = useDialog<HTMLElement>(!!selectedDish, closeDish);
  const addDishDialog = useDialog<HTMLFormElement>(showAddDish, closeAddDish);
  const conflictDialog = useDialog<HTMLElement>(!!conflict, () => undefined);

  const dishMap = useMemo(() => new Map(dishes.map((dish) => [dish.id, dish])), [dishes]);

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

  const leftoverBatches = useMemo(() => {
    const batches = new Map<string, { dish: Dish; uses: { day: string; time: MealTime }[] }>();
    WEEKDAYS.forEach((weekday, dayIndex) => {
      MEAL_TIMES.forEach((time) => {
        const meal = plan[time][dayIndex];
        meal?.componentIds.forEach((dishId) => {
          const batchId = meal.batchIds[dishId];
          const dish = dishMap.get(dishId);
          if (!batchId || !dish) return;
          const entry = batches.get(batchId) || { dish, uses: [] };
          entry.uses.push({ day: weekday.short, time });
          batches.set(batchId, entry);
        });
      });
    });
    return [...batches.values()].filter((batch) => batch.uses.length > 1);
  }, [plan, dishMap]);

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
    update((current) => ({
      ...current, seed: current.seed + 1, checkedItems: [], plan: buildWeek(current.dishes, current.seed + 1, thisWeek),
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

  function undoLast() {
    undo?.run();
    notify("Put back.");
  }

  function addDish(dish: Dish) {
    set("dishes", (current) => [...current.filter(({ id }) => id !== dish.id), dish]);
    notify(`${dish.name} is in your kitchen.`, () => set("dishes", (current) => current.filter(({ id }) => id !== dish.id)));
  }

  function openAddDish(type: DishType = "main") {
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
    set("dishes", (current) => current.filter(({ id }) => id !== dish.id));
    setSelectedDish(null);
    notify(`${dish.name} removed.`, () => set("dishes", () => before));
  }

  function updateIngredient(index: number, key: keyof Ingredient, value: string | number) {
    setNewDish((current) => ({
      ...current,
      ingredients: current.ingredients.map((ingredient, itemIndex) => itemIndex === index ? { ...ingredient, [key]: key === "amount" ? Number(value) : value } : ingredient),
    }));
  }

  const navItems: { id: View; label: string; icon: string }[] = [
    { id: "week", label: "This week", icon: "M3 5h18v16H3zM3 10h18M8 2v5M16 2v5" },
    { id: "kitchen", label: "My kitchen", icon: "M4 10h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM1.5 12H4M20 12h2.5M9 6V3M15 6V3" },
    { id: "grocery", label: "Grocery list", icon: "M3 9h18l-2 12H5zM8 9l3-6M16 9l-3-6" },
    { id: "leftovers", label: "Leftovers", icon: "M3 7h18v4H3zM5 11h14l-1 9H6z" },
  ];
  const savedMessage = {
    loading: "Opening your kitchen…",
    saving: "Saving…",
    synced: "Saved across devices",
    local: "Saved on this device",
    offline: "Offline, saved on this device",
    signin: "Reload the page to sign in again",
  }[status];
  const activeTab = view === "ideas" ? "kitchen" : view;
  const calendarWeek = getCalendarWeek(calendarDate);

  return (
    <main className={`site-shell view-${view}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => setView("week")} aria-label="Little Lunchbox home">
          <span className="brand-mark">✿</span>
          <span>little<br />lunchbox</span>
        </button>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <button key={item.id} className={`nav-item ${activeTab === item.id ? "active" : ""}`} aria-current={activeTab === item.id ? "page" : undefined} onClick={() => setView(item.id)}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={item.icon} /></svg>
              <span>{item.label}</span>
              {item.id === "grocery" && !!toBuy.length && <small>{toBuy.length}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className={`sync-status status-${status}`}>
            <i />
            {savedMessage}
          </div>
          <span className="note-doodle">⌁</span>
          <p>Good food,<br />all figured out.</p>
        </div>
      </aside>

      <section className="content">
        {view === "week" && (
          <WeekScreen
            calendarDate={calendarDate}
            plan={plan}
            dishMap={dishMap}
            opening={!opened}
            view={weekView}
            onChangeView={setWeekView}
            onBrowseIdeas={() => setView("ideas")}
            savedMessage={savedMessage}
            onOpenDish={setSelectedDish}
            onSwapMeal={regenerateMeal}
            onNewWeek={regenerateWeek}
            onAddDish={openAddDish}
          />
        )}

        {view === "ideas" && (
          <IdeasScreen dishes={dishes} pantryItems={pantryItems} onAdd={addDish} onProblem={notify} onDone={() => setView("kitchen")} />
        )}

        {view === "kitchen" && (
          <>
            <header className="page-header kitchen-header">
              <div>
                <p className="eyebrow">YOUR REUSABLE DISH BOX</p>
                <h1>My kitchen</h1>
                <p className="subtitle">Every dish you teach me makes next week easier.</p>
              </div>
              <div className="kitchen-actions">
                <button className="primary-button" onClick={() => openAddDish()}><span>＋</span> add a dish</button>
                <button className="primary-button is-quiet" onClick={() => setView("ideas")}>browse recipe ideas</button>
              </div>
            </header>
            <section className="kitchen-paper">
              <div className="kitchen-controls">
                <label className="search-field"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="search dishes or ingredients..." /></label>
                <div className="filter-row" aria-label="Filter dishes by type">
                  {(["all", "main", "base", "side", "breakfast", "complete"] as const).map((type) => (
                    <button key={type} className={typeFilter === type ? "selected" : ""} onClick={() => setTypeFilter(type)}>{type === "all" ? "all" : TYPE_LABELS[type]}</button>
                  ))}
                </div>
              </div>
              <div className="dish-grid">
                {filteredDishes.map((dish, index) => (
                  <button className={`recipe-card type-${dish.type}`} style={{ "--tilt": `${[-1.2, .8, -.4, 1.1][index % 4]}deg` } as React.CSSProperties} key={dish.id} onClick={() => setSelectedDish(dish)}>
                    <span className="card-type">{TYPE_LABELS[dish.type]}</span>
                    <strong>{dish.name}</strong>
                    <span className="card-family">{dish.families.join(" · ")}</span>
                    <span className="card-footer">makes {dish.servings} {dish.servings === 1 ? "meal" : "meals"}<b>→</b></span>
                  </button>
                ))}
                {!dishes.length ? (
                  <div className="empty-kitchen"><p>Your kitchen is empty—add a dish you cook, or pick one from the recipe ideas.</p><button onClick={() => openAddDish()}>＋ add a dish</button></div>
                ) : !filteredDishes.length && (
                  <div className="empty-kitchen"><p>No cards match that search.</p><button onClick={() => { setQuery(""); setTypeFilter("all"); }}>clear filters</button></div>
                )}
              </div>
            </section>
          </>
        )}

        {view === "grocery" && (
          <>
            <header className="page-header grocery-header">
              <div>
                <p className="eyebrow" suppressHydrationWarning>{calendarWeek.label}</p>
                <h1>Grocery list</h1>
                <p className="subtitle">Combined, sorted, and ready for the shops.</p>
              </div>
              <div className="grocery-progress">
                <span>{boughtCount} of {toBuy.length}</span>
                <div><i style={{ width: `${Math.min(100, (boughtCount / Math.max(toBuy.length, 1)) * 100)}%` }} /></div>
              </div>
            </header>
            <div className="grocery-layout">
              <section className="grocery-paper">
                <div className="paper-holes" aria-hidden="true">••••••••••••</div>
                <div className="grocery-summary">
                  <p><strong>{toBuy.length}</strong> things to pick up</p>
                  <button onClick={() => setShowPantry(!showPantry)}>{hiddenItems.length} pantry {hiddenItems.length === 1 ? "item" : "items"} hidden {showPantry ? "↑" : "↓"}</button>
                </div>
                {showPantry && (
                  <div className="pantry-tray">
                    <p>Already in your pantry</p>
                    {hiddenItems.length ? hiddenItems.map((item) => (
                      <button key={item.key} onClick={() => set("pantryItems", (items) => items.filter((key) => key !== item.key))}>{item.name} <span>put back ＋</span></button>
                    )) : <span>Nothing marked yet.</span>}
                  </div>
                )}
                <div className="grocery-columns">
                  {Object.entries(groceryGroups).map(([aisle, items]) => (
                    <div className="aisle-group" key={aisle}>
                      <h2>{aisle}</h2>
                      {items.map((item) => {
                        const done = checkedItems.includes(item.key);
                        return (
                          <div className={`grocery-item ${done ? "done" : ""}`} key={item.key}>
                            <button className="check-button" onClick={() => set("checkedItems", (current) => done ? current.filter((key) => key !== item.key) : [...current, item.key])} aria-label={`${done ? "Uncheck" : "Check"} ${item.name}`}>{done ? "✓" : ""}</button>
                            <span className="grocery-name">{item.name}</span>
                            <span className="grocery-amount">{formatAmount(item)}</span>
                            <button className="pantry-button" onClick={() => set("pantryItems", (current) => [...current, item.key])} title="I already have this" aria-label={`Mark ${item.name} as already in pantry`}>⌂</button>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                  {!groceryItems.length && <div className="section-empty"><h2>Nothing to shop for yet.</h2><p>Build a weekly menu and its ingredients will gather here automatically.</p><button onClick={() => setView("kitchen")}>go to my kitchen →</button></div>}
                </div>
              </section>
              <aside className="grocery-art">
                <div className="art-card blueberries"><span>market day</span></div>
                <p>Tip: tap the little house beside anything you already have. I’ll tuck it away from your list.</p>
              </aside>
            </div>
          </>
        )}

        {view === "leftovers" && (
          <>
            <header className="page-header leftovers-header">
              <div>
                <p className="eyebrow">COOK ONCE, EAT HAPPILY</p>
                <h1>Leftover map</h1>
                <p className="subtitle">Every batch gets eaten within the next three or four days.</p>
              </div>
            </header>
            <div className="leftover-layout">
              <section className="leftover-board">
                <h2>This week’s batches</h2>
                <div className="batch-list">
                  {leftoverBatches.map((batch, index) => (
                    <article className={`batch-card type-${batch.dish.type}`} key={`${batch.dish.id}-${index}`}>
                      <div className="batch-icon">{batch.dish.symbol}</div>
                      <div>
                        <span>{TYPE_LABELS[batch.dish.type]}</span>
                        <h3>{batch.dish.name}</h3>
                        <div className="use-path">
                          {batch.uses.map((use, useIndex) => (
                            <span key={`${use.day}-${use.time}`}>{useIndex === 0 ? "cook" : "eat"} <b>{use.day}</b> · {use.time}</span>
                          ))}
                        </div>
                      </div>
                    </article>
                  ))}
                  {!leftoverBatches.length && <div className="section-empty"><h3>No leftover batches yet.</h3><p>Once your menu reuses a cooked dish, its path will appear here.</p><button onClick={() => setView("kitchen")}>add dishes →</button></div>}
                </div>
              </section>
              <aside className="cat-note">
                <div className="cat-picture" />
                <h2>No forgotten containers.</h2>
                <p>Your generated menu keeps every repeat close to its cooking day.</p>
                <button onClick={() => setView("week")}>back to my week →</button>
              </aside>
            </div>
          </>
        )}
      </section>

      {selectedDish && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label="Close dish details" onClick={() => setSelectedDish(null)} />
          <section ref={dishDialog} className={`dish-detail type-${selectedDish.type}`} role="dialog" aria-modal="true" aria-label={selectedDish.name}>
            <button className="modal-close" onClick={() => setSelectedDish(null)} aria-label="Close">×</button>
            {selectedDish.image
              // eslint-disable-next-line @next/next/no-img-element -- the photo already comes in the size we need
              ? <img className="detail-photo" src={`${selectedDish.image}/medium`} alt="" />
              : <span className="detail-symbol">{selectedDish.symbol}</span>}
            <p className="eyebrow">{TYPE_LABELS[selectedDish.type]}</p>
            <h2>{selectedDish.name}</h2>
            <div className="detail-meta"><span>makes {selectedDish.servings} meals</span><span>{selectedDish.families.join(" · ")}</span></div>
            <h3>Ingredients</h3>
            <ul>{selectedDish.ingredients.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}</span><b>{formatAmount(item)}</b></li>)}</ul>
            {selectedDish.recipe && <><h3>Little recipe note</h3><p className="recipe-note">{selectedDish.recipe}</p></>}
            {selectedDish.link && <a className="recipe-link" href={selectedDish.link} target="_blank" rel="noreferrer">{selectedDish.source ? `cooking steps on ${selectedDish.source}` : "open recipe link"} ↗</a>}
            {selectedDish.source && <p className="detail-credit">Recipe and photo: {selectedDish.source}. It does not say how many meals it makes, so {selectedDish.servings} is a guess you can edit.</p>}
            <button className="delete-dish" onClick={() => openEditDish(selectedDish)}>edit</button>
            <button className="delete-dish" onClick={() => removeDish(selectedDish)}>remove this card</button>
          </section>
        </div>
      )}

      {showAddDish && (
        <div className="modal-backdrop">
          <button type="button" className="modal-backdrop-dismiss" aria-label="Close add dish form" onClick={closeAddDish} />
          <form ref={addDishDialog} role="dialog" aria-modal="true" aria-label={editing ? "Edit dish" : "Add a dish"} className="add-dish-modal" onSubmit={submitDish}>
            <button type="button" className="modal-close" onClick={closeAddDish} aria-label="Close">×</button>
            <p className="eyebrow">{editing ? "YOUR RECIPE CARD" : "A NEW RECIPE CARD"}</p>
            <h2>{editing ? "Edit dish" : "Add a dish"}</h2>
            <div className="form-grid two">
              <label><span>Dish name</span><input required value={newDish.name} onChange={(event) => setNewDish({ ...newDish, name: event.target.value })} placeholder="e.g. lemongrass pork" /></label>
              <label><span>Type</span><select value={newDish.type} onChange={(event) => setNewDish({ ...newDish, type: event.target.value as DishType })}>{(Object.keys(TYPE_LABELS) as DishType[]).map((type) => <option value={type} key={type}>{TYPE_LABELS[type]}</option>)}</select></label>
              <label><span>Pairing family</span><input required value={newDish.families} onChange={(event) => setNewDish({ ...newDish, families: event.target.value })} placeholder="Vietnamese, Neutral" /><small>Separate multiple families with commas.</small></label>
              <label><span>Meals from one batch</span><input type="number" min="1" max="8" required value={newDish.servings} onChange={(event) => setNewDish({ ...newDish, servings: Number(event.target.value) })} /></label>
            </div>
            <div className="ingredient-editor">
              <div className="editor-heading"><h3>Ingredients</h3><button type="button" onClick={() => setNewDish((current) => ({ ...current, ingredients: [...current.ingredients, blankIngredient()] }))}>＋ add ingredient</button></div>
              {newDish.ingredients.map((ingredient, index) => (
                <div className="ingredient-row" key={index}>
                  <input aria-label="Ingredient name" required value={ingredient.name} onChange={(event) => updateIngredient(index, "name", event.target.value)} placeholder="ingredient" />
                  <input aria-label="Amount" type="number" min="0" step="any" required value={ingredient.amount} onChange={(event) => updateIngredient(index, "amount", event.target.value)} />
                  <input aria-label="Unit" value={ingredient.unit} onChange={(event) => updateIngredient(index, "unit", event.target.value)} placeholder="unit" />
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
            <button className="primary-button form-submit" type="submit">{editing ? "save changes" : "pin it in my kitchen ✦"}</button>
          </form>
        </div>
      )}

      {conflict && (
        <div className="modal-backdrop">
          <section ref={conflictDialog} className="dish-detail week-choice" role="dialog" aria-modal="true" aria-label="Two versions of your kitchen">
            <h2>Two versions of your kitchen</h2>
            <p>This device has {conflict.device.dishes.length} dishes. The one saved online has {conflict.saved.dishes.length}. They were changed separately, so please choose.</p>
            <button className="week-action" onClick={() => resolveConflict("both")}>Keep the dishes from both</button>
            <button className="week-action quiet" onClick={() => resolveConflict("saved")}>Use the online one</button>
            <button className="week-action quiet" onClick={() => resolveConflict("device")}>Use this device’s</button>
          </section>
        </div>
      )}

      {status === "offline" && opened && !dishes.length && (
        <div className="offline-notice" role="alert">
          <p>Your saved kitchen could not be opened just now. Nothing has been changed.</p>
          <button className="week-action" onClick={() => void retry()}>Try again</button>
        </div>
      )}

      <div role="status">
        {toast && <div className="toast">{toast}{undo && <button onClick={undoLast}>Undo</button>}</div>}
      </div>
    </main>
  );
}
