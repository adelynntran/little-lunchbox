import { useDialog } from "./use-dialog";

type AccountSpotProps = { email: string | null; signedOut: boolean; savedMessage: string; onSignOut: () => void; className: string };

/** Opening the page anew makes Cloudflare show the login. */
const signIn = () => window.location.reload();

/** Who is signed in, whether everything is saved, and the way out. */
export function AccountSpot({ email, signedOut, savedMessage, onSignOut, className }: AccountSpotProps) {
  return (
    <div className={`account-spot ${className}`}>
      <p className="sync-status">{savedMessage}</p>
      {email && (
        <>
          <p className="account-email" title={email}>{email}</p>
          {!signedOut && <button className="text-button" onClick={onSignOut}>Sign out</button>}
        </>
      )}
      {signedOut && <button className="text-button" onClick={signIn}>Sign in</button>}
    </div>
  );
}

/** Cloudflare's login lasts a limited time. This says so kindly, and says what happened to the last changes. */
export function SignInAgain({ unsaved, onLater }: { unsaved: boolean; onLater: () => void }) {
  const dialog = useDialog<HTMLElement>(true, onLater);
  return (
    <div className="modal-backdrop">
      <section ref={dialog} className="dish-detail sign-in" role="dialog" aria-modal="true" aria-labelledby="sign-in-title">
        <i className="cat" />
        <h2 id="sign-in-title">Please sign in again</h2>
        <p>Sign-ins end after a while, to keep your kitchen private.</p>
        <p>{unsaved
          ? "Your last changes are safe on this device. They go to your saved kitchen once you are back in."
          : "Everything in your kitchen is saved."}</p>
        <div className="detail-actions">
          <button className="button" onClick={signIn}>Sign in</button>
          <button className="button is-quiet" onClick={onLater}>Not now</button>
        </div>
      </section>
    </div>
  );
}
