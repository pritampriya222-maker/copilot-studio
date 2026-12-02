/** Shared chart styling. Colour carries meaning: one series hue, status colours only for status. */
export const chartTheme = {
  primary: 'var(--color-primary)',
  secondary: 'var(--color-copilot)',
  danger: 'var(--color-danger)',
  warning: 'var(--color-warning)',
  success: 'var(--color-success)',
  grid: 'var(--color-border-subtle)',
  axis: 'var(--color-text-muted)',
  tick: { fontSize: 11, fill: 'var(--color-text-muted)' },
  /** Colour-blind-safe categorical palette (Okabe-Ito derived), used only for unordered categories. */
  categorical: ['#0072B2', '#E69F00', '#009E73', '#CC79A7', '#56B4E9', '#D55E00'],
};
