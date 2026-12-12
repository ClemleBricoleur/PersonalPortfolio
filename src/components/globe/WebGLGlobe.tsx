// The globe of the home page, light part: what Astro renders at build time
// and hydrates once the globe scrolls into view (client:visible).
//
// react-globe.gl needs a browser (WebGL, window) and weighs about 600 KB
// gzipped. Importing it here would load it with the page and break the build
// render. So this component only draws a placeholder, then imports the 3D
// scene itself with a dynamic import(): Vite puts the scene and three.js in a
// separate file, downloaded only at that moment.
import { useEffect, useState, type ComponentType } from 'react';
import type { GlobeProps } from './data';
import styles from './globe.module.css';

export default function WebGLGlobe(props: GlobeProps) {
  const [Scene, setScene] = useState<ComponentType<GlobeProps> | null>(null);

  useEffect(() => {
    let cancelled = false; // the component may go away before the download ends
    void import('./WebGLGlobeScene').then((module) => {
      // The updater form: a function passed to setScene directly would be
      // called by React as an updater, not stored.
      if (!cancelled) setScene(() => module.default);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (Scene) return <Scene {...props} />;
  return (
    <div className={styles.globe}>
      <div className={styles.placeholder} />
    </div>
  );
}
