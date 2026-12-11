import { defineConfig, presetWind3 } from "unocss";
import presetIcons from '@unocss/preset-icons';
import type { IconifyJSON } from '@iconify/types';

export default defineConfig({
  presets: [
    presetWind3(),
    presetIcons({
      mode: 'mask',
      collections: {
        ph: () => import('@iconify-json/ph/icons.json').then(i => i.default as IconifyJSON),
      },
    }),
  ],
  shortcuts: {},
  theme: {
    colors: {
      gold: "#c9a84c",
    },
    fontFamily: {
      'yusei': '"Yusei Magic", serif',
    }
  },
});