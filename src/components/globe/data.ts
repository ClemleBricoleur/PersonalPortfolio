// What the globe exchanges with the rest of the page.
//
// The data is computed at build time by buildGlobeData() (src/lib/graph.ts)
// and passed to the island as props. Astro serializes island props to JSON
// in the page's HTML: only plain strings and numbers here, no Date and no
// content entry. This file imports nothing from the server side, so both the
// build and the browser can use it.

/** A place of the journey: a point on the globe and a link to its page. */
export interface GlobePoint {
  id: string;
  lat: number;
  lng: number;
  /** "Montréal, Canada", in the page's language: the name of the link. */
  label: string;
  /** Address of the place's page. */
  href: string;
}

/** A move from one school to the next, drawn as an arc. */
export interface GlobeArc {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  /** The school the arc arrives at. */
  educationId: string;
}

export interface GlobeData {
  /** In the order of the journey: also the order of the Tab key. */
  points: GlobePoint[];
  arcs: GlobeArc[];
}

/** Text of the globe's controls, in the page's language. */
export interface GlobeLabels {
  /** Name of the button that pauses the rotation… */
  pause: string;
  /** …and of the same button once the rotation is paused. */
  resume: string;
}

/** Props of the island: plain data, which Astro writes into the page as JSON. */
export interface GlobeProps {
  data: GlobeData;
  labels: GlobeLabels;
}

/** Narrows the `object` that react-globe.gl hands to its callbacks back to a point. */
export function isGlobePoint(value: object): value is GlobePoint {
  return 'id' in value && 'href' in value && 'lat' in value && 'lng' in value;
}

/**
 * Id of the card of a place. The point's link names it in aria-describedby,
 * so screen readers read the card's text after the link.
 */
export function cardId(place: string): string {
  return `globe-card-${place}`;
}
