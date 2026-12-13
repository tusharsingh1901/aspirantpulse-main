/**
 * Sahaj brand marks
 * - SahajLogo  — app identity (smooth “S” path to benefits)
 * - SaathiLogo — AI companion identity (Sahaj Saathi)
 *
 * variant="mark"    — branded tile + glyph
 * variant="onColor" — light glyph for solid/gradient backgrounds
 * variant="icon"    — glyph only (currentColor for nav / inline)
 */

const tileBase =
  'rounded-xl flex items-center justify-center shadow-soft shrink-0';

const svgProps = (decorative, title, className) => ({
  className,
  fill: 'none',
  xmlns: 'http://www.w3.org/2000/svg',
  role: decorative ? 'presentation' : 'img',
  'aria-hidden': decorative ? true : undefined,
  'aria-label': decorative ? undefined : title,
});

/**
 * App logo — custom “S” flow (Sahaj = simple/easy) ending in a benefit check.
 * Reads as a smooth path from citizen → matched scheme.
 */
export const SahajLogo = ({
  className = '',
  size = 40,
  variant = 'mark',
  title = 'AspirantPulse',
}) => {
  const decorative = !title;
  const isOnColor = variant === 'onColor';
  const isIcon = variant === 'icon';
  const isMark = variant === 'mark';

  // Mark uses white glyph on blue tile; other variants use theme blues / currentColor
  const stroke = isIcon ? 'currentColor' : isMark || isOnColor ? '#FFFFFF' : '#3B6FD4';
  const accentFill = isIcon ? 'currentColor' : isMark || isOnColor ? '#FFFFFF' : '#6B9BF2';
  const checkStroke = isMark ? '#3B6FD4' : isOnColor ? '#3B6FD4' : '#FFFFFF';

  const glyph = (
    <svg
      viewBox="0 0 40 40"
      {...svgProps(decorative, title, isMark ? 'w-[72%] h-[72%]' : className)}
      width={isMark ? undefined : size}
      height={isMark ? undefined : size}
    >
      {!decorative && <title>{title}</title>}
      {/* Flowing S — smooth / sahaj journey */}
      <path
        d="M27.5 11.2c0-3.1-2.9-5.2-7.2-5.2-4.8 0-7.8 2.4-7.8 5.6 0 3.4 2.6 4.7 7.4 6.2 5.2 1.6 8.4 3.6 8.4 7.8 0 4.4-3.8 7.2-9.2 7.2-5.2 0-8.6-2.6-8.8-6.4"
        stroke={stroke}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Benefit node at the open end of the S */}
      <circle cx="12.2" cy="29.6" r="4" fill={accentFill} />
      {!isIcon && (
        <path
          d="M10.5 29.6l1.2 1.25 2.5-2.65"
          stroke={checkStroke}
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );

  if (isMark) {
    return (
      <div
        className={`${tileBase} bg-gradient-to-br from-[#7AA8F5] via-[#6B9BF2] to-[#4A7FE0] ${className}`}
        style={{ width: size, height: size }}
      >
        {glyph}
      </div>
    );
  }

  return glyph;
};

/**
 * AI logo — Sahaj Saathi
 * Abstract “match core”: scan arc + AI chip + neural triad.
 * Intentionally not a person, robot face, or sparkle mark.
 */
export const SaathiLogo = ({
  className = 'w-5 h-5',
  size = 40,
  variant = 'icon',
  title = 'Exam Assistant',
}) => {
  const decorative = !title;
  const isIcon = variant === 'icon';
  const isOnColor = variant === 'onColor';
  const isMark = variant === 'mark';

  const ink = isIcon ? 'currentColor' : '#FFFFFF';
  const inkSoft = isIcon ? 'currentColor' : 'rgba(255,255,255,0.55)';
  const coreFill = isIcon ? 'none' : isOnColor ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.2)';

  const glyph = (
    <svg
      viewBox="0 0 32 32"
      {...svgProps(decorative, title, isMark ? 'w-[72%] h-[72%]' : className)}
    >
      {!decorative && <title>{title}</title>}

      {/* Eligibility scan arc */}
      <path
        d="M7.5 11.2a10.2 10.2 0 1 1 0 9.6"
        stroke={inkSoft}
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity={isIcon ? 0.55 : 1}
      />

      {/* AI chip core */}
      <rect
        x="10"
        y="10"
        width="12"
        height="12"
        rx="3.2"
        fill={coreFill}
        stroke={ink}
        strokeWidth="2"
      />

      {/* Neural triad — matching engine */}
      <circle cx="16" cy="13.6" r="1.35" fill={ink} />
      <circle cx="13.3" cy="18.1" r="1.35" fill={ink} />
      <circle cx="18.7" cy="18.1" r="1.35" fill={ink} />
      <path
        d="M16 13.6L13.3 18.1M16 13.6L18.7 18.1M13.3 18.1L18.7 18.1"
        stroke={ink}
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity={isIcon ? 0.85 : 0.95}
      />

      {/* Active match node at arc opening */}
      <circle cx="7.2" cy="16" r="2.35" fill={ink} />
      {!isIcon && (
        <circle
          cx="7.2"
          cy="16"
          r="1"
          fill={isOnColor ? '#4A7FE0' : '#5B8FE8'}
        />
      )}
    </svg>
  );

  if (isMark) {
    return (
      <div
        className={`${tileBase} bg-gradient-to-br from-[#8BB8F8] to-[#6B9BF2] ${className}`}
        style={{ width: size, height: size }}
      >
        {glyph}
      </div>
    );
  }

  return glyph;
};

