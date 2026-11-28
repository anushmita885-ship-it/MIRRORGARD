// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);

// The Next.js website lives in ./frontend with its own node_modules.
// Keep Metro from crawling or resolving anything inside it.
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const frontend = escape(path.resolve(__dirname, "frontend")).replace(/(\\\\|\/)/g, "[\\\\/]");
config.resolver.blockList = [new RegExp(`^${frontend}([\\\\/].*)?$`)];

module.exports = config;
