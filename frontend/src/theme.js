import { createTheme, Card, Paper, Button, Badge, Table, Title } from '@mantine/core';

// Botrix palette: black / dark-brown / charcoal surfaces with burnt-orange + gold highlights.
//   main bg #100D09 · secondary #1A1714 · card #1D1D1F · dark brown #302013
//   primary orange #F7931A · gold #D9A52E · text #FFFFFF / #999999
export const BRAND = {
  bg: '#100D09',
  bg2: '#1A1714',
  card: '#1D1D1F',
  brown: '#302013',
  orange: '#F7931A',
  gold: '#D9A52E',
  text: '#FFFFFF',
  muted: '#999999',
  green: '#22C55E',
  red: '#E74C3C',
  border: 'rgba(247, 147, 26, 0.25)',
};

// `gold` keeps its name so every existing `color="gold"` prop picks up the new orange ramp.
const orangeRamp = ['#FFF4E5', '#FFE2BF', '#FFCB8A', '#FFB357', '#FCA034', '#F7931A', '#DB7F10', '#B5680C', '#8C5009', '#5E3506'];

// Mantine dark scheme: dark[0] text, dark[2] dimmed, dark[4] borders, dark[6] inputs/papers, dark[7] body.
const darkRamp = ['#FFFFFF', '#CFCFCF', '#999999', '#6B6460', '#3A302A', '#2A2420', '#1D1D1F', '#100D09', '#0C0A07', '#080604'];

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: { light: 5, dark: 5 },
  // Dark label text on the bright orange filled buttons, white on red/green/etc.
  autoContrast: true,
  luminanceThreshold: 0.35,
  colors: {
    brand: orangeRamp,
    gold: orangeRamp,
    dark: darkRamp,
  },
  defaultRadius: 'lg',
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  headings: {
    fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontWeight: '700',
  },
  shadows: {
    sm: '0 2px 10px rgba(0, 0, 0, 0.45)',
    md: '0 10px 28px rgba(0, 0, 0, 0.55)',
  },
  components: {
    Card: Card.extend({ defaultProps: { withBorder: true, shadow: 'sm', radius: 'lg', className: 'glossy-card' } }),
    Paper: Paper.extend({ defaultProps: { radius: 'lg' } }),
    Button: Button.extend({ defaultProps: { radius: 'md' } }),
    Badge: Badge.extend({ defaultProps: { variant: 'light', radius: 'sm' } }),
    Table: Table.extend({ defaultProps: { verticalSpacing: 'sm', horizontalSpacing: 'md' } }),
    Title: Title.extend({ defaultProps: { c: '#FFFFFF' } }),
  },
});

// The customer and admin layouts wrap their trees in a `.botrix-app`-scoped MantineProvider;
// they share the same theme as the auth pages so the whole product looks like one app.
export const appTheme = theme;
