module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo ya añade el plugin de Reanimated/Worklets.
    presets: ['babel-preset-expo'],
  };
};
