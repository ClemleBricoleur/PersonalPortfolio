// Geography of the globe: the map of the land, the borders, the distance to
// the coast, and the spreading of points that would overlap on screen. Data,
// and functions that only compute or draw what they are given.
import { geoEquirectangular, geoPath } from 'd3-geo';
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

/** The land, as GeoJSON: one shape per continent or island (124 of them). */
const land = feature(topology, topology.objects.land);

/**
 * Paints the whole world, flat, on a canvas: the sea, then the land over it.
 * The scene wraps this picture around the sphere (a texture), so the land
 * costs one image, drawn once, instead of 124 shapes cut into triangles in 3D
 * at every page load.
 *
 * Equirectangular projection: longitude becomes x and latitude becomes y, in
 * a straight line. It is the layout of the world maps that react-globe.gl
 * wraps around its sphere (globeImageUrl): the left edge is the antimeridian
 * (180° W), the middle is Greenwich, and the picture is twice as wide as it
 * is tall.
 */
export function drawLand(
  context: CanvasRenderingContext2D,
  colors: { sea: string; land: string },
): void {
  const { width, height } = context.canvas;
  // fitSize() picks the scale and offset that make the whole sphere fill the
  // canvas, with no arithmetic of ours.
  const projection = geoEquirectangular().fitSize([width, height], { type: 'Sphere' });
  // Given a canvas context, geoPath() draws into it rather than returning SVG.
  // It also cuts the shapes that cross the antimeridian (eastern Russia, Fiji),
  // which would otherwise streak across the whole map.
  const path = geoPath(projection, context);

  context.fillStyle = colors.sea;
  context.fillRect(0, 0, width, height);
  context.fillStyle = colors.land;
  context.beginPath();
  path(land);
  context.fill();
}

/**
 * The borders between countries, as lines of [longitude, latitude] points.
 * mesh() keeps each shared edge once; the filter keeps only the edges shared
 * by two different countries (a !== b), so the coastlines, which the land
 * already draws, are left out.
 */
const borders = mesh(topology, topology.objects.countries, (a, b) => a !== b).coordinates;

/** The coasts of the map: the edges of the land, as lines of [longitude, latitude] points. */
const coasts = mesh(topology, topology.objects.land).coordinates;

/**
 * How far a place is from the nearest coast of the map, in degrees of arc
 * (1° ≈ 111 km). A dot moved less than that from its city crosses no coast:
 * a city on land stays on land.
 *
 * Measured on a flat map centered on the place, where a degree of longitude
 * is worth cos(latitude) of a degree of latitude: a few percent off within a
 * few hundred kilometers, which is all that matters here. 5,000 points of
 * coast: about 1 ms a place, once.
 */
export function coastDistance(lng: number, lat: number): number {
  const shrink = Math.cos((lat * Math.PI) / 180);
  // How far east of the place: the difference of longitude brought back
  // between −180° and 180°, then shrunk to degrees of latitude.
  const east = (x: number) => (((((x - lng) % 360) + 540) % 360) - 180) * shrink;
  let nearest = Infinity;
  for (const line of coasts) {
    for (let i = 1; i < line.length; i++) {
      const [[aLng, aLat], [bLng, bLat]] = [line[i - 1], line[i]];
      // How far north of the place. If both ends of the segment are further
      // north (or further south) than the nearest coast found so far, it
      // cannot be nearer: most of the world is skipped here.
      const [ay, by] = [aLat - lat, bLat - lat];
      if (Math.min(ay, by) > nearest || Math.max(ay, by) < -nearest) continue;
      const [ax, bx] = [east(aLng), east(bLng)];
      // A segment on the far side of the world, cut in two by the wrap: its
      // ends are at either edge of the flat map, never near the place.
      if (Math.abs(bx - ax) > 180 * shrink) continue;
      // The closest point of the segment to the place (the origin): the
      // projection of the origin on the segment, kept between its two ends.
      const [sx, sy] = [bx - ax, by - ay];
      const t = Math.min(1, Math.max(0, -(ax * sx + ay * sy) / (sx * sx + sy * sy || 1)));
      nearest = Math.min(nearest, Math.hypot(ax + t * sx, ay + t * sy));
    }
  }
  return nearest;
}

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
  /** How far the point may move, in pixels. No limit if left out. */
  room?: number;
}

/**
 * The share of a push that falls on a point with `own` room, next to a point
 * with `other` room: in proportion to their room, so the point with the
 * least room moves the least.
 */
function shareOf(own: number, other: number): number {
  if (own === other) return 0.5; // the same room, or both without limit
  if (own === Infinity) return 1;
  if (other === Infinity) return 0;
  return own / (own + other);
}

/**
 * Moves apart the visible points that are closer than `gap` on screen. Le
 * Mans and Nantes are 170 km apart: a few pixels at the scale of a globe.
 *
 * Each pair that is too close is pushed apart along the line that joins
 * them, each point by a share of the missing distance (see shareOf()), and
 * never further than its room: when both have used it up, the pair stays
 * closer than `gap`. Pushing one pair can bring another one closer, so the
 * pass runs a few times. Hidden points neither move nor push. Returns new
 * objects: the input is left as it is.
 */
export function spread(points: readonly ScreenPoint[], gap: number, rounds = 4): ScreenPoint[] {
  const moving = points.map((from) => ({ from, to: { ...from } }));
  // How far a point can still go: its room, less the way it has come.
  const roomLeft = ({ from, to }: (typeof moving)[number]) =>
    Math.max(0, (from.room ?? Infinity) - Math.hypot(to.x - from.x, to.y - from.y));
  for (let round = 0; round < rounds; round++) {
    for (const [i, a] of moving.entries()) {
      for (const b of moving.slice(i + 1)) {
        if (!a.to.visible || !b.to.visible) continue;
        const dx = b.to.x - a.to.x;
        const dy = b.to.y - a.to.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= gap) continue;
        // Unit vector from a to b; two points on the very same spot are
        // pushed apart sideways.
        const [ux, uy] = distance === 0 ? [1, 0] : [dx / distance, dy / distance];
        const [roomA, roomB] = [roomLeft(a), roomLeft(b)];
        const push = Math.min(gap - distance, roomA + roomB);
        const pushA = push * shareOf(roomA, roomB);
        const pushB = push - pushA;
        a.to.x -= ux * pushA;
        a.to.y -= uy * pushA;
        b.to.x += ux * pushB;
        b.to.y += uy * pushB;
      }
    }
  }
  return moving.map(({ to }) => to);
}

/** The visitor asked their system to reduce motion: jump instead of animating. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
