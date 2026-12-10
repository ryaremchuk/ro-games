import {
  defaultAssetName,
  defineConfig,
  minimal2023Preset,
} from '@vite-pwa/assets-generator/config'

// Version the URLs so fresh installs cannot pick up the previous artwork.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    transparent: { ...minimal2023Preset.transparent, padding: 0, favicons: [[48, 'ro-star.ico']] },
    maskable: {
      ...minimal2023Preset.maskable,
      padding: 0.18,
      resizeOptions: { fit: 'contain', background: '#02a3fc' },
    },
    apple: { ...minimal2023Preset.apple, padding: 0 },
    assetName: (type, size) => `ro-star-${defaultAssetName(type, size)}`,
  },
  images: ['public/ro-star.png'],
})
