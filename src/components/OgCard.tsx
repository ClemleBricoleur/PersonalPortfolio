// Design of the share images. JSX, but not a second island: no browser ever
// runs this file. Satori reads it at build time to draw a picture
// (src/pages/og/), and it only understands this syntax, not .astro files.
//
// Satori is not a browser. It lays out a small part of CSS: flexbox, text,
// borders, but no grid, no var(), no oklch(). Hence the inline styles, the
// `display: 'flex'` on every box with several children, and the colors below.
// https://github.com/vercel/satori#css
import type { OgCardData } from '../lib/og-cards';

/** 1200 × 630 (1.91:1): the size LinkedIn, Facebook and X all show uncropped. */
export const ogSize = { width: 1200, height: 630 };

/** Names of the fonts in the styles below; the endpoint loads their files. */
export const ogFonts = { heading: 'Fraunces', body: 'Atkinson' };

// The light theme of src/styles/tokens.css, converted to hex: keep in sync.
const color = {
  bg: '#f9fafc', // --color-bg
  text: '#171d26', // --color-text
  muted: '#545b66', // --color-text-muted
  border: '#cfd5db', // --color-border
  accent: '#b0451a', // --color-accent
};

/**
 * A title, with each "+" drawn in the body font. The library that reads fonts
 * for Satori turns rotated shapes the wrong way, and in Fraunces the "+" is a
 * "−" plus a rotated "−": "C++" came out as "C−−" with two stray bars. No
 * other character of our fonts is built that way.
 * split() with a capturing group keeps the separators:
 * 'C++ game' → ['', '++', ' game'].
 */
function Title({ children }: { children: string }) {
  return children.split(/(\++)/).map((part, i) =>
    part.startsWith('+') ? (
      <span key={i} style={{ fontFamily: ogFonts.body, whiteSpace: 'nowrap' }}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

interface Props extends OgCardData {
  /** How many dots to draw: one per city of the journey. */
  stops: number;
}

export default function OgCard({ kicker, title, text, footer, stops }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        // Without it, the padding is added to the width, as in plain CSS.
        boxSizing: 'border-box',
        ...ogSize,
        padding: '64px 72px',
        borderLeft: `16px solid ${color.accent}`,
        backgroundColor: color.bg,
        color: color.text,
        fontFamily: ogFonts.body,
      }}
    >
      {/* Sizes look huge on purpose: in a feed, the image is shown at a third
          of its width, or less on a phone. 30px then reads like 10px. */}
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ marginBottom: 20, color: color.accent, fontSize: 30, fontWeight: 700 }}>
          {kicker}
        </div>
        <div
          style={{
            display: 'block',
            marginBottom: 28,
            fontFamily: ogFonts.heading,
            // About 22 characters fit on one line. Longer titles are smaller:
            // even on two lines, they leave room for three lines of text.
            fontSize: title.length > 22 ? 68 : 88,
            lineHeight: 1.1,
          }}
        >
          <Title>{title}</Title>
        </div>
        {/* lineClamp: a fourth line would run into the footer; cut with "…". */}
        <div
          style={{
            display: 'block',
            color: color.muted,
            fontSize: 34,
            lineClamp: 3,
            lineHeight: 1.45,
          }}
        >
          {text}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: 28,
          borderTop: `2px solid ${color.border}`,
        }}
      >
        <div style={{ fontSize: 30, fontWeight: 700 }}>{footer}</div>
        {/* The journey, like the points and arcs of the globe. Each dot but
            the first one comes with the line that leads to it. */}
        <div style={{ display: 'flex' }}>
          {Array.from({ length: stops }, (_, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center' }}>
              {i > 0 && (
                <div
                  style={{ width: 56, height: 3, backgroundColor: color.accent, opacity: 0.45 }}
                />
              )}
              <div
                style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: color.accent }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
