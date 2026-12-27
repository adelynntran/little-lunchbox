import { useEffect, useRef, useState, type FormEvent } from "react";
import { DishFrame } from "./doodles";
import { formatAmount, type Dish } from "./plan";
import { CODE_LENGTH, readCode } from "./share";
import { useDialog } from "./use-dialog";
import { useWords } from "./use-words";
import { en, nameOf, type Words } from "./words";

type Problem = keyof Words["shareProblems"];

/** Asks the server and turns every kind of refusal into one of the reasons above. */
async function askServer<T>(path: string, options?: RequestInit): Promise<{ answer: T } | { problem: Problem }> {
  try {
    const response = await fetch(path, { credentials: "same-origin", redirect: "manual", cache: "no-store", ...options });
    if (response.ok) return { answer: await response.json() as T };
    if (response.type === "opaqueredirect" || response.status === 401) return { problem: "signin" };
    const { reason } = await response.json() as { reason?: string };
    return { problem: reason && Object.hasOwn(en.shareProblems, reason) ? reason as Problem : "failed" };
  } catch {
    return { problem: "failed" };
  }
}

/** Everything on a recipe card. Used for your own dishes and for one a friend shared. */
export function DishFacts({ dish }: { dish: Dish }) {
  const t = useWords();
  return (
    <>
      <DishFrame dish={dish} className="detail-picture" />
      <h2>{dish.name}</h2>
      <p className="dish-line">{t.dishLine(dish.families.map((family) => nameOf(t.families, family)).join(", "), t.types[dish.type], dish.servings)}</p>
      <h3>{t.ingredients}</h3>
      <ul>{dish.ingredients.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}</span><b>{formatAmount(item, t)}</b></li>)}</ul>
      {dish.recipe && <><h3>{t.note}</h3><p className="recipe-note">{dish.recipe}</p></>}
      {dish.link && <a className="recipe-link" href={dish.link} target="_blank" rel="noreferrer">{dish.source ? t.stepsOn(dish.source) : t.openRecipe}</a>}
      {dish.source && <p className="detail-credit">{t.dishCredit(dish.source, dish.servings)}</p>}
    </>
  );
}

/** The "Share" button on a dish, which turns into a ticket with the code. */
export function ShareDish({ dish }: { dish: Dish }) {
  const t = useWords();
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
    else setMessage(t.shareProblems[result.problem]);
  }

  async function copy() {
    if (!ticket) return;
    try {
      await navigator.clipboard.writeText(ticket.code);
      setMessage(t.copied);
    } catch {
      setMessage(t.copyFailed);
    }
  }

  return (
    <div className="share-dish">
      {!ticket ? (
        <button className="button" disabled={asking} onClick={() => void share()}>{asking ? t.makingCode : t.share}</button>
      ) : (
        <div className="share-ticket">
          <p>{t.giveCode}</p>
          <output className="share-code" aria-label={t.code([...ticket.code].join(" "))}>{ticket.code.slice(0, 3)} {ticket.code.slice(3)}</output>
          <button className="button" onClick={() => void copy()}>{t.copyCode}</button>
          <p>{t.howToUseCode(t.until(new Date(ticket.expiresAt)))}</p>
          {dish.link && dish.recipe && <p>{t.noteStays}</p>}
        </div>
      )}
      <p role="status" className="share-message">{message}</p>
    </div>
  );
}

/** The two ways to add a dish: type it in, or take one a friend shared. */
export function AddWays({ way, onChange }: { way: "write" | "code"; onChange: () => void }) {
  const t = useWords();
  return (
    <div className="view-switch add-ways" role="group" aria-label={t.howToAdd}>
      <button type="button" aria-pressed={way === "write"} onClick={way === "write" ? undefined : onChange}>{t.writeIt}</button>
      <button type="button" aria-pressed={way === "code"} onClick={way === "code" ? undefined : onChange}>{t.fromCode}</button>
    </div>
  );
}

type AddFromCodeProps = { dishes: Dish[]; onAdd: (dish: Dish) => void; onWrite: () => void; onClose: () => void };

/** Type a friend's code, see the whole card, then decide. */
export function AddFromCode({ dishes, onAdd, onWrite, onClose }: AddFromCodeProps) {
  const t = useWords();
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
      setProblem(t.codeLength(CODE_LENGTH));
      return;
    }
    setAsking(true);
    setProblem("");
    const result = await askServer<{ dish: Dish }>(`/api/share?code=${code}`);
    setAsking(false);
    if ("answer" in result) setDish(result.answer.dish);
    else setProblem(t.shareProblems[result.problem]);
  }

  return (
    <div className="modal-backdrop">
      <button type="button" className="modal-backdrop-dismiss" aria-label={t.close} onClick={onClose} />
      <section ref={dialog} tabIndex={-1} className="dish-detail" role="dialog" aria-modal="true" aria-label={dish ? t.sharedByFriend(dish.name) : t.addFromCode}>
        <button className="modal-close" onClick={onClose} aria-label={t.close} />
        {!dish ? (
          <form className="code-form" onSubmit={(event) => void look(event)}>
            <h2>{t.addDish}</h2>
            <AddWays way="code" onChange={onWrite} />
            <label htmlFor="friend-code">{t.typeCode}</label>
            <input
              ref={input} id="friend-code" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="ABC 234" maxLength={12}
              autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
              aria-describedby="friend-code-problem" aria-invalid={!!problem}
            />
            <p id="friend-code-problem" role="alert">{problem}</p>
            <button type="submit" className="button" disabled={asking}>{asking ? t.looking : t.showDish}</button>
          </form>
        ) : (
          <>
            <DishFacts dish={dish} />
            {alreadyHas && <p className="share-message">{t.sameName}</p>}
            <div className="detail-actions">
              <button className="button" onClick={() => onAdd(dish)}>{t.addToKitchen}</button>
              <button className="button is-quiet" onClick={onClose}>{t.noThanks}</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
