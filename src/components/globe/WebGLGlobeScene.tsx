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
  DirectionalLight,
  DoubleSide,
  LineBasicMaterial,
  LineSegments,
  MeshLambertMaterial,
} from 'three';
import { cardId, isGlobePoint, type GlobeProps } from './data';
import { borderSegments, land, prefersReducedMotion, spread } from './geo';
import styles from './globe.module.css';
import { $activePlace, pointHandlers } from './store';
import { useMediaQuery } from './useMediaQuery';

/** Distance of the camera, in globe radii above the surface: the globe fills ~85% of the frame. */
const ALTITUDE = 1.7;
/** Smallest distance between the centers of two points, in CSS pixels. */
const GAP = 24;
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
/** Heights above the surface, in globe radii: the borders lie on the land. */
const LAND_ALTITUDE = 0.004;
const BORDER_ALTITUDE = 0.005;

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

// Accessors that never change, defined once. react-globe.gl redraws a layer
// whenever one of its props changes identity: a new arrow function at each
// render would rebuild the land and the points again and again.
// No color means "do not build it": the land is a flat cap, with no sides
// (walls down to the sea) and no outline. A transparent color would still
// build the sides and draw them, invisible, 124 times per frame.
const noSides = () => '';
const noStroke = () => false;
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

  useEffect(() => {
    const globe = ready ? globeRef.current : undefined;
    if (onScreen) globe?.resumeAnimation();
    else globe?.pauseAnimation();
  }, [ready, onScreen]);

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

  // Spread the points that overlap on screen (Le Mans and Nantes), at every
  // frame, since the camera can move at any time. Each link is shifted from
  // the spot where the library placed it. Off screen, nothing to do.
  useEffect(() => {
    if (!onScreen) return;
    let request = 0;
    const tick = () => {
      const globe = globeRef.current;
      const links = linksRef.current;
      if (globe && links.size > 0) {
        const projected = data.points.map((point) => ({
          ...globe.getScreenCoords(point.lat, point.lng),
          visible: !links.get(point.id)?.parentElement?.hasAttribute('data-behind'),
        }));
        spread(projected, GAP).forEach((moved, i) => {
          const point = data.points[i];
          const from = projected[i];
          const link = point && links.get(point.id);
          if (!link || !from) return;
          const offset = `${moved.x - from.x}px ${moved.y - from.y}px`;
          if (link.style.translate !== offset) link.style.translate = offset;
        });
      }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [data.points, onScreen]);

  // Matte materials, which the lights shade: darker as the surface turns
  // away from the sun. The library draws the land unlit by default, which
  // would look flat on a shaded sea, so the land gets one too. New materials
  // only when a color changes (theme switch).
  const seaMaterial = useMemo(() => new MeshLambertMaterial({ color: palette.sea }), [palette.sea]);
  const landMaterial = useMemo(
    () => new MeshLambertMaterial({ color: palette.land, side: DoubleSide }),
    [palette.land],
  );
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
  // A material holds memory on the graphics card until it is disposed of.
  useEffect(() => () => seaMaterial.dispose(), [seaMaterial]);
  useEffect(() => () => landMaterial.dispose(), [landMaterial]);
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
    // does, so the borders sit exactly on its land.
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
            width={size}
            height={size}
            backgroundColor="rgba(0, 0, 0, 0)"
            globeMaterial={seaMaterial}
            atmosphereColor={palette.glow}
            atmosphereAltitude={0.12}
            polygonsData={land.features}
            polygonCapMaterial={landMaterial}
            polygonSideColor={noSides}
            polygonStrokeColor={noStroke}
            polygonAltitude={LAND_ALTITUDE}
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
