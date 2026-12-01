import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.explainboards.ipad',
  appName: 'ExplainBoards',
  webDir: 'dist',
  server: {
    url: 'https://explainboards.web.app',
    cleartext: false,
    allowNavigation: [
      'explainboards.web.app',
      'bestnotes-2026.firebaseapp.com',
      'accounts.google.com',
      '*.google.com',
      '*.googleapis.com',
      '*.gstatic.com',
      '*.googleusercontent.com',
    ],
  },
  ios: {
    contentInset: 'never',
    allowsLinkPreview: false,
    scrollEnabled: false,
    preferredContentMode: 'desktop',
    backgroundColor: '#fdfbf7',
    limitsNavigationsToAppBoundDomains: true,
  },
};

export default config;
