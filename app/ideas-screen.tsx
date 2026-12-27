import { useEffect, useRef, useState, type PointerEvent } from "react";
import { formatAmount, type Dish } from "./plan";
import { CUISINES, loadIdeaDish, loadIdeas, type Cuisine, type RecipeIdea } from "./recipe-ideas";
import { useWords } from "./use-words";
import { nameOf } from "./words";

const SWIPE_DISTANCE = 90;
const EVERYDAY = /^(salt|pepper|black pepper|sugar|oil|.* oil)$/i;

type IdeasScreenProps = {
  dishes: Dish[];
  pantryItems: string[];
  onAdd: (dish: Dish) => void;
  onProblem: (message: string) => void;
  onDone: () => void;
};

export function IdeasScreen({ dishes, pantryItems, onAdd, onProblem, onDone }: IdeasScreenProps) {
  const t = useWords();
  const [pile, setPile] = useState<RecipeIdea[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [cuisine, setCuisine] = useState<Cuisine | "All">("All");

  useEffect(() => {
    let active = true;
    loadIdeas().then(
      (ideas) => { if (active) { setPile(ideas); setState("ready"); } },
      () => { if (active) setState("failed"); },
    );
    return () => { active = false; };
  }, [attempt]);

  const owned = new Set(dishes.map((dish) => dish.id));
  const waiting = pile.filter((idea) => !owned.has(`mealdb-${idea.id}`) && (cuisine === "All" || idea.cuisine === cuisine));
  const [top, next] = waiting;

  useEffect(() => {
    if (next) loadIdeaDish(next).catch(() => undefined);
  }, [next]);

  const usual = new Set([
    ...dishes.flatMap((dish) => dish.ingredients.map((item) => item.name.toLowerCase())),
    ...pantryItems.map((key) => key.split("|")[0]),
  ]);

  async function add(idea: RecipeIdea) {
    try {
      onAdd(await loadIdeaDish(idea));
    } catch {
      onProblem(t.recipeFailed);
    }
  }

  const putBack = (idea: RecipeIdea) => setPile((current) => [...current.filter(({ id }) => id !== idea.id), idea]);

  return (
    <div className="ideas-screen">
      <header className="screen-header">
        <div>
          <button className="back-link" onClick={onDone}>{t.backToKitchen}</button>
          <h1>{t.recipeIdeas}</h1>
          <p>{t.swipeHelp}</p>
        </div>
      </header>
      <div className="chip-row" role="group" aria-label={t.cuisine}>
        {(["All", ...Object.keys(CUISINES)] as (Cuisine | "All")[]).map((name) => (
          <button key={name} aria-pressed={cuisine === name} onClick={() => setCuisine(name)}>{name === "All" ? t.allCuisines : nameOf(t.families, name)}</button>
        ))}
      </div>

      {state === "loading" && <p role="status">{t.gettingIdeas}</p>}
      {state === "failed" && (
        <div role="alert">
          <p>{t.ideasFailed}</p>
          <button className="button" onClick={() => { setState("loading"); setAttempt(attempt + 1); }}>{t.tryAgain}</button>
        </div>
      )}
      {state === "ready" && !top && <p>{t.allAdded(cuisine === "All" ? "" : nameOf(t.families, cuisine))}</p>}
      {state === "ready" && top && (
        <div className="idea-pile">
          {next && <div className="idea-card is-next" aria-hidden="true"><IdeaFront idea={next} /></div>}
          <IdeaCard key={top.id} idea={top} usual={usual} onAdd={() => add(top)} onPutBack={() => putBack(top)} />
        </div>
      )}
      <p className="idea-credit">{t.ideasCredit} <a href="https://www.themealdb.com/" target="_blank" rel="noreferrer">TheMealDB</a></p>
    </div>
  );
}

function IdeaFront({ idea }: { idea: RecipeIdea }) {
  const t = useWords();
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the photo already comes in the size we need */}
      <img src={`${idea.image}/large`} alt="" draggable={false} />
      <span className="idea-name">{idea.name}</span>
      <span className="idea-cuisine">{nameOf(t.families, idea.cuisine)}</span>
    </>
  );
}

