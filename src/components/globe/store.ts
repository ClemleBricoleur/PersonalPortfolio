// Shared state between the globe island (React) and the cards of the places,
// which Astro renders as plain HTML next to it.
//
// A nanostores "atom" is a tiny observable value: anyone can read it (.get()),
// change it (.set()) or be told when it changes (.subscribe()). The island
// reads it with useStore(), which re-renders the component on each change; the
// <script> of PlacesGlobe.astro subscribes to it to show the right card.
// Both bundles import this same module, so they share one atom.
// https://docs.astro.build/en/recipes/sharing-state-islands/
import { atom } from 'nanostores';

export interface ActivePlace {
  /** Id of the place whose card is shown. */
  place: string;
  /**
   * Whether the globe should turn to the place. Yes for the keyboard and a
   * tap, which may reach a place on the far side; no for the mouse, which
   * points at a visible place (moving the globe under it would be jarring).
   * The globe turns in its own subscription: an animation is a side effect,
   * which React keeps out of rendering.
   */
  turn: boolean;
}

/** The place under the pointer or the keyboard focus; null when there is none. */
export const $activePlace = atom<ActivePlace | null>(null);

/** Whether `place` is the active one. */
export function isActive(place: string): boolean {
  return $activePlace.get()?.place === place;
}

/**
 * The events a point listens to. One link per place:
 *   - mouse: hovering shows the card, a click opens the place's page;
 *   - keyboard: focusing shows the card and turns the globe to the place,
 *     Enter opens the page;
 *   - touch: there is no hover, so a first tap shows the card and turns the
 *     globe; a second tap (or a tap on the card) opens the page.
 * The handlers only write to the store. The parameter types only ask for
 * what each handler reads: React's events and the DOM's events both fit.
 */
export function pointHandlers(place: string) {
  // Kind of pointer behind the next click. A keyboard "click" (Enter) comes
  // with no pointerdown before it: it counts as a mouse click.
  let pointer = 'mouse';
  const activate = (turn: boolean) => $activePlace.set({ place, turn });

  return {
    onPointerDown(event: { pointerType: string }) {
      pointer = event.pointerType;
    },
    onPointerEnter(event: { pointerType: string }) {
      if (event.pointerType === 'mouse') activate(false);
    },
    onPointerLeave(event: { pointerType: string }) {
      if (event.pointerType === 'mouse' && isActive(place)) $activePlace.set(null);
    },
    onFocus(event: { currentTarget: Element }) {
      // :focus-visible matches a focus that came from the keyboard, not the
      // one some browsers give a link on click or tap.
      if (event.currentTarget.matches(':focus-visible')) activate(true);
    },
    onBlur() {
      if (isActive(place)) $activePlace.set(null);
    },
    onClick(event: { preventDefault(): void }) {
      const firstTap = pointer !== 'mouse' && !isActive(place);
      pointer = 'mouse';
      if (firstTap) {
        event.preventDefault(); // stay on the page: show the card first
        activate(true);
      }
    },
  };
}
