import { useDialog } from "./use-dialog";
import { setLanguage, useLanguage, useWords } from "./use-words";
import { LANGUAGE_NAMES, type Language } from "./words";

type AccountSpotProps = { email: string | null; signedOut: boolean; trouble?: string; onSignOut: () => void; className: string };

/** Opening the page anew makes Cloudflare show the login. */
const signIn = () => window.location.reload();

/** Each language is written in itself, so it can be found from the other one. */
function LanguageSwitch() {
  const language = useLanguage();
  const t = useWords();
  return (
    <div className="language-switch" role="group" aria-label={t.languageLabel}>
      {(Object.keys(LANGUAGE_NAMES) as Language[]).map((name) => (
        <button key={name} lang={name} aria-pressed={language === name} onClick={() => setLanguage(name)}>{LANGUAGE_NAMES[name]}</button>
      ))}
    </div>
  );
}

/** The language, who is signed in, the way out, and a warning when saving online does not work. */
export function AccountSpot({ email, signedOut, trouble, onSignOut, className }: AccountSpotProps) {
  const t = useWords();
  return (
    <div className={`account-spot ${className}`}>
      <LanguageSwitch />
      {trouble && <p className="sync-status">{trouble}</p>}
      {email && (
        <>
          <p className="account-email" title={email}>{email}</p>
          {!signedOut && <button className="text-button" onClick={onSignOut}>{t.signOut}</button>}
        </>
      )}
      {signedOut && <button className="text-button" onClick={signIn}>{t.signIn}</button>}
    </div>
  );
}

/** Cloudflare's login lasts a limited time. This says so kindly, and says what happened to the last changes. */
export function SignInAgain({ unsaved, onLater }: { unsaved: boolean; onLater: () => void }) {
  const t = useWords();
  const dialog = useDialog<HTMLElement>(true, onLater);
  return (
    <div className="modal-backdrop">
      <section ref={dialog} className="dish-detail sign-in" role="dialog" aria-modal="true" aria-labelledby="sign-in-title">
        <i className="cat" />
        <h2 id="sign-in-title">{t.signInAgain}</h2>
        <p>{t.signInsEnd}</p>
        <p>{unsaved ? t.changesSafe : t.allSaved}</p>
        <div className="detail-actions">
          <button className="button" onClick={signIn}>{t.signIn}</button>
          <button className="button is-quiet" onClick={onLater}>{t.notNow}</button>
        </div>
      </section>
    </div>
  );
}
