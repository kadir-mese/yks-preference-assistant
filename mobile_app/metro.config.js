const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Add custom asset extensions for sqlite databases
config.resolver.assetExts.push('sqlite', 'db');

module.exports = config;
