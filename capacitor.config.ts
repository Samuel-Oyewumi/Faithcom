import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.faithcom.app', // cannot change once the app is on Google Play
  appName: 'FaithCom',
  webDir: 'dist-app', // not dist, which also holds the server
  android: {
    backgroundColor: '#0B0E1A',
    // Test versions may talk to a server on the same Wi-Fi, which has no https
    allowMixedContent: process.env.FAITHCOM_TEST_APP === 'true',
  },
};

export default config;
