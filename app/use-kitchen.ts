import { useCallback, useEffect, useRef, useState } from "react";
import { chooseKitchen, keepBothKitchens, type SavedKitchen, type SyncNote } from "./kitchen-sync";
import { buildWeek, type KitchenState, type SyncStatus } from "./plan";

const PARTS = { dishes: "dishes", plan: "plan", pantryItems: "pantry", checkedItems: "checked", seed: "seed" } as const;
const NOTE_KEY = "little-lunchbox-sync";
const emptyKitchen = (): KitchenState => ({ dishes: [], plan: buildWeek([]), pantryItems: [], checkedItems: [], seed: 0 });

function readJson<T>(key: string): T | null {
  try {
    const text = localStorage.getItem(key);
    return text ? JSON.parse(text) as T : null;
  } catch {
    return null;
  }
}

function readDevice(): KitchenState | null {
  const dishes = readJson<KitchenState["dishes"]>("little-lunchbox-dishes");
  const plan = readJson<KitchenState["plan"]>("little-lunchbox-plan");
  if (!dishes || !plan) return null;
  return {
    dishes,
    plan,
    pantryItems: readJson<string[]>("little-lunchbox-pantry") ?? [],
    checkedItems: readJson<string[]>("little-lunchbox-checked") ?? [],
    seed: readJson<number>("little-lunchbox-seed") ?? 0,
  };
}

function writeDevice(kitchen: KitchenState) {
  for (const part of Object.keys(PARTS) as (keyof typeof PARTS)[]) {
    localStorage.setItem(`little-lunchbox-${PARTS[part]}`, JSON.stringify(kitchen[part]));
  }
}

const readNote = () => readJson<SyncNote>(NOTE_KEY);
const writeNote = (note: SyncNote) => localStorage.setItem(NOTE_KEY, JSON.stringify(note));

/** True while this browser holds changes that have not reached the saved kitchen. */
export function hasUnsavedChanges() {
  const note = readNote();
  return note ? note.dirty : !!readDevice()?.dishes.length;
}

/** After signing out, the next person at this browser finds nothing. Someone else's unsaved changes stay for them. */
export function forgetKitchen() {
  for (const part of Object.values(PARTS)) localStorage.removeItem(`little-lunchbox-${part}`);
  localStorage.removeItem(NOTE_KEY);
  localStorage.removeItem("little-lunchbox-before-choice");
}

export type KitchenConflict = { device: KitchenState; saved: KitchenState };

/**
 * Keeps the kitchen on screen, in this browser and online in step.
 * Nothing is sent online until the saved kitchen has been read, and every save names the
 * revision it is based on, so the server can refuse to replace something newer.
 */
