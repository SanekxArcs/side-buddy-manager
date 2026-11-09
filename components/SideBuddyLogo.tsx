import './SideBuddyLogo.css';

/** Decorative inline mark: CSS hover works inside the extension, unlike an img SVG. */
export function SideBuddyLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      width="40"
      height="40"
      aria-hidden="true"
      focusable="false"
      className={`side-buddy-logo ${className}`}
    >
      <g fill="none" stroke="#172326" strokeWidth="24" strokeLinecap="round" strokeLinejoin="round">
        <g className="buddy-back">
          <rect
            x="227"
            y="65"
            width="218"
            height="292"
            rx="46"
            fill="#55BFA3"
            transform="rotate(15 336 211)"
          />
        </g>
        <g className="buddy-middle">
          <rect
            x="143"
            y="112"
            width="244"
            height="294"
            rx="46"
            fill="#55BFA3"
            transform="rotate(9 265 259)"
          />
        </g>
        <g className="buddy-front">
          <rect x="52" y="190" width="284" height="266" rx="48" fill="#FFFFFF" />
          <g fill="#172326" stroke="none">
            <rect className="eye eye-left" x="137" y="245" width="25" height="36" rx="12.5" />
            <rect className="eye eye-right" x="226" y="245" width="25" height="36" rx="12.5" />
          </g>
          <path d="M176 302 Q194 319 213 302" strokeWidth="19" />
          <path d="M116 355 H272 M135 400 H253" stroke="#26977F" strokeWidth="23" />
        </g>
      </g>
    </svg>
  );
}
