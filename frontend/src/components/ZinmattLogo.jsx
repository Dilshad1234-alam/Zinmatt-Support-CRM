import { useId } from 'react';

export default function ZinmattLogo({ size = 34, className = '' }) {
  const uid = useId().replace(/:/g, '');
  const topId = `zmTop-${uid}`;
  const leftId = `zmLeft-${uid}`;
  const rightId = `zmRight-${uid}`;
  const cradleLeftId = `zmCradleLeft-${uid}`;
  const cradleRightId = `zmCradleRight-${uid}`;

  return (
    <svg
      width={size}
      height={Math.round((size * 116) / 100)}
      viewBox="0 0 100 116"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`.trim()}
      aria-label="Zinmatt Logo"
    >
      <defs>
        <linearGradient
          id={topId}
          x1="28"
          y1="6"
          x2="72"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF961A" />
          <stop offset="100%" stopColor="#FF7A00" />
        </linearGradient>
        <linearGradient
          id={leftId}
          x1="28"
          y1="21"
          x2="50"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFA024" />
          <stop offset="100%" stopColor="#FF7F0A" />
        </linearGradient>
        <linearGradient
          id={rightId}
          x1="50"
          y1="21"
          x2="72"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F06800" />
          <stop offset="100%" stopColor="#DE5500" />
        </linearGradient>
        <linearGradient
          id={cradleLeftId}
          x1="10"
          y1="40"
          x2="50"
          y2="111"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF981E" />
          <stop offset="100%" stopColor="#F97300" />
        </linearGradient>
        <linearGradient
          id={cradleRightId}
          x1="50"
          y1="40"
          x2="90"
          y2="111"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#F56C00" />
          <stop offset="100%" stopColor="#E25800" />
        </linearGradient>
      </defs>

      {/* Top Floating Isometric Cube */}
      <polygon points="50,6 72,21 50,36 28,21" fill={`url(#${topId})`} />
      <polygon points="28,21 50,36 50,62 28,47" fill={`url(#${leftId})`} />
      <polygon points="50,36 72,21 72,47 50,62" fill={`url(#${rightId})`} />

      {/* Isometric U-Shaped Cradle */}
      <polygon
        points="10,40 29.5,53.5 29.5,76 50,90 50,111 10,84"
        fill={`url(#${cradleLeftId})`}
      />
      <polygon
        points="90,40 70.5,53.5 70.5,76 50,90 50,111 90,84"
        fill={`url(#${cradleRightId})`}
      />
    </svg>
  );
}
