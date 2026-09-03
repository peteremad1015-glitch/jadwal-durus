/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    text: '#172033',
    tint: '#6757D9',
    background: '#F7F7FC',
    foreground: '#172033',
    card: '#FFFFFF',
    cardForeground: '#172033',
    primary: '#6757D9',
    primaryForeground: '#FFFFFF',
    secondary: '#ECEBFA',
    secondaryForeground: '#5145B8',
    muted: '#F0F0F7',
    mutedForeground: '#777B91',
    accent: '#FFE9E2',
    accentForeground: '#C75C4E',
    destructive: '#D95656',
    destructiveForeground: '#FFFFFF',
    border: '#E4E4EF',
    input: '#E4E4EF',
    navy: '#172033',
    coral: '#F28C79',
    lavender: '#EDEBFF',
    mint: '#DDF5ED',
    mintForeground: '#328A70',
    sky: '#DCEEFF',
    skyForeground: '#3C76B5',
    amber: '#FFF0C9',
    amberForeground: '#A57923',
    success: '#49A986',
    summaryForeground: '#FFFFFF',
    summaryMuted: '#C9CEE0',
    summaryDot: '#F7F7FC',
  },
  dark: {
    text: '#F4F6FB',
    tint: '#A99CFF',
    background: '#0E1320',
    foreground: '#F4F6FB',
    card: '#171E2D',
    cardForeground: '#F4F6FB',
    primary: '#A99CFF',
    primaryForeground: '#17142B',
    secondary: '#282443',
    secondaryForeground: '#D8D1FF',
    muted: '#1D2637',
    mutedForeground: '#9AA6BC',
    accent: '#452A2F',
    accentForeground: '#FFB4A6',
    destructive: '#FF8585',
    destructiveForeground: '#281116',
    border: '#2B3548',
    input: '#2B3548',
    navy: '#202A42',
    coral: '#FF9D8C',
    lavender: '#302B53',
    mint: '#183A36',
    mintForeground: '#8DDEC3',
    sky: '#1D3650',
    skyForeground: '#9ACBFF',
    amber: '#44371B',
    amberForeground: '#F3CE78',
    success: '#72D4AF',
    summaryForeground: '#FFFFFF',
    summaryMuted: '#D5D9E8',
    summaryDot: '#F4F6FB',
  },
  radius: 18,
};

export default colors;
