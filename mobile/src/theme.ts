export const fonts = {
  display: 'PlayfairDisplay_700Bold',
  displaySemi: 'PlayfairDisplay_600SemiBold',
  displayItalic: 'PlayfairDisplay_400Regular_Italic',
  displayBoldItalic: 'PlayfairDisplay_700Bold_Italic',
  serif: 'Lora_400Regular',
  serifMedium: 'Lora_500Medium',
  serifBold: 'Lora_600SemiBold',
  serifItalic: 'Lora_400Regular_Italic',
  ui: 'Manrope_400Regular',
  uiMedium: 'Manrope_500Medium',
  uiSemi: 'Manrope_600SemiBold',
  uiBold: 'Manrope_700Bold',
  uiExtra: 'Manrope_800ExtraBold',
};

export const colors = {
  bg: '#06050D',
  bgDeep: '#04030A',
  ink: '#F8F3EB',
  soft: '#D6CFEA',
  muted: '#9C95BB',
  faint: '#6C668C',
  line: 'rgba(255,255,255,0.10)',
  lineStrong: 'rgba(255,255,255,0.18)',
  glass: 'rgba(255,255,255,0.055)',
  glassStrong: 'rgba(255,255,255,0.10)',
  gold: '#FFC97A',
  amber: '#FFB35C',
  violet: '#9A8CFF',
  lilac: '#C9B8FF',
  rose: '#FF8FB1',
  mint: '#7CECD0',
  teal: '#2FE3C3',
  inkDark: '#1D1733',
};

export const AURORA = ['#6F5BFF', '#FF4E9B', '#FFB35C', '#2FE3C3'] as const;

export const layout = {
  pad: 22,
  radius: 26,
};

export const glow = (color: string, opacity = 0.45) => ({
  shadowColor: color,
  shadowOpacity: opacity,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
});