type IdeaCardProps = { idea: RecipeIdea; usual: Set<string>; onAdd: () => Promise<void>; onPutBack: () => void };

function IdeaCard({ idea, usual, onAdd, onPutBack }: IdeaCardProps) {
  const t = useWords();
  const cuisine = nameOf(t.families, idea.cuisine);
  const [flipped, setFlipped] = useState(false);
  const [dish, setDish] = useState<Dish | "failed" | null>(null);
  const [shift, setShift] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    let active = true;
    loadIdeaDish(idea).then((loaded) => { if (active) setDish(loaded); }, () => { if (active) setDish("failed"); });
    return () => { active = false; };
  }, [idea]);

  function decide(direction: "left" | "right") {
    if (leaving) return;
    setLeaving(true);
    setShift(direction === "left" ? -520 : 520);
    window.setTimeout(async () => {
      if (direction === "right") return onPutBack();
      await onAdd();
      // Still here only if the recipe would not load, so the card comes back.
      setLeaving(false);
      setShift(0);
    }, 180);
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!start.current || leaving) return;
    const x = event.clientX - start.current.x;
    if (!dragged.current) {
      if (Math.abs(x) < 8 || Math.abs(x) < Math.abs(event.clientY - start.current.y)) return;
      dragged.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setShift(x);
  }

  function endDrag(cancelled: boolean) {
    if (!start.current) return;
    start.current = null;
    if (!cancelled && shift < -SWIPE_DISTANCE) decide("left");
    else if (!cancelled && shift > SWIPE_DISTANCE) decide("right");
    else if (!leaving) setShift(0);
  }

  const flip = () => { if (!dragged.current) setFlipped(!flipped); };
  const shared = dish && dish !== "failed"
    ? [...new Set(dish.ingredients.map((item) => item.name))].filter((name) => usual.has(name.toLowerCase()) && !EVERYDAY.test(name)).slice(0, 3)
    : [];

  return (
    <>
      <article
        className={`idea-card ${shift && !leaving ? "is-held" : ""}`}
        style={{ transform: `translateX(${shift}px) rotate(${shift / 40}deg)` }}
        aria-label={`${idea.name}, ${cuisine}`}
        onPointerDown={(event) => { start.current = { x: event.clientX, y: event.clientY }; dragged.current = false; }}
        onPointerMove={onPointerMove}
        onPointerUp={() => endDrag(false)}
        onPointerCancel={() => endDrag(true)}
      >
        {!flipped ? (
          <button className="idea-front" onClick={flip} aria-label={`${idea.name}, ${cuisine}. ${t.showIngredients}`}>
            <IdeaFront idea={idea} />
          </button>
        ) : (
          <div className="idea-back">
            <h2>{idea.name}</h2>
            {!!shared.length && <p>{t.alreadyUse(shared.join(", ").toLowerCase())}</p>}
            {dish === null && <p role="status">{t.gettingIngredients}</p>}
            {dish === "failed" && <p>{t.ingredientsFailed}</p>}
            {dish && dish !== "failed" && (
              <ul>{dish.ingredients.map((item, index) => <li key={index}><span>{item.name}</span><span>{formatAmount(item, t)}</span></li>)}</ul>
            )}
            <button onClick={flip}><span>{t.showPhoto}</span></button>
          </div>
        )}
        {shift < -30 && <span className="idea-verdict to-kitchen">{t.toKitchen}</span>}
        {shift > 30 && <span className="idea-verdict to-pile">{t.toPile}</span>}
      </article>
      <div className="idea-choices">
        <button className="button" onClick={() => decide("left")}>← {t.toKitchen}</button>
        <button className="button is-quiet" onClick={() => decide("right")}>{t.putBackCard} →</button>
      </div>
    </>
  );
}
