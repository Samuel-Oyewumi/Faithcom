import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.faithcom.app', // cannot change once the app is on Google Play
  appName: 'FaithCom',
  webDir: 'dist-app', // not dist, which also holds the server
  android: {
    backgroundColor: '#0B0E1A',
  },
};

export default config;
