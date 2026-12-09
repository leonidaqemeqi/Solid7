import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

/**
 * Buby Solidale brand theme for every PrimeNG component: green primary scale built around #00573e,
 * warm cream surfaces, the same radii as the app tokens (src/styles/abstracts/_tokens.scss).
 * Colours are real values (not CSS variables) so PrimeNG can derive hover, focus and tinted states.
 */
export const bubyPreset = definePreset(Aura, {
  primitive: {
    borderRadius: { none: '0', xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '20px' },
  },
  semantic: {
    primary: {
      50: '#eef6e7', 100: '#d6ead0', 200: '#aed5a6', 300: '#7fbb84', 400: '#3f9a68',
      500: '#12744f', 600: '#00573e', 700: '#004a35', 800: '#003e2c', 900: '#00301f', 950: '#001d13',
    },
    focusRing: { width: '2px', style: 'solid', color: '{primary.600}', offset: '2px', shadow: 'none' },
    formField: { borderRadius: '{border.radius.md}' },
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff', 50: '#fffdf6', 100: '#fbf8f0', 200: '#f1ede2', 300: '#e2ddd0', 400: '#c9c3b4',
          500: '#9aa199', 600: '#5d6b63', 700: '#4c6560', 800: '#26442b', 900: '#0b2725', 950: '#061614',
        },
        primary: { color: '{primary.600}', contrastColor: '#ffffff', hoverColor: '{primary.700}', activeColor: '{primary.800}' },
        highlight: { background: '{primary.50}', focusBackground: '{primary.100}', color: '{primary.700}', focusColor: '{primary.800}' },
        formField: {
          background: '{surface.0}', borderColor: '#b0cabc', hoverBorderColor: '{primary.300}', focusBorderColor: '{primary.600}',
          color: '{surface.900}', placeholderColor: '{surface.600}', floatLabelFocusColor: '{primary.600}',
        },
        text: { color: '{surface.900}', hoverColor: '{surface.950}', mutedColor: '{surface.600}', hoverMutedColor: '{surface.700}' },
        content: { background: '{surface.50}', hoverBackground: '{surface.100}', borderColor: '{surface.200}', color: '{text.color}' },
        overlay: {
          select: { background: '{surface.0}', borderColor: '{surface.200}', color: '{text.color}' },
          popover: { background: '{surface.0}', borderColor: '{surface.200}', color: '{text.color}' },
          modal: { background: '{surface.50}', borderColor: '{surface.200}', color: '{text.color}' },
        },
        list: { option: { focusBackground: '{surface.100}', selectedBackground: '{highlight.background}', selectedColor: '{highlight.color}' } },
        navigation: { item: { focusBackground: '{surface.100}', activeBackground: '{primary.50}', activeColor: '{primary.700}' } },
      },
    },
  },
});
