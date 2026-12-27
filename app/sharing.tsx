import { useEffect, useRef, useState, type FormEvent } from "react";
import { DishFrame } from "./doodles";
import { formatAmount, TYPE_LABELS, type Dish } from "./plan";
import { CODE_LENGTH, readCode } from "./share";
import { useDialog } from "./use-dialog";

const PROBLEMS: Record<string, string> = {
  unknown: "No dish has that code. Check each letter with your friend.",
  expired: "That code has run out. Ask your friend to share the dish again.",
  "too-many": "That was a lot of tries. Wait an hour, then try again.",
  signin: "Please sign in first. Codes only work between people on the guest list.",
  "too-large": "This dish is too long to share. Shorten its note first.",
  failed: "That did not work just now. Check your internet and try again.",
};

/** Asks the server and turns every kind of refusal into one of the reasons above. */
async function askServer<T>(path: string, options?: RequestInit): Promise<{ answer: T } | { problem: string }> {
  try {
    const response = await fetch(path, { credentials: "same-origin", redirect: "manual", cache: "no-store", ...options });
    if (response.ok) return { answer: await response.json() as T };
    if (response.type === "opaqueredirect" || response.status === 401) return { problem: PROBLEMS.signin };
    const { reason } = await response.json() as { reason?: string };
    return { problem: PROBLEMS[reason ?? ""] ?? PROBLEMS.failed };
  } catch {
    return { problem: PROBLEMS.failed };
  }
}

/** Everything on a recipe card. Used for your own dishes and for one a friend shared. */
export function DishFacts({ dish }: { dish: Dish }) {
  return (
    <>
      <DishFrame dish={dish} className="detail-picture" />
      <h2>{dish.name}</h2>
      <p>{dish.families.join(", ")} {TYPE_LABELS[dish.type]}, makes {dish.servings} {dish.servings === 1 ? "meal" : "meals"}</p>
      <h3>Ingredients</h3>
      <ul>{dish.ingredients.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}</span><b>{formatAmount(item)}</b></li>)}</ul>
      {dish.recipe && <><h3>Note</h3><p className="recipe-note">{dish.recipe}</p></>}
      {dish.link && <a className="recipe-link" href={dish.link} target="_blank" rel="noreferrer">{dish.source ? `Cooking steps on ${dish.source}` : "Open the recipe"}</a>}
      {dish.source && <p className="detail-credit">Recipe and photo: {dish.source}. It does not say how many meals it makes, so {dish.servings} is a guess you can edit.</p>}
    </>
  );
}

const untilText = (time: number) => {
  const date = new Date(time);
  return `${date.toLocaleDateString("en-US", { weekday: "long" })} at ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
};

/** The "Share" button on a dish, which turns into a ticket with the code. */
export function ShareDish({ dish }: { dish: Dish }) {
  const [ticket, setTicket] = useState<{ code: string; expiresAt: number } | null>(null);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");

  async function share() {
    setAsking(true);
    setMessage("");
    const result = await askServer<{ code: string; expiresAt: number }>("/api/share", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(dish),
    });
    setAsking(false);
    if ("answer" in result) setTicket(result.answer);
    else setMessage(result.problem);
  }

  async function copy() {
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(ticket.code);
      setMessage("Copied. Now send it to your friend.");
    } catch {
      setMessage("Copying did not work here. Please type the code over.");
    }
  }

  return (
    <div className="share-dish">
      {!ticket ? (
        <button className="button" disabled={asking} onClick={() => void share()}>{asking ? "Making a code…" : "Share"}</button>
      ) : (
        <div className="share-ticket">
          <p>Give a friend this code</p>
          <output className="share-code" aria-label={`Code ${[...ticket.code].join(" ")}`}>{ticket.code.slice(0, 3)} {ticket.code.slice(3)}</output>
          <button className="button" onClick={() => void copy()}>Copy the code</button>
          <p>They open My kitchen, press “Add a dish”, then “From a code”. It works until {untilText(ticket.expiresAt)}.</p>
          {dish.link && dish.recipe && <p>They get the ingredients and the link. Your note stays with you.</p>}
        </div>
      )}
      <p role="status" className="share-message">{message}</p>
    </div>
  );
}

/** The two ways to add a dish: type it in, or take one a friend shared. */
export function AddWays({ way, onChange }: { way: "write" | "code"; onChange: () => void }) {
  return (
    <div className="view-switch add-ways" role="group" aria-label="How to add it">
      <button type="button" aria-pressed={way === "write"} onClick={way === "write" ? undefined : onChange}>Write it</button>
      <button type="button" aria-pressed={way === "code"} onClick={way === "code" ? undefined : onChange}>From a code</button>
    </div>
  );
}

type AddFromCodeProps = { dishes: Dish[]; onAdd: (dish: Dish) => void; onWrite: () => void; onClose: () => void };

/** Type a friend's code, see the whole card, then decide. */
export function AddFromCode({ dishes, onAdd, onWrite, onClose }: AddFromCodeProps) {
  const [typed, setTyped] = useState("");
  const [dish, setDish] = useState<Dish | null>(null);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState("");
  const dialog = useDialog<HTMLElement>(true, onClose);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  // The card replaces the form, so the keyboard and screen reader have to move along with it.
  useEffect(() => { if (dish) dialog.current?.focus(); }, [dish, dialog]);
  const alreadyHas = dish && dishes.some(({ name }) => name.toLowerCase() === dish.name.toLowerCase());

  async function look(event: FormEvent) {
    event.preventDefault();
    const code = readCode(typed);
    if (code.length !== CODE_LENGTH) {
      setProblem(`A code has ${CODE_LENGTH} letters and numbers.`);
      return;
    }
    setAsking(true);
    setProblem("");
    const result = await askServer<{ dish: Dish }>(`/api/share?code=${code}`);
    setAsking(false);
    if ("answer" in result) setDish(result.answer.dish);
    else setProblem(result.problem);
  }

  return (
    <div className="modal-backdrop">
      <button type="button" className="modal-backdrop-dismiss" aria-label="Close" onClick={onClose} />
      <section ref={dialog} tabIndex={-1} className="dish-detail" role="dialog" aria-modal="true" aria-label={dish ? `${dish.name}, shared by a friend` : "Add a dish from a code"}>
        <button className="modal-close" onClick={onClose} aria-label="Close" />
        {!dish ? (
          <form className="code-form" onSubmit={(event) => void look(event)}>
            <h2>Add a dish</h2>
            <AddWays way="code" onChange={onWrite} />
            <label htmlFor="friend-code">Type the code your friend gave you.</label>
            <input
              ref={input} id="friend-code" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="ABC 234" maxLength={12}
              autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
              aria-describedby="friend-code-problem" aria-invalid={!!problem}
            />
            <p id="friend-code-problem" role="alert">{problem}</p>
            <button type="submit" className="button" disabled={asking}>{asking ? "Looking…" : "Show me the dish"}</button>
          </form>
        ) : (
          <>
            <DishFacts dish={dish} />
            {alreadyHas && <p className="share-message">You already have a dish with this name. Adding this one keeps both.</p>}
            <div className="detail-actions">
              <button className="button" onClick={() => onAdd(dish)}>Add to my kitchen</button>
              <button className="button is-quiet" onClick={onClose}>No thanks</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
