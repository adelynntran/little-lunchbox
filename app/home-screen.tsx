import { useState } from "react";
import { useDialog } from "./use-dialog";
import { useWords } from "./use-words";
import type { Words } from "./words";

type Phone = keyof Words["homeScreenSteps"];

/** How to give the app its own icon. Checked against Apple's and Google's guides in December 2026. */
export function HomeScreenGuide({ onClose }: { onClose: () => void }) {
  const [phone, setPhone] = useState<Phone>(() => /android/i.test(navigator.userAgent) ? "Android" : "iPhone");
  const t = useWords();
  const dialog = useDialog<HTMLElement>(true, onClose);
  return (
    <div className="modal-backdrop">
      <button type="button" className="modal-backdrop-dismiss" aria-label={t.close} onClick={onClose} />
      <section ref={dialog} className="dish-detail home-guide" role="dialog" aria-modal="true" aria-label={t.homeScreen}>
        <button className="modal-close" onClick={onClose} aria-label={t.close} />
        {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed picture */}
        <img src="/app-icon/painted-cat-192.png" alt="" width={84} height={84} />
        <h2>{t.homeScreen}</h2>
        <p>{t.homeScreenWhy}</p>
        <div className="view-switch" role="group" aria-label={t.yourPhone}>
          {(Object.keys(t.homeScreenSteps) as Phone[]).map((name) => (
            <button key={name} aria-pressed={phone === name} onClick={() => setPhone(name)}>{name}</button>
          ))}
        </div>
        <ol>{t.homeScreenSteps[phone].map((step) => <li key={step}>{step}</li>)}</ol>
        <p>{t.homeScreenSignIn}</p>
      </section>
    </div>
  );
}
