// Extends app.json. When EXPO_BASE_URL is set (the GitHub Pages build sets it
// to "/PEV-GAMES-CHECK-IN"), the web export is built to live under that path.
// Local development leaves it unset and runs at the site root as before.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