export function useKitchen(tidy: (kitchen: KitchenState) => KitchenState) {
  const [kitchen, setKitchen] = useState<KitchenState>(emptyKitchen);
  const [opened, setOpened] = useState(false);
  const [status, setStatus] = useState<SyncStatus>("loading");
  const [conflict, setConflict] = useState<KitchenConflict | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const current = useRef<KitchenState | null>(null);
  const online = useRef<{ account: string; revision: number } | null>(null);
  const busy = useRef(false);
  const waiting = useRef(false);
  const tidyRef = useRef(tidy);

  const show = useCallback((next: KitchenState) => {
    current.current = next;
    setKitchen(next);
    setOpened(true);
  }, []);

  /** Sends the kitchen on screen. "stale" means the online copy is newer, "signin" that the login ran out. */
  const send = useCallback(async (): Promise<"done" | "stale" | "signin"> => {
    while (online.current && current.current) {
      const sent = current.current;
      setStatus("saving");
      const response = await fetch("/api/state", {
        method: "PUT",
        credentials: "same-origin",
        redirect: "manual",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...sent, baseRevision: online.current.revision }),
      });
      if (response.status === 409) return "stale";
      if (response.type === "opaqueredirect") return "signin";
      if (!response.ok) throw new Error("Could not save");
      const { revision } = await response.json() as { revision: number };
      online.current = { ...online.current, revision };
      const changedMeanwhile = current.current !== sent;
      writeNote({ ...online.current, dirty: changedMeanwhile });
      if (!changedMeanwhile) break;
    }
    setStatus("synced");
    return "done";
  }, []);

  const sync = useCallback(async () => {
    if (busy.current) {
      waiting.current = true;
      return;
    }
    busy.current = true;
    try {
      do {
        waiting.current = false;
        if (online.current && readNote()?.dirty && await send() === "done") continue;

        const response = await fetch("/api/state", { cache: "no-store", credentials: "same-origin", redirect: "manual" });
        if (response.type === "opaqueredirect") {
          online.current = null;
          setStatus("signin");
          if (!current.current) show(tidyRef.current(readDevice() ?? emptyKitchen()));
          return;
        }
        if (response.status === 401) {
          online.current = null;
          setStatus("local");
          if (!current.current) show(tidyRef.current(readDevice() ?? emptyKitchen()));
          return;
        }
        if (!response.ok) throw new Error("Could not open the saved kitchen");

        const saved = await response.json() as SavedKitchen;
        setEmail(saved.email ?? null);
        const note = readNote();
        const device = readDevice();
        if (note && note.account !== saved.account && note.dirty && device) {
          // Someone else's unsaved changes stay in this browser, out of this person's kitchen.
          localStorage.setItem(`little-lunchbox-unsaved-${note.account}`, JSON.stringify(device));
        }
        const choice = chooseKitchen(device, note, saved);
        if (choice === "ask" && device && saved.state) {
          online.current = null;
          if (!current.current) show(device);
          setConflict({ device, saved: saved.state });
          return;
        }

        online.current = { account: saved.account, revision: saved.revision };
        if (choice === "device" && device) {
          if (!current.current) show(tidyRef.current(device));
          writeNote({ ...online.current, dirty: true });
          if (await send() !== "done") waiting.current = true;
        } else {
          const next = tidyRef.current(saved.state ?? emptyKitchen());
          const tidied = !!saved.state && next !== saved.state;
          writeDevice(next);
          writeNote({ ...online.current, dirty: tidied });
          show(next);
          setStatus("synced");
          if (tidied) waiting.current = true;
        }
      } while (waiting.current);
    } catch {
      online.current = null;
      setStatus("offline");
      if (!current.current) show(readDevice() ?? emptyKitchen());
    } finally {
      busy.current = false;
    }
  }, [send, show]);

  const update = useCallback((change: (kitchen: KitchenState) => KitchenState) => {
    if (!current.current) return;
    const next = change(current.current);
    if (next === current.current) return;
    current.current = next;
    setKitchen(next);
    writeDevice(next);
    const note = readNote();
    if (online.current) writeNote({ ...online.current, dirty: true });
    else if (note) writeNote({ ...note, dirty: true });
  }, []);

  const resolveConflict = useCallback((keep: "saved" | "device" | "both") => {
    if (!conflict) return;
    localStorage.setItem("little-lunchbox-before-choice", JSON.stringify(conflict.device));
    setConflict(null);
    void (async () => {
      try {
        const response = await fetch("/api/state", { cache: "no-store", credentials: "same-origin", redirect: "manual" });
        if (!response.ok) throw new Error("Could not open the saved kitchen");
        const saved = await response.json() as SavedKitchen;
        const savedState = saved.state ?? emptyKitchen();
        const next = keep === "saved" ? savedState : keep === "device" ? conflict.device : keepBothKitchens(savedState, conflict.device);
        online.current = { account: saved.account, revision: saved.revision };
        writeDevice(next);
        writeNote({ ...online.current, dirty: keep !== "saved" });
        show(next);
        await sync();
      } catch {
        setConflict(conflict);
      }
    })();
  }, [conflict, show, sync]);

  useEffect(() => {
    void (async () => {
      if (process.env.NODE_ENV === "development" && window.location.search === "?sample") {
        await (await import("./sample-kitchen")).fillEmptyKitchen();
      }
      await sync();
    })();
    const onReturn = () => { if (document.visibilityState === "visible") void sync(); };
    const retry = window.setInterval(() => { if (!online.current && readNote()?.dirty) void sync(); }, 30_000);
    window.addEventListener("online", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.clearInterval(retry);
      window.removeEventListener("online", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [sync]);

  useEffect(() => {
    if (!opened || !online.current || !readNote()?.dirty) return;
    const timer = window.setTimeout(() => void sync(), 700);
    return () => window.clearTimeout(timer);
  }, [kitchen, opened, sync]);

  return { kitchen, update, opened, status, email, conflict, resolveConflict, retry: sync };
}
