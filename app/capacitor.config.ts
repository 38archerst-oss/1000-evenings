import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.thousandevenings.staging',
  appName: '1000 Evenings Staging',
  webDir: 'dist',
  plugins: {
    // Edge to edge: index.html uses viewport-fit=cover and index.css pads by the safe-area insets.
    SystemBars: {insetsHandling: 'native', initialViewportFitValueHint: 'cover'},
  },
};

export default config;
