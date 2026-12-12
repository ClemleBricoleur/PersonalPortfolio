// Geography of the globe: the land, the borders, and the spreading of points
// that would overlap on screen. Pure functions and data.
import { feature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesTopology from 'world-atlas/countries-110m.json';

/**
 * Countries from Natural Earth at 1:110 million (public domain), packaged by
 * world-atlas as TopoJSON: a compact format where a border shared by two
 * countries is stored once (38 KB gzipped). The file holds two layers: the
 * countries, and the land as a whole (the countries merged).
 *
 * world-atlas ships JSON without types: TypeScript infers `type: string`
 * where the TopoJSON types expect the literal "Topology", and refuses the
 * file. The package documents this format, so we state it here once; the
 * double cast (through `unknown`) is the way TypeScript asks us to say "trust
 * me" about data it cannot check.
 * https://github.com/topojson/world-atlas
 */
const topology = countriesTopology as unknown as Topology<{
  countries: GeometryCollection;
  land: GeometryCollection;
}>;

/** The land, as GeoJSON (the format react-globe.gl draws): one shape per continent or island. */
export const land = feature(topology, topology.objects.land);

/**
 * The borders between countries, as lines of [longitude, latitude] points.
 * mesh() keeps each shared edge once; the filter keeps only the edges shared
 * by two different countries (a !== b), so the coastlines, which the land
 * already draws, are left out.
 */
const borders = mesh(topology, topology.objects.countries, (a, b) => a !== b).coordinates;

/** A point in the 3D scene. */
interface Coords {
  x: number;
  y: number;
  z: number;
}

/**
 * The borders as one flat list of segments: x, y, z of the start of the
 * first segment, then of its end, then of the start of the next one… three.js
 * draws such a list as a single object (LineSegments): one call to the
 * graphics card at each frame, where the 159 separate lines of the borders
 * would take 159. `toCoords` places a point of the globe in the scene.
 */
export function borderSegments(toCoords: (lng: number, lat: number) => Coords): Float32Array {
  const values: number[] = [];
  for (const line of borders) {
    for (let i = 1; i < line.length; i++) {
      for (const [lng, lat] of [line[i - 1], line[i]]) {
        const { x, y, z } = toCoords(lng, lat);
        values.push(x, y, z);
      }
    }
  }
  return new Float32Array(values);
}

/** A point on screen, and whether it is on the visible side of the globe. */
export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * Moves apart the visible points that are closer than `gap` on screen, so
 * that each one stays easy to hover and tap. Le Mans and Nantes are 170 km
 * apart: a few pixels at the scale of a globe. WCAG 2.2 (2.5.8) asks for
 * 24 px targets, or targets whose centers are at least 24 px apart.
 *
 * Each pair that is too close is pushed apart along the line that joins
 * them, half the missing distance each. Pushing one pair can bring another
 * one closer, so the pass runs a few times. Hidden points neither move nor
 * push. Returns new objects: the input is left as it is.
 */
export function spread(points: readonly ScreenPoint[], gap: number, rounds = 4): ScreenPoint[] {
  const result = points.map((point) => ({ ...point }));
  for (let round = 0; round < rounds; round++) {
    for (const [i, a] of result.entries()) {
      for (const b of result.slice(i + 1)) {
        if (!a.visible || !b.visible) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= gap) continue;
        // Unit vector from a to b; two points on the very same spot are
        // pushed apart sideways.
        const [ux, uy] = distance === 0 ? [1, 0] : [dx / distance, dy / distance];
        const push = (gap - distance) / 2;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }
  }
  return result;
}

/** The visitor asked their system to reduce motion: jump instead of animating. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
