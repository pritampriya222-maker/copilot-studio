import React from 'react';

/** Small shield-and-check mark. Inherits the primary colour; decorative (the brand name sits beside it). */
export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--color-primary)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 2.5 4.5 5.6v5.9c0 4.5 3 8.2 7.5 10 4.5-1.8 7.5-5.5 7.5-10V5.6L12 2.5z" />
      <path d="m8.6 12 2.4 2.4 4.4-4.7" />
    </svg>
  );
}
