// The globe of the home page, heavy part: a 3D globe drawn with WebGL by
// react-globe.gl (built on three.js). Loaded on demand by WebGLGlobe.tsx.
//
// The places are not drawn in 3D: they are HTML links that the library keeps
// over their spot on the globe (its "HTML elements" layer). They can then be
// reached with the Tab key, read by screen readers, and styled with CSS.
import { useStore } from '@nanostores/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DirectionalLight,
  LineBasicMaterial,
  LineSegments,
  MeshLambertMaterial,
  SRGBColorSpace,
} from 'three';
import { cardId, isGlobePoint, type GlobeProps } from './data';
import { borderSegments, coastDistance, drawLand, prefersReducedMotion, spread } from './geo';
import styles from './globe.module.css';
import { $activePlace, pointHandlers } from './store';
import { useMediaQuery } from './useMediaQuery';

/** Distance of the camera, in globe radii above the surface: the globe fills ~85% of the frame. */
const ALTITUDE = 1.7;
/**
 * Smallest distance between the centers of two targets, in CSS pixels: the
 * width of a link (2rem, see globe.module.css). Two links can then overlap
 * by a corner at most, and each keeps more than 24 × 24 px of its own. At
 * 24 px apart, two 32 px links covered each other too much (WCAG 2.5.8).
 * The targets are invisible: they move as far as needed.
 */
const GAP = 32;
/**
 * Smallest distance between the centers of two dots, in CSS pixels: the
 * width of a dot with its ring (0.75rem + 2 × 2 px, see globe.module.css).
 * Two dots then touch at most, if the coast leaves them room (COAST_SHARE).
 */
const DOT_GAP = 16;
/**
 * How far a dot may move toward the nearest coast, as a share of the way:
 * its center stays on land, with a margin. Nantes is 52 km from the coast of
 * the map, so its dot moves 39 km at most; Le Mans, 152 km from it, takes
 * the rest of the gap.
 */
const COAST_SHARE = 0.75;
/**
 * Speed of the idle rotation, in the unit of three.js's OrbitControls: 2 is
 * one turn in 30 seconds, so 0.6 is one turn in 100 seconds. Slow enough to
 * read as a calm drift, not as an animation that asks to be watched.
 */
const ROTATION_SPEED = 0.6;
/**
 * Where the sun shines from, seen from the camera: from the upper left and
 * about 50° off the line of sight. The light grazes the globe, so its lower
 * right side falls into shade and the disc reads as a sphere.
 */
const SUN_DIRECTION = [-0.6, 0.5, 0.62] as const;
/**
 * Light intensities, as multiples of π: in three.js's physical units, a
 * light of intensity π shows a matte surface facing it at exactly its own
 * color. The ambient light alone (the shaded side) gives 60% of the color;
 * the side facing the sun gets 60% + 50%.
 */
const AMBIENT = 0.6;
const SUN = 0.5;
/**
 * Height of the borders above the sphere, in globe radii: just enough for
 * the graphics card never to hide a line behind the surface it lies on.
 */
const BORDER_ALTITUDE = 0.005;
/**
 * Size of the map painted on the sphere, in pixels (twice as wide as tall,
 * see drawLand()). Sharp enough for a 32rem globe on a 2× screen; it takes
 * about 11 MB of graphics memory (4 bytes a pixel, plus smaller copies the
 * card uses at a distance).
 */
const MAP_WIDTH = 2048;
const MAP_HEIGHT = 1024;

/** The colors of the scene, read from the design tokens. */
interface Palette {
  sea: string;
  land: string;
  border: string;
  /** The border token is translucent: its opacity, from 0 to 1. */
  borderOpacity: number;
  accent: string;
  glow: string;
}

/**
 * WebGL cannot read CSS variables: three.js wants plain colors. A hidden
 * probe element resolves each token (light-dark() included) to its color for
 * the current theme. A 1×1 canvas then converts that color, whatever its
 * notation (oklch…), to rgb(), a notation three.js reads, and an opacity.
 */
function readPalette(): Palette {
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.append(probe);
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

  const read = (token: string): [color: string, opacity: number] => {
    probe.style.color = `var(${token})`;
    const color = getComputedStyle(probe).color;
    if (!context) return [color, 1];
    context.clearRect(0, 0, 1, 1); // a translucent color would blend into the previous one
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    return [`rgb(${red}, ${green}, ${blue})`, alpha / 255];
  };

  const [border, borderOpacity] = read('--color-globe-border');
  const palette = {
    sea: read('--color-globe-sea')[0],
    land: read('--color-globe-land')[0],
    border,
    borderOpacity,
    accent: read('--color-accent')[0],
    glow: read('--color-globe-glow')[0],
  };
  probe.remove();
  return palette;
}

