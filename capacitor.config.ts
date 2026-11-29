import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.explainboards.ipad',
  appName: 'ExplainBoards',
  webDir: 'dist',
  server: {
    iosScheme: 'capacitor',
    allowNavigation: [
      'explainboards.web.app',
      '*.firebaseapp.com',
      '*.googleapis.com',
      'accounts.google.com',
      '*.googleusercontent.com',
    ],
  },
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    scrollEnabled: false,
    preferredContentMode: 'desktop',
    backgroundColor: '#fdfbf7',
  },
};

export default config;
