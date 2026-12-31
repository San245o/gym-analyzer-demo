const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// The server and the 3D page are separate packages. Metro must not look into them.
const ignore = /[\\/](server|player|apk|photos|\.talktofit)[\\/].*/;

module.exports = mergeConfig(getDefaultConfig(__dirname), {
  resolver: { blockList: [new RegExp(`^${escape(__dirname)}${ignore.source}`)] },
});

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
