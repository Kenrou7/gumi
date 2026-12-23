const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withNativeWind } = require('nativewind/metro');

// Sentry's Metro config adds a debug id to every bundle, which is how uploaded source maps are
// matched to the code that ran in the browser (no dependence on file names or releases).
const config = getSentryExpoConfig(__dirname);

module.exports = withNativeWind(config, { input: './src/global.css' });
