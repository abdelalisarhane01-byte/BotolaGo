export default {
  expo: {
    name: 'Botola Go',
    plugins: [
      'expo-asset',
      'expo-font',
      'expo-localization',
      'expo-web-browser',
      'expo-apple-authentication',
      'expo-crypto',
      'expo-notifications',
    ],
    slug: 'botola-go',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './src/assets/images/icon_1024x1024.png',
    userInterfaceStyle: 'light',
    newArchEnabled: false,
    splash: {
      image: './src/assets/images/icon_1024x1024.png',
      resizeMode: 'contain',
      backgroundColor: '#003399',
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      bundleIdentifier: 'com.botolago.app',
      usesAppleSignIn: true,
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './src/assets/images/icon_1024x1024.png',
        backgroundColor: '#003399',
      },
      package: 'com.botolago.app',
    },
    scheme: 'botolago',
    extra: {
      eas: {
        projectId: 'YOUR_EAS_PROJECT_ID',
      },
    },
  },
};
