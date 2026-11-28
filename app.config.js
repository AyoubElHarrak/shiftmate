// app.config.js
//
// Toma todo de app.json y solo añade la ruta base de la web cuando se
// publica en GitHub Pages (https://<usuario>.github.io/shiftmate/).
// En local (Expo Go / npx expo start) EXPO_BASE_URL no existe y no cambia nada.

module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {})
  }
})
