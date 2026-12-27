import { useState } from "react";
import { useDialog } from "./use-dialog";

const STEPS = {
  iPhone: [
    "Open this page in Safari.",
    "Tap Share. If you don’t see it, tap the button with three dots first.",
    "Scroll down and tap “Add to Home Screen”.",
    "Turn on “Open as Web App”, then tap “Add”.",
  ],
  Android: [
    "Open this page in Chrome.",
    "Tap the three dots at the top.",
    "Tap “Install and create shortcut”, then “Install”.",
  ],
};
type Phone = keyof typeof STEPS;

/** How to give the app its own icon. Checked against Apple's and Google's guides in December 2026. */
export function HomeScreenGuide({ onClose }: { onClose: () => void }) {
  const [phone, setPhone] = useState<Phone>(() => /android/i.test(navigator.userAgent) ? "Android" : "iPhone");
  const dialog = useDialog<HTMLElement>(true, onClose);
  return (
    <div className="modal-backdrop">
      <button type="button" className="modal-backdrop-dismiss" aria-label="Close" onClick={onClose} />
      <section ref={dialog} className="dish-detail home-guide" role="dialog" aria-modal="true" aria-label="Put it on your home screen">
        <button className="modal-close" onClick={onClose} aria-label="Close" />
        {/* eslint-disable-next-line @next/next/no-img-element -- a small fixed picture */}
        <img src="/app-icon/painted-cat-192.png" alt="" width={84} height={84} />
        <h2>Put it on your home screen</h2>
        <p>Then it opens like an app, from its own icon.</p>
        <div className="view-switch" role="group" aria-label="Your phone">
          {(Object.keys(STEPS) as Phone[]).map((name) => (
            <button key={name} aria-pressed={phone === name} onClick={() => setPhone(name)}>{name}</button>
          ))}
        </div>
        <ol>{STEPS[phone].map((step) => <li key={step}>{step}</li>)}</ol>
        <p>The first time you open it from the icon, you may need to sign in once more.</p>
      </section>
    </div>
  );
}
