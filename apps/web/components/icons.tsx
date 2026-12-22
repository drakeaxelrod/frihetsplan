import type { ReactNode } from "react";
import { LOGO_BODY, LOGO_FLAME, LOGO_TRANSFORM, LOGO_VIEWBOX } from "./logo-paths";

/** The mark, in the colors of the current theme (`--logo-body`, `--logo-flame`). */
export function Logo() {
  return (
    <svg viewBox={LOGO_VIEWBOX} aria-hidden="true">
      <g transform={LOGO_TRANSFORM}>
        <path d={LOGO_BODY} fill="var(--logo-body)" />
        <path d={LOGO_FLAME} fill="var(--logo-flame)" />
      </g>
    </svg>
  );
}

function Icon(props: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {props.children}
    </svg>
  );
}

export const CheckIcon = () => (
  <Icon>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);
export const SourceIcon = () => (
  <Icon>
    <path d="M6 3.5h9l4 4V20.5H6z" />
    <path d="M14.5 3.5v4.5H19M9 12.5h7M9 16.5h5" />
  </Icon>
);
export const LockIcon = () => (
  <Icon>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
  </Icon>
);
export const ScaleIcon = () => (
  <Icon>
    <path d="M12 4v16M7 20h10M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z" />
  </Icon>
);
export const RangeIcon = () => (
  <Icon>
    <path d="M3.5 18c4-1 6-9 10-9s4 4 7 4M3.5 20.5h17" />
  </Icon>
);
export const BridgeIcon = () => (
  <Icon>
    <path d="M3 17.5h18M5 17.5c0-5 3-8.5 7-8.5s7 3.5 7 8.5M12 9v8.5M8.5 12v5.5M15.5 12v5.5" />
  </Icon>
);
export const CalendarIcon = () => (
  <Icon>
    <rect x="4" y="5.5" width="16" height="15" rx="2" />
    <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
  </Icon>
);
export const SwapIcon = () => (
  <Icon>
    <path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5" />
  </Icon>
);
export const PiggyIcon = () => (
  <Icon>
    <path d="M4 12.5c0-3.3 3.3-6 7.5-6 1.3 0 2.5.3 3.6.7L18 5.5v3.3c1.2 1 2 2.3 2 3.7 0 1.5-.8 2.8-2 3.8V19h-3v-1.3c-1 .3-2.2.5-3.5.5-1 0-1.9-.1-2.8-.3V19H6v-2.3c-1.2-1-2-2.5-2-4.2z" />
    <path d="M15.5 11.5h.01" />
  </Icon>
);
export const ReceiptIcon = () => (
  <Icon>
    <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8.5h6M9 12.5h6" />
  </Icon>
);
