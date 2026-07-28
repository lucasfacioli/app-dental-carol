// metro.config.js
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname, {
  // Habilita suporte a CSS para web
  isCSSEnabled: true,
});

module.exports = config;
