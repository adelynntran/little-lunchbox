import { useEffect, useSyncExternalStore } from "react";
import { LANGUAGES, type Language } from "./words";

const KEY = "little-lunchbox-language";
const listeners = new Set<() => void>();

/** The one picked before, or else the language of the phone or computer. */
function read(): Language {
  let picked: string | null = null;
  try { picked = localStorage.getItem(KEY); } catch { /* A browser that stores nothing still gets its own language. */ }
  return picked === "vi" || picked === "en" ? picked : navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => { listeners.delete(listener); window.removeEventListener("storage", listener); };
}

let unsaved: Language | null = null;
const getLanguage = () => unsaved ?? read();

export function setLanguage(language: Language) {
  try { localStorage.setItem(KEY, language); } catch { unsaved = language; }
  listeners.forEach((listener) => listener());
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, getLanguage, () => "en" as const);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return language;
}

export const useWords = () => LANGUAGES[useLanguage()];