/**
 * The map of the sea and the land, as a texture: a picture that three.js
 * wraps around the sphere. Drawn once, then sent to the graphics card.
 */
function mapTexture(colors: { sea: string; land: string }): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = MAP_WIDTH;
  canvas.height = MAP_HEIGHT;
  const context = canvas.getContext('2d');
  if (context) drawLand(context, colors);
  const texture = new CanvasTexture(canvas);
  // The canvas holds colors as the screen shows them (sRGB). Without this,
  // three.js would read them as linear values and the map would look washed out.
  texture.colorSpace = SRGBColorSpace;
  // Near the edge of the disc, the map is seen at a grazing angle. Anisotropic
  // filtering keeps it sharp there (three.js lowers 8 to what the card allows).
  texture.anisotropy = 8;
  return texture;
}

// An accessor that never changes, defined once. react-globe.gl redraws a
// layer whenever one of its props changes identity: a new arrow function at
// each render would rebuild the points again and again.
/** The library tells which points are behind the globe: hide them with CSS. */
const markBehind = (element: HTMLElement, isVisible: boolean) =>
  element.toggleAttribute('data-behind', !isVisible);

export default function WebGLGlobeScene({ data, labels }: GlobeProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  /** The link of each place, created by the library through createPoint(). */
  const linksRef = useRef(new Map<string, HTMLAnchorElement>());
  /** The borders, our own object in the scene (created in onGlobeReady). */
  const bordersRef = useRef<LineSegments | null>(null);
  const [size, setSize] = useState(0);
  // This component only runs in the browser (WebGLGlobe.tsx loads it after
  // hydration), so it may read the page's styles from the start.
  const [palette, setPalette] = useState(readPalette);
  /** The library has built the scene: its camera and controls exist. */
  const [ready, setReady] = useState(false);
  /** Some of the globe is on screen. */
  const [onScreen, setOnScreen] = useState(true);
  /** The visitor paused the rotation with the button. */
  const [paused, setPaused] = useState(false);
  /** The mouse is over the globe. */
  const [hovered, setHovered] = useState(false);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  // useStore() re-renders the component when the active place changes; the
  // subscription further down handles what is not rendering (the camera).
  const placeActive = useStore($activePlace) !== null;

  // The globe turns on its own only while nobody is looking at it closely:
  // never if the visitor asked for less motion or pressed pause, and not
  // while a card is open or the mouse is over the globe (a moving point is
  // harder to aim at).
  const rotating = !reducedMotion && !paused && !hovered && !placeActive;

  // The canvas needs a size in pixels: the width of the frame (a square).
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize(Math.round(entry.contentRect.width));
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // The system switches between light and dark: read the colors again.
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setPalette(readPalette());
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  // The library draws the scene again at every frame, even when nothing
  // moves. In a background tab the browser stops it by itself (it pauses
  // requestAnimationFrame); a globe scrolled out of view, though, would keep
  // the processor and the graphics card busy. Stop drawing while it is off
  // screen.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setOnScreen(entry.isIntersecting);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  // How far each dot may move from its city, in degrees of arc. The map never
  // changes: measured once.
  const reach = useMemo(
    () => data.points.map((point) => coastDistance(point.lng, point.lat) * COAST_SHARE),
    [data.points],
  );

  // Spreads the places that overlap on screen (Le Mans and Nantes), twice
  // over: the links, invisible 32 px circles, until they are 32 px apart
  // (GAP); the dots, a little, each within its room (DOT_GAP). The CSS places
  // each dot inside its moved link (globe.module.css).
  const spreadPoints = useCallback(() => {
    const globe = globeRef.current;
    const links = linksRef.current;
    if (!globe || links.size === 0) return;
    const projected = data.points.map((point, i) => {
      const at = globe.getScreenCoords(point.lat, point.lng);
      // The room of the dot, in pixels: what its reach covers on screen now,
      // toward the north and toward the east. The shorter of the two: near
      // the edge of the disc, the globe squeezes the map in one direction.
      const degrees = reach[i] ?? 0;
      const north = globe.getScreenCoords(point.lat + degrees, point.lng);
      const east = globe.getScreenCoords(
        point.lat,
        point.lng + degrees / Math.cos((point.lat * Math.PI) / 180),
      );
      return {
        ...at,
        visible: !links.get(point.id)?.parentElement?.hasAttribute('data-behind'),
        room: Math.min(
          Math.hypot(north.x - at.x, north.y - at.y),
          Math.hypot(east.x - at.x, east.y - at.y),
        ),
      };
    });
    const targets = spread(
      projected.map(({ x, y, visible }) => ({ x, y, visible })),
      GAP,
    );
    const dots = spread(projected, DOT_GAP);
    data.points.forEach((point, i) => {
      const link = links.get(point.id);
      const [from, target, dot] = [projected[i], targets[i], dots[i]];
      if (!link || !from || !target || !dot) return;
      // Written at every frame: only touch the style when a value changes.
      for (const [name, value] of [
        ['--hit-x', `${target.x - from.x}px`],
        ['--hit-y', `${target.y - from.y}px`],
        ['--dot-x', `${dot.x - from.x}px`],
        ['--dot-y', `${dot.y - from.y}px`],
      ] as const) {
        if (link.style.getPropertyValue(name) !== value) link.style.setProperty(name, value);
      }
    });
  }, [data.points, reach]);

  useEffect(() => {
    const globe = ready ? globeRef.current : undefined;
    if (!globe) return;
    if (onScreen) {
      globe.resumeAnimation();
      return;
    }
    // Off screen: let the library draw one more frame first. It places the
    // points as it draws, and a globe built off screen may not have drawn
    // any yet. Its frame was requested before this one, so it runs first.
    // Then stop, and spread the points once: the camera no longer moves.
    // A tool that checks the page without scrolling (Lighthouse) finds them
    // where a visitor would.
    const request = requestAnimationFrame(() => {
      globe.pauseAnimation();
      spreadPoints();
    });
    return () => cancelAnimationFrame(request);
  }, [ready, onScreen, spreadPoints]);

  useEffect(() => {
    const controls = ready ? globeRef.current?.controls() : undefined;
    if (controls) controls.autoRotate = rotating;
  }, [ready, rotating]);

  // Highlight the active point, and turn the globe to it when the store asks
  // for it (keyboard focus, tap). subscribe() rather than an effect on the
  // value: it runs exactly once per change, and the links are DOM elements
  // created by the library, so there are only attributes to set and a camera
  // to move.
  useEffect(
    () =>
      $activePlace.subscribe((active) => {
        for (const [place, link] of linksRef.current) {
          link.toggleAttribute('data-active', active?.place === place);
        }
        const point =
          active?.turn && data.points.find((candidate) => candidate.id === active.place);
        if (point) {
          globeRef.current?.pointOfView(
            { lat: point.lat, lng: point.lng },
            prefersReducedMotion() ? 0 : 1000,
          );
        }
      }),
    [data.points],
  );

  // On screen, spread the points at every frame: the camera can move at any
  // time. Off screen, the pause effect above spreads them once.
  useEffect(() => {
    if (!onScreen) return;
    let request = 0;
    const tick = () => {
      spreadPoints();
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [onScreen, spreadPoints]);

  // The map, painted on a matte material that the lights shade: darker as
  // the surface turns away from the sun. Drawn again only when a color
  // changes (theme switch).
  const map = useMemo(
    () => mapTexture({ sea: palette.sea, land: palette.land }),
    [palette.sea, palette.land],
  );
  const globeMaterial = useMemo(() => new MeshLambertMaterial({ map }), [map]);
  // Lines are not shaded: the border's translucency lets the shade of the
  // land show through it.
  const borderMaterial = useMemo(
    () =>
      new LineBasicMaterial({
        color: palette.border,
        transparent: true,
        opacity: palette.borderOpacity,
      }),
    [palette.border, palette.borderOpacity],
  );
  // A material or a texture holds memory on the graphics card until it is
  // disposed of. Disposing of a material leaves its texture alone.
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => () => globeMaterial.dispose(), [globeMaterial]);
  useEffect(() => () => borderMaterial.dispose(), [borderMaterial]);
  // The borders are not a prop of <Globe>: hand the new material to them.
  useEffect(() => {
    if (bordersRef.current) bordersRef.current.material = borderMaterial;
  }, [borderMaterial]);
  const arcColor = useMemo(() => () => palette.accent, [palette.accent]);

  // Called by the library once per place: returns the element it places.
  // The wrapper gets the library's positioning; the link inside gets our own
  // offset (spread), so the two never overwrite each other. useCallback keeps
  // the same function from one render to the next (see the accessors above).
  const createPoint = useCallback((datum: object): HTMLElement => {
    const wrapper = document.createElement('div');
    if (!isGlobePoint(datum)) return wrapper;

    const link = document.createElement('a');
    link.href = datum.href;
    link.className = styles.point;
    link.dataset.place = datum.id;
    link.setAttribute('aria-describedby', cardId(datum.id));
    const dot = document.createElement('span');
    dot.className = styles.dot;
    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.textContent = datum.label; // textContent: the label is text, never HTML
    link.append(dot, label);

    const handlers = pointHandlers(datum.id);
    link.addEventListener('pointerdown', handlers.onPointerDown);
    link.addEventListener('pointerenter', handlers.onPointerEnter);
    link.addEventListener('pointerleave', handlers.onPointerLeave);
    link.addEventListener('focus', () => handlers.onFocus({ currentTarget: link }));
    link.addEventListener('blur', handlers.onBlur);
    link.addEventListener('click', handlers.onClick);

    linksRef.current.set(datum.id, link);
    wrapper.append(link);
    return wrapper;
  }, []);

  function onGlobeReady() {
    const globe = globeRef.current;
    if (!globe) return;
    // Start where the journey starts: its first place (Le Mans), so Europe
    // faces the visitor. The idle rotation then moves the view westward,
    // over the Atlantic to Montréal, then the Pacific to Ansan: the places
    // come into view in the order of the journey.
    const [start] = data.points;
    if (start) globe.pointOfView({ lat: start.lat, lng: start.lng, altitude: ALTITUDE }, 0);

    const controls = globe.controls();
    controls.enableZoom = false; // the mouse wheel keeps scrolling the page
    controls.enablePan = false;
    controls.autoRotateSpeed = ROTATION_SPEED;
    // OrbitControls sets touch-action: none, which traps the page under the
    // finger on a phone. pan-y: a vertical swipe scrolls, a horizontal one turns.
    controls.domElement?.style.setProperty('touch-action', 'pan-y');

    // Lighting: a soft light from everywhere, so the shaded side stays
    // readable, and a sun that grazes the globe. The sun and its target both
    // ride on the camera: the light keeps the same direction on screen while
    // the globe turns, like a lamp in the room. A light only counts if it is
    // part of the scene, hence the camera added to it.
    const camera = globe.camera();
    const sun = new DirectionalLight(0xffffff, SUN * Math.PI);
    sun.position.set(...SUN_DIRECTION);
    camera.add(sun, sun.target);
    globe.scene().add(camera);
    globe.lights([new AmbientLight(0xffffff, AMBIENT * Math.PI)]); // replaces the library's own

    // The borders. The library's paths layer would make one object per line,
    // 159 of them, each drawn separately at every frame: we draw them as one
    // (see borderSegments()). getCoords() places a point the way the library
    // places its map, so the borders sit exactly on the painted land.
    const positions = borderSegments((lng, lat) => globe.getCoords(lat, lng, BORDER_ALTITUDE));
    const geometry = new BufferGeometry().setAttribute(
      'position',
      new BufferAttribute(positions, 3),
    );
    bordersRef.current = new LineSegments(geometry, borderMaterial);
    globe.scene().add(bordersRef.current);

    // The canvas is decoration: the links carry the meaning.
    globe.renderer().domElement.setAttribute('aria-hidden', 'true');
    setReady(true);
  }

  return (
    <div className={styles.scene}>
      <div
        ref={rootRef}
        className={styles.globe}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') setHovered(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') setHovered(false);
        }}
      >
        {size > 0 && (
          <Globe
            ref={globeRef}
            // No entrance: by default, the scene grows from a dot while
            // spinning a full turn (1.2 s), whatever the visitor's motion
            // settings. Paused in the middle (built off screen), it stayed a
            // dot, with every point piled at its center.
            animateIn={false}
            width={size}
            height={size}
            backgroundColor="rgba(0, 0, 0, 0)"
            globeMaterial={globeMaterial}
            atmosphereColor={palette.glow}
            atmosphereAltitude={0.12}
            arcsData={data.arcs}
            arcColor={arcColor}
            arcStroke={0.5}
            // Height of an arc, relative to its length: Montréal → Ansan is long
            // enough to rise out of the frame at the default (0.5).
            arcAltitudeAutoScale={0.2}
            htmlElementsData={data.points}
            htmlElement={createPoint}
            htmlElementVisibilityModifier={markBehind}
            htmlTransitionDuration={0}
            enablePointerInteraction={false}
            onGlobeReady={onGlobeReady}
          />
        )}
      </div>

      {/* Content that moves on its own for more than 5 seconds needs a way to
          stop it (WCAG 2.2.2). Its name changes with its action, like the
          play button of a video. Without rotation, no button. */}
      {!reducedMotion && (
        <button type="button" className={styles.toggle} onClick={() => setPaused(!paused)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h3.5v14H7zm6.5 0H17v14h-3.5z" />}
          </svg>
          <span className="visually-hidden">{paused ? labels.resume : labels.pause}</span>
        </button>
      )}
    </div>
  );
}
