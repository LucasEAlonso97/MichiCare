// Extiende app.json. Para publicar en GitHub Pages la app vive en /MichiCare,
// así que el build web se hace con EXPO_BASE_URL=/MichiCare (ver .github/workflows/deploy-web.yml).
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
