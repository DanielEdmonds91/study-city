const extraPaths = process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES
  ? [process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, __dirname]
  : null;
module.exports = require(extraPaths ? require.resolve('@napi-rs/canvas', {paths: extraPaths}) : '@napi-rs/canvas');
