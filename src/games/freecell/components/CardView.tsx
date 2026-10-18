import React from 'react';
import { Card, getRankLabel, Suit, SUIT_METADATA } from '../types';

interface SuitIconProps {
  suit: Suit;
  className?: string;
}

/**
 * Crisp vector SVG paths for the 4 card suits:
 * Clubs (Kreuz), Spades (Pik), Hearts (Herz), Diamonds (Karo)
 */
export const SuitSvgIcon: React.FC<SuitIconProps> = ({ suit, className = 'w-4 h-4' }) => {
  const isRed = suit === 'hearts' || suit === 'diamonds';
  const fillClass = isRed
    ? 'text-rose-600 dark:text-rose-500'
    : 'text-slate-900 dark:text-slate-900';

  switch (suit) {
    case 'hearts':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${fillClass} ${className}`}>
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      );
    case 'diamonds':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${fillClass} ${className}`}>
          <path d="M12 2L20.5 12L12 22L3.5 12L12 2Z" />
        </svg>
      );
    case 'spades':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${fillClass} ${className}`}>
          <path d="M12 2C7 8 3 11.5 3 15a4.5 4.5 0 0 0 7.5 3.35C10.3 20 9.2 21.2 8 22h8c-1.2-.8-2.3-2-2.5-3.65A4.5 4.5 0 0 0 21 15c0-3.5-4-7-9-13z" />
        </svg>
      );
    case 'clubs':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={`${fillClass} ${className}`}>
          <path d="M12 3a4.2 4.2 0 0 0-4.2 4.2c0 1.45.73 2.73 1.85 3.49A4.3 4.3 0 0 0 3.5 14.5a4.3 4.3 0 0 0 6.85 3.46c-.25 1.6-1.2 2.95-2.35 4.04h8c-1.15-1.09-2.1-2.44-2.35-4.04a4.3 4.3 0 0 0 6.85-3.46 4.3 4.3 0 0 0-6.15-3.81A4.19 4.19 0 0 0 16.2 7.2 4.2 4.2 0 0 0 12 3z" />
        </svg>
      );
  }
};

/**
 * Inline SVG Suit Path helper for embedding inside the Court Card SVG canvas
 */
const InlineSuitGlyph: React.FC<{
  suit: Suit;
  x: number;
  y: number;
  size: number;
  color: string;
}> = ({ suit, x, y, size, color }) => {
  const scale = size / 24;
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} fill={color}>
      {suit === 'hearts' && (
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      )}
      {suit === 'diamonds' && <path d="M12 2L20.5 12L12 22L3.5 12L12 2Z" />}
      {suit === 'spades' && (
        <path d="M12 2C7 8 3 11.5 3 15a4.5 4.5 0 0 0 7.5 3.35C10.3 20 9.2 21.2 8 22h8c-1.2-.8-2.3-2-2.5-3.65A4.5 4.5 0 0 0 21 15c0-3.5-4-7-9-13z" />
      )}
      {suit === 'clubs' && (
        <path d="M12 3a4.2 4.2 0 0 0-4.2 4.2c0 1.45.73 2.73 1.85 3.49A4.3 4.3 0 0 0 3.5 14.5a4.3 4.3 0 0 0 6.85 3.46c-.25 1.6-1.2 2.95-2.35 4.04h8c-1.15-1.09-2.1-2.44-2.35-4.04a4.3 4.3 0 0 0 6.85-3.46 4.3 4.3 0 0 0-6.15-3.81A4.19 4.19 0 0 0 16.2 7.2 4.2 4.2 0 0 0 12 3z" />
      )}
    </g>
  );
};

/**
 * Half-portrait of a traditional playing card figure (Jack, Queen, King)
 * Rendered twice inside a double-headed mirrored court frame (top normal, bottom rotated 180°).
 */
const RoyalHalfPortrait: React.FC<{
  rank: 11 | 12 | 13;
  suit: Suit;
  isRed: boolean;
}> = ({ rank, suit, isRed }) => {
  const mainColor = isRed ? '#be123c' : '#1e293b'; // Crimson Red or Slate Navy
  const secondaryColor = isRed ? '#1d4ed8' : '#b91c1c'; // Royal Blue or Tudor Red contrast
  const gold = '#eab308';
  const goldDark = '#ca8a04';
  const skin = '#fef3c7';
  const ink = '#0f172a';

  return (
    <g>
      {/* Subtle geometric tapestry background lines */}
      <rect x="6" y="6" width="88" height="64" fill={isRed ? '#fff1f2' : '#f8fafc'} />
      <path
        d="M6 22 H94 M6 38 H94 M6 54 H94 M24 6 V70 M50 6 V70 M76 6 V70"
        stroke={isRed ? 'rgba(225,29,72,0.06)' : 'rgba(15,23,42,0.05)'}
        strokeWidth="1"
      />

      {/* Watermark Suit in Upper Left & Right of Portrait */}
      <InlineSuitGlyph suit={suit} x={11} y={11} size={15} color={mainColor} />

      {/* ================= KING (KÖNIG - RANK 13) ================= */}
      {rank === 13 && (
        <g>
          {/* Royal Scepter / Sword behind shoulder */}
          <line x1="78" y1="12" x2="66" y2="68" stroke={goldDark} strokeWidth="3" strokeLinecap="round" />
          <circle cx="78" cy="12" r="4.5" fill={gold} stroke={ink} strokeWidth="1.2" />
          <path d="M74 20 L82 22" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />

          {/* Broad Royal Mantle & Shoulders */}
          <path
            d="M16 70 C18 50, 32 45, 50 45 C68 45, 82 50, 84 70 Z"
            fill={mainColor}
            stroke={ink}
            strokeWidth="1.6"
          />
          {/* Secondary Tunic Panels */}
          <path
            d="M28 70 L36 47 L64 47 L72 70 Z"
            fill={secondaryColor}
            stroke={ink}
            strokeWidth="1.3"
          />
          {/* Gold Brocade Collar & Ermine Trim */}
          <path
            d="M24 49 Q50 59 76 49 L72 56 Q50 66 28 56 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.3"
          />
          <circle cx="38" cy="54" r="1.5" fill={ink} />
          <circle cx="50" cy="56" r="1.8" fill={mainColor} />
          <circle cx="62" cy="54" r="1.5" fill={ink} />

          {/* Center Chest Medallion */}
          <polygon
            points="50,57 56,64 50,70 44,64"
            fill={gold}
            stroke={ink}
            strokeWidth="1.2"
          />

          {/* Curled Hair Rolls on Sides */}
          <path
            d="M34 26 C29 28, 29 38, 35 41 C31 35, 32 30, 34 26 Z"
            fill="#d97706"
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M66 26 C71 28, 71 38, 65 41 C69 35, 68 30, 66 26 Z"
            fill="#d97706"
            stroke={ink}
            strokeWidth="1.3"
          />

          {/* King's Face */}
          <path
            d="M35 25 C35 40, 41 47, 50 47 C59 47, 65 40, 65 25 Z"
            fill={skin}
            stroke={ink}
            strokeWidth="1.5"
          />

          {/* Eyes, Eyebrows & Nose */}
          <path d="M40 29 Q44 27 47 29" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M53 29 Q56 27 60 29" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="43.5" cy="31.5" r="1.4" fill={ink} />
          <circle cx="56.5" cy="31.5" r="1.4" fill={ink} />
          <path d="M50 30 V36 L48 37" fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />

          {/* Full Royal Beard & Mustache */}
          <path
            d="M35 35 C35 45, 42 50, 50 50 C58 50, 65 45, 65 35 C61 38, 55 39, 50 39 C45 39, 39 38, 35 35 Z"
            fill="#b45309"
            stroke={ink}
            strokeWidth="1.4"
          />
          <path
            d="M42 38 Q50 35 58 38"
            fill="none"
            stroke={gold}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Beard texture lines */}
          <path d="M44 41 V48 M50 41 V49 M56 41 V48" stroke={ink} strokeWidth="1" opacity="0.55" />

          {/* Imperial Crown */}
          <path
            d="M32 25 L30 13 L40 19 L50 9 L60 19 L70 13 L68 25 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="32" y="23" width="36" height="3.5" rx="1" fill={goldDark} stroke={ink} strokeWidth="1.2" />
          {/* Crown Jewels */}
          <circle cx="50" cy="17" r="2" fill={mainColor} />
          <circle cx="39" cy="20" r="1.5" fill={secondaryColor} />
          <circle cx="61" cy="20" r="1.5" fill={secondaryColor} />
        </g>
      )}

      {/* ================= QUEEN (DAME - RANK 12) ================= */}
      {rank === 12 && (
        <g>
          {/* Flowing Veil behind Head & Shoulders */}
          <path
            d="M27 22 C20 34, 18 52, 20 70 H80 C82 52, 80 34, 73 22 Z"
            fill="#e2e8f0"
            stroke={ink}
            strokeWidth="1.4"
          />

          {/* Tudor Rose / Flower held by the Queen */}
          <line x1="75" y1="36" x2="67" y2="68" stroke="#15803d" strokeWidth="2.2" />
          <circle cx="75" cy="34" r="5.5" fill={mainColor} stroke={ink} strokeWidth="1.3" />
          <circle cx="75" cy="34" r="2.2" fill={gold} />

          {/* Queen's Royal Gown */}
          <path
            d="M20 70 C23 51, 34 46, 50 46 C66 46, 77 51, 80 70 Z"
            fill={mainColor}
            stroke={ink}
            strokeWidth="1.6"
          />
          {/* Ornate V-Bodice & Gold Lace */}
          <path
            d="M34 47 L50 69 L66 47 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.4"
          />
          <path
            d="M39 47 L50 62 L61 47 Z"
            fill={secondaryColor}
            stroke={ink}
            strokeWidth="1.2"
          />
          {/* Pearl Necklace */}
          <path
            d="M38 46 Q50 53 62 46"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeDasharray="2 2.5"
            strokeLinecap="round"
          />

          {/* Queen's Hair Framing Face */}
          <path
            d="M34 24 C30 28, 31 39, 38 43 L36 25 Z"
            fill="#b45309"
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M66 24 C70 28, 69 39, 62 43 L64 25 Z"
            fill="#b45309"
            stroke={ink}
            strokeWidth="1.3"
          />

          {/* Queen's Face & Neck */}
          <rect x="45" y="41" width="10" height="7" fill={skin} />
          <path
            d="M36 25 C36 39, 42 45, 50 45 C58 45, 64 39, 64 25 Z"
            fill={skin}
            stroke={ink}
            strokeWidth="1.5"
          />

          {/* Facial Features (Graceful Eyes, Nose, Ruby Lips) */}
          <path d="M40.5 29 Q44 27.5 47 29" fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
          <path d="M53 29 Q56 27.5 59.5 29" fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="44" cy="31.5" r="1.35" fill={ink} />
          <circle cx="56" cy="31.5" r="1.35" fill={ink} />
          <path d="M50 30.5 V36 L48.5 36.8" fill="none" stroke={ink} strokeWidth="1.1" strokeLinecap="round" />
          <path d="M46.5 40 Q50 42 53.5 40 Q50 40.5 46.5 40 Z" fill="#e11d48" stroke="#be123c" strokeWidth="0.9" />

          {/* Queen's Diadem / Tiara */}
          <path
            d="M33 25 C35 16, 42 12, 50 9 C58 12, 65 16, 67 25 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.5"
          />
          <path
            d="M38 25 L43 16 L50 22 L57 16 L62 25"
            fill="none"
            stroke={ink}
            strokeWidth="1.2"
          />
          <circle cx="50" cy="15" r="2" fill={mainColor} />
          <rect x="33" y="23.5" width="34" height="2.8" rx="1" fill={goldDark} stroke={ink} strokeWidth="1.1" />
        </g>
      )}

      {/* ================= JACK (BUBE - RANK 11) ================= */}
      {rank === 11 && (
        <g>
          {/* Knight's Halberd / Spear Blade on Right */}
          <line x1="78" y1="10" x2="72" y2="70" stroke="#78350f" strokeWidth="2.8" />
          <path
            d="M78 9 L85 19 L76 23 L78 9 Z"
            fill="#cbd5e1"
            stroke={ink}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />

          {/* Jack's Doublet & Armored Shoulders */}
          <path
            d="M18 70 C20 50, 33 45, 50 45 C67 45, 80 50, 82 70 Z"
            fill={secondaryColor}
            stroke={ink}
            strokeWidth="1.6"
          />
          {/* Harlequin / Tudor Diagonal Sash */}
          <path
            d="M26 49 L44 46 L68 70 L44 70 Z"
            fill={mainColor}
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M32 47 L50 56 L68 47 L64 53 L50 61 L36 53 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.3"
          />

          {/* Pageboy Bob Hair */}
          <path
            d="M34 24 C30 29, 30 39, 36 42 L36 25 Z"
            fill="#92400e"
            stroke={ink}
            strokeWidth="1.3"
          />
          <path
            d="M66 24 C70 29, 70 39, 64 42 L64 25 Z"
            fill="#92400e"
            stroke={ink}
            strokeWidth="1.3"
          />

          {/* Jack's Youthful Face */}
          <rect x="45" y="41" width="10" height="6" fill={skin} />
          <path
            d="M36 25 C36 39, 42 45, 50 45 C58 45, 64 39, 64 25 Z"
            fill={skin}
            stroke={ink}
            strokeWidth="1.5"
          />

          {/* Eyes, Nose & Confident Expression */}
          <path d="M40.5 29 Q44 27.5 47 29" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M53 29 Q56 27.5 59.5 29" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          <circle cx="44" cy="31.5" r="1.4" fill={ink} />
          <circle cx="56" cy="31.5" r="1.4" fill={ink} />
          <path d="M50 30.5 V36.5 L48.5 37" fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
          {/* Fine aristocratic mustache & lip line */}
          <path d="M45 39.5 Q50 41 55 39.5" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />

          {/* Cavalier Velvet Beret / Cap with Plume Feather */}
          <path
            d="M27 21 C24 12, 37 10, 52 12 C64 13, 71 17, 68 24 Z"
            fill={mainColor}
            stroke={ink}
            strokeWidth="1.5"
          />
          {/* White Plume Feather sweeping left */}
          <path
            d="M34 15 C24 9, 16 12, 14 19 C20 17, 27 17, 33 19 Z"
            fill={gold}
            stroke={ink}
            strokeWidth="1.2"
          />
          {/* Gold Hatband */}
          <rect x="33" y="22.5" width="34" height="3.2" rx="1.2" fill={gold} stroke={ink} strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
};

/**
 * Standard Playing Card Pip Coordinates for Ranks 2..10 inside a 100x140 inner frame
 */
const PIP_LAYOUTS: Record<number, Array<[number, number, boolean?]>> = {
  2: [
    [50, 26, false],
    [50, 114, true],
  ],
  3: [
    [50, 24, false],
    [50, 70, false],
    [50, 116, true],
  ],
  4: [
    [31, 26, false],
    [69, 26, false],
    [31, 114, true],
    [69, 114, true],
  ],
  5: [
    [31, 26, false],
    [69, 26, false],
    [50, 70, false],
    [31, 114, true],
    [69, 114, true],
  ],
  6: [
    [31, 24, false],
    [69, 24, false],
    [31, 70, false],
    [69, 70, false],
    [31, 116, true],
    [69, 116, true],
  ],
  7: [
    [31, 24, false],
    [69, 24, false],
    [50, 47, false],
    [31, 70, false],
    [69, 70, false],
    [31, 116, true],
    [69, 116, true],
  ],
  8: [
    [31, 24, false],
    [69, 24, false],
    [50, 47, false],
    [31, 70, false],
    [69, 70, false],
    [50, 93, true],
    [31, 116, true],
    [69, 116, true],
  ],
  9: [
    [31, 22, false],
    [69, 22, false],
    [31, 54, false],
    [69, 54, false],
    [50, 70, false],
    [31, 86, true],
    [69, 86, true],
    [31, 118, true],
    [69, 118, true],
  ],
  10: [
    [31, 22, false],
    [69, 22, false],
    [50, 38, false],
    [31, 54, false],
    [69, 54, false],
    [31, 86, true],
    [69, 86, true],
    [50, 102, true],
    [31, 118, true],
    [69, 118, true],
  ],
};

/**
 * Center Card Artwork:
 * - Double-headed mirrored traditional Court Portraits for J (11), Q (12), K (13)
 * - Ornate Guilloché Centerpiece for Aces (1)
 * - Authentic French Playing Card Pip Layouts for 2..10
 */
const CardCenterFace: React.FC<{ card: Card }> = ({ card }) => {
  const isRed = card.color === 'red';
  const suitColor = isRed ? '#e11d48' : '#0f172a';
  const clipId = `court-clip-${card.id}`;

  // 1. COURT CARDS: JACK (11), QUEEN (12), KING (13)
  if (card.rank === 11 || card.rank === 12 || card.rank === 13) {
    return (
      <div className="w-full h-full px-3.5 py-0.5 flex items-center justify-center">
        <svg
          viewBox="0 0 100 140"
          className="w-full h-full rounded-[5px] shadow-inner"
          preserveAspectRatio="xMidYMid meet"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x="6" y="6" width="88" height="128" rx="4" />
            </clipPath>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            {/* Top Half Portrait */}
            <RoyalHalfPortrait rank={card.rank} suit={card.suit} isRed={isRed} />

            {/* Bottom Mirrored Half Portrait (Rotated 180 deg around center 50,70) */}
            <g transform="rotate(180 50 70)">
              <RoyalHalfPortrait rank={card.rank} suit={card.suit} isRed={isRed} />
            </g>

            {/* Classic Diagonal / Horizontal Gold Divider Sash */}
            <line
              x1="6"
              y1="70"
              x2="94"
              y2="70"
              stroke="#eab308"
              strokeWidth="2.4"
            />
            <line
              x1="6"
              y1="70"
              x2="94"
              y2="70"
              stroke="#0f172a"
              strokeWidth="0.7"
            />
            {/* Center Gold Diamond Clasp */}
            <polygon
              points="50,65 55,70 50,75 45,70"
              fill="#eab308"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
          </g>

          {/* Outer & Inner Gold/Ink Court Frame */}
          <rect
            x="4"
            y="4"
            width="92"
            height="132"
            rx="5"
            fill="none"
            stroke="#eab308"
            strokeWidth="1.8"
          />
          <rect
            x="6"
            y="6"
            width="88"
            height="128"
            rx="4"
            fill="none"
            stroke={isRed ? '#be123c' : '#1e293b'}
            strokeWidth="1.2"
          />
        </svg>
      </div>
    );
  }

  // 2. ACE (1): ORNATE HERALDIC ACE MEDALLION
  if (card.rank === 1) {
    return (
      <div className="w-full h-full px-3.5 py-0.5 flex items-center justify-center">
        <svg viewBox="0 0 100 140" className="w-full h-full">
          <circle
            cx="50"
            cy="70"
            r="34"
            fill={isRed ? 'rgba(225,29,72,0.06)' : 'rgba(15,23,42,0.05)'}
            stroke="#eab308"
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />
          <circle
            cx="50"
            cy="70"
            r="28"
            fill="none"
            stroke={suitColor}
            strokeWidth="1"
            opacity="0.35"
          />
          <InlineSuitGlyph suit={card.suit} x={24} y={44} size={52} color={suitColor} />
        </svg>
      </div>
    );
  }

  // 3. NUMBER CARDS (2..10): AUTHENTIC PLAYING CARD PIP GRID
  const pips = PIP_LAYOUTS[card.rank] || [];
  const pipSize = card.rank >= 9 ? 18 : card.rank >= 7 ? 19.5 : 21;

  return (
    <div className="w-full h-full px-3.5 py-0.5 flex items-center justify-center">
      <svg viewBox="0 0 100 140" className="w-full h-full">
        <rect
          x="10"
          y="8"
          width="80"
          height="124"
          rx="4"
          fill="none"
          stroke={isRed ? 'rgba(225,29,72,0.12)' : 'rgba(15,23,42,0.10)'}
          strokeWidth="0.9"
        />
        {pips.map(([cx, cy, inverted], idx) => (
          <g
            key={idx}
            transform={inverted ? `rotate(180 ${cx} ${cy})` : undefined}
          >
            <InlineSuitGlyph
              suit={card.suit}
              x={cx - pipSize / 2}
              y={cy - pipSize / 2}
              size={pipSize}
              color={suitColor}
            />
          </g>
        ))}
      </svg>
    </div>
  );
};

export interface CardViewProps {
  card: Card;
  isSelected?: boolean;
  isHinted?: boolean;
  isHintTarget?: boolean;
  isDragging?: boolean;
  isPlayable?: boolean;
  compact?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  style?: React.CSSProperties;
  className?: string;
}

/**
 * High-DPI Windows 11 Vector Playing Card Component
 */
export const CardView: React.FC<CardViewProps> = ({
  card,
  isSelected = false,
  isHinted = false,
  isHintTarget = false,
  isDragging = false,
  isPlayable = true,
  onClick,
  onDoubleClick,
  onContextMenu,
  onPointerDown,
  style,
  className = '',
}) => {
  const rankLabel = getRankLabel(card.rank);
  const isRed = card.color === 'red';
  const suitMeta = SUIT_METADATA[card.suit];

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${suitMeta.nameDe} ${rankLabel}`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
      onPointerDown={onPointerDown}
      style={style}
      className={`
        group relative w-full aspect-[5/7] rounded-[10px] select-none
        bg-gradient-to-b from-[#ffffff] via-[#fdfdfd] to-[#f4f5f7]
        border transition-shadow duration-150
        ${
          isSelected
            ? 'border-sky-500 ring-2 ring-sky-400/90 shadow-[0_0_20px_rgba(14,165,233,0.45)] -translate-y-1.5 z-30'
            : isHinted
            ? 'border-amber-400 ring-4 ring-amber-400/90 shadow-[0_0_24px_rgba(251,191,36,0.75)] animate-pulse z-30'
            : isHintTarget
            ? 'border-emerald-500 ring-4 ring-emerald-400/80 shadow-[0_0_20px_rgba(16,185,129,0.65)]'
            : 'border-slate-300/95 shadow-win-card hover:shadow-win-card-hover'
        }
        ${
          isDragging
            ? 'shadow-2xl scale-[1.04] z-50 cursor-grabbing'
            : isPlayable
            ? 'cursor-grab active:cursor-grabbing'
            : 'cursor-default'
        }
        ${className}
      `}
    >
      {/* Top-Left Corner Index (Always visible even when stacked in Tableau) */}
      <div className="absolute top-1 left-1.5 right-1.5 flex items-center justify-between pointer-events-none z-10">
        <div className="flex items-center gap-0.5 leading-none bg-white/85 px-1 py-0.5 rounded">
          <span
            className={`text-[14px] sm:text-[16px] font-extrabold tracking-tighter ${
              isRed ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {rankLabel}
          </span>
          <SuitSvgIcon suit={card.suit} className="w-3.5 h-3.5" />
        </div>

        {/* Top-Right mini suit pip for quick scanning in deep stacks */}
        <div className="bg-white/80 p-0.5 rounded">
          <SuitSvgIcon suit={card.suit} className="w-3 h-3 opacity-75" />
        </div>
      </div>

      {/* Center Traditional Playing Card Face */}
      <div className="w-full h-full pt-5 pb-4 flex items-center justify-center pointer-events-none">
        <CardCenterFace card={card} />
      </div>

      {/* Bottom-Right Mirrored Corner Index */}
      <div className="absolute bottom-1 right-1.5 flex items-center gap-0.5 rotate-180 leading-none pointer-events-none bg-white/85 px-1 py-0.5 rounded z-10">
        <span
          className={`text-xs sm:text-[14px] font-extrabold tracking-tighter ${
            isRed ? 'text-rose-600' : 'text-slate-900'
          }`}
        >
          {rankLabel}
        </span>
        <SuitSvgIcon suit={card.suit} className="w-3 h-3" />
      </div>

      {/* Subtle inner card edge highlight */}
      <div className="absolute inset-0 rounded-[9px] ring-1 ring-inset ring-white/80 pointer-events-none" />
    </div>
  );
};

export interface CardBackViewProps {
  onClick?: (e: React.MouseEvent) => void;
  isInteractive?: boolean;
  isHinted?: boolean;
  className?: string;
}

/**
 * High-DPI Windows 11 Vector Card Back Component (for Klondike face-down cards & Stock pile)
 */
export const CardBackView: React.FC<CardBackViewProps> = ({
  onClick,
  isInteractive = false,
  isHinted = false,
  className = '',
}) => {
  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={onClick}
      className={`
        relative w-full aspect-[5/7] rounded-[10px] select-none overflow-hidden
        bg-gradient-to-br from-[#ffffff] to-[#f1f5f9] p-1.5
        border transition-all duration-150
        ${
          isHinted
            ? 'border-amber-400 ring-4 ring-amber-400/90 shadow-[0_0_24px_rgba(251,191,36,0.75)] animate-pulse'
            : 'border-slate-300/95 shadow-win-card'
        }
        ${isInteractive ? 'cursor-pointer hover:shadow-win-card-hover hover:-translate-y-0.5 active:translate-y-0' : 'cursor-default'}
        ${className}
      `}
    >
      <div className="w-full h-full rounded-[6px] bg-gradient-to-br from-sky-700 via-blue-800 to-indigo-950 border border-amber-400/60 relative overflow-hidden flex items-center justify-center">
        {/* Ornate SVG Lattice Pattern */}
        <svg viewBox="0 0 100 140" className="w-full h-full opacity-90">
          <defs>
            <pattern
              id="win11-card-back-lattice"
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 8 0 L 16 8 L 8 16 L 0 8 Z"
                fill="none"
                stroke="rgba(255,255,255,0.16)"
                strokeWidth="1"
              />
              <circle cx="8" cy="8" r="1.5" fill="rgba(250,204,21,0.35)" />
            </pattern>
          </defs>
          <rect x="0" y="0" width="100" height="140" fill="url(#win11-card-back-lattice)" />
          <rect
            x="6"
            y="6"
            width="88"
            height="128"
            rx="4"
            fill="none"
            stroke="#facc15"
            strokeWidth="1.2"
            opacity="0.75"
          />
          <circle
            cx="50"
            cy="70"
            r="20"
            fill="rgba(15,23,42,0.45)"
            stroke="#facc15"
            strokeWidth="1.3"
          />
          <polygon
            points="50,55 55,65 65,70 55,75 50,85 45,75 35,70 45,65"
            fill="#facc15"
            opacity="0.85"
          />
        </svg>
      </div>
    </div>
  );
};

