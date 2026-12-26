import type { KitchenState } from "./plan";

/** What this browser remembers about its copy of the kitchen. */
export type SyncNote = { account: string; revision: number; dirty: boolean };
export type SavedKitchen = { account: string; email?: string; revision: number; state: KitchenState | null };
export type LoadChoice = "saved" | "device" | "ask";

const sameKitchen = (a: KitchenState, b: KitchenState) =>
  (["dishes", "plan", "pantryItems", "checkedItems", "seed"] as const)
    .every((key) => JSON.stringify(a[key]) === JSON.stringify(b[key]));

/**
 * Decides which copy to open once the saved kitchen has really been read.
 * A copy with changes the other one lacks is never dropped without asking.
 */
export function chooseKitchen(device: KitchenState | null, note: SyncNote | null, saved: SavedKitchen): LoadChoice {
  if (!device || (note && note.account !== saved.account)) return "saved";
  if (!saved.state) return device.dishes.length ? "device" : "saved";
  if (sameKitchen(device, saved.state)) return "saved";
  if (note) {
    if (!note.dirty) return "saved";
    return note.revision === saved.revision ? "device" : "ask";
  }
  const savedIds = new Set(saved.state.dishes.map((dish) => dish.id));
  return device.dishes.some((dish) => !savedIds.has(dish.id)) ? "ask" : "saved";
}

export function keepBothKitchens(saved: KitchenState, device: KitchenState): KitchenState {
  const savedIds = new Set(saved.dishes.map((dish) => dish.id));
  return { ...saved, dishes: [...saved.dishes, ...device.dishes.filter((dish) => !savedIds.has(dish.id))] };
}
