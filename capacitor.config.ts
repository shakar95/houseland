import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.houseland.app',
  appName: 'Houseland',
  webDir: 'dist',
  backgroundColor: '#060d1f',
  server: {
    androidScheme: 'https',
    cleartext: false,
    allowNavigation: [
      'api.houseland.app',
      'supabase.houseland.app',
      'houseland.app',
      '*.houseland.app',
    ],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#404040',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#060d1f',
    },
    Keyboard: {
      resize: 'body',
      style: 'DARK',
      resizeOnFullScreen: false,
    },
  },
};

export default config;
