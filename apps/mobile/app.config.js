// app.config.js

module.exports = ({ config }) => {
  const resolvedConfig = config ?? {};
  // 플러그인 목록 복사
  const plugins = [...(resolvedConfig.plugins ?? [])];
  const requiredPlugins = [
    'expo-asset',
    'expo-camera',
    'expo-font',
    'expo-image-picker',
    'expo-secure-store',
    'expo-video',
    'expo-splash-screen',
    'expo-status-bar',
  ];

  for (const plugin of requiredPlugins) {
    const alreadyConfigured = plugins.some((entry) =>
      Array.isArray(entry) ? entry[0] === plugin : entry === plugin,
    );

    if (!alreadyConfigured) {
      plugins.push(plugin);
    }
  }

  return {
    ...resolvedConfig,
    name: '모꼬',
    slug: 'mocco',
    version: '1.2.0',
    orientation: 'portrait',
    icon: './assets/mocco-text-icon.png',
    scheme: 'mocco',
    splash: {
      image: './assets/mocco-text-icon.png',
      resizeMode: 'contain',
      backgroundColor: '#FFFFFF',
    },
    android: {
      ...(resolvedConfig.android ?? {}),
      package: 'com.mocco.app',
      usesCleartextTraffic: true,
      adaptiveIcon: {
        foregroundImage: './assets/mocco-text-icon.png',
        backgroundColor: '#FFFFFF',
      },
      permissions: [
        'android.permission.CAMERA',
        'android.permission.RECORD_AUDIO',
        'android.permission.MODIFY_AUDIO_SETTINGS',
        'android.permission.INTERNET',
        'android.permission.ACCESS_NETWORK_STATE',
        'android.permission.POST_NOTIFICATIONS',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
      ],
    },
    androidNavigationBar: {
      visible: 'sticky-immersive',
      backgroundColor: '#00000000',
    },
    ios: {
      ...(resolvedConfig.ios ?? {}),
      bundleIdentifier: 'com.mocco.app',
      supportsTablet: false,
      infoPlist: {
        NSCameraUsageDescription: '모꼬 프로필 사진 등록 및 라이브 영상 방송 진행을 위해 카메라 권한이 필요합니다.',
        NSMicrophoneUsageDescription: '모꼬 라이브 방송 시 음성을 전달하기 위해 마이크 권한이 필요합니다.',
        NSPhotoLibraryUsageDescription: '모꼬 프로필 사진 등록 및 채팅 사진 전송을 위해 사진 보관함 접근 권한이 필요합니다.',
        NSLocationWhenInUseUsageDescription: '내 주변 동네 기반 라이브 방송 탐색 및 안심 중고 직거래를 위해 위치 권한이 필요합니다.',
      },
    },
    updates: {
      ...(resolvedConfig.updates ?? {}),
      url: 'https://u.expo.dev/48882e02-0717-473c-be0d-477fe24c4b5a',
      enabled: true,
      checkAutomatically: 'NEVER',
    },
    runtimeVersion: resolvedConfig.runtimeVersion ?? { policy: 'sdkVersion' },
    plugins,
    extra: {
      ...(resolvedConfig.extra ?? {}),
      TOK_API_BASE_URL:
        process.env.TOK_API_BASE_URL ??
        process.env.EXPO_PUBLIC_API_BASE_URL ??
        resolvedConfig?.extra?.TOK_API_BASE_URL ??
        'https://tok-friends-api.onrender.com',
      eas: {
        projectId: process.env.EAS_PROJECT_ID ?? '48882e02-0717-473c-be0d-477fe24c4b5a',
      },
    },
  };
};
