/** Design tokens for the web-only Caretaker dashboards (DashboardParts.tsx, DashboardScreens.tsx). */

export const P = {
  purple: '#635BDB',
  indigo: '#4338CA',
  purpleSoft: '#EEEDFC',
  teal: '#0F8B83',
  mint: '#BDE7E0',
  mintSoft: '#E6F6F4',
  green: '#10B981',
  text: '#172554',
  muted: '#64748B',
  faint: '#94A3B8',
  bg: '#F5F7FA',
  card: '#FFFFFF',
  border: '#E2E8F0',
  shadow: '0px 1px 2px rgba(15, 23, 42, 0.04), 0px 6px 18px rgba(15, 23, 42, 0.06)',
};

/** Icon tile tints (soft background + strong foreground). */
export const TINT = {
  purple: { bg: P.purpleSoft, fg: P.purple },
  teal: { bg: P.mintSoft, fg: P.teal },
  amber: { bg: '#FFF7E6', fg: '#D97706' },
  indigo: { bg: '#EEF2FF', fg: P.indigo },
  green: { bg: '#E7F8F1', fg: '#059669' },
};
export type Tint = { bg: string; fg: string };

/** Page background: a faint lavender wash under the header, fading into the page grey. */
export const PAGE = { flex: 1, backgroundColor: P.bg, backgroundImage: 'linear-gradient(180deg, #ECEBFB 0px, #F5F7FA 240px)' };

/** Rounded white card with a soft shadow. */
export const CARD = { backgroundColor: P.card, borderRadius: 20, borderWidth: 1, borderColor: P.border, boxShadow: P.shadow };
