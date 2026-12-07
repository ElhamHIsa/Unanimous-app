module.exports = ({ config }) => {
  if (process.env.REQUIRE_LIVE_API === 'true') {
    const raw = process.env.EXPO_PUBLIC_API_URL;
    const url = raw && URL.canParse(raw) ? new URL(raw) : null;
    if (!url || url.protocol !== 'https:' || url.origin !== raw.replace(/\/$/, '') ||
        /^(localhost|.*\.localhost|127\..*|\[::1\]|0\.0\.0\.0)$/.test(url.hostname)) {
      throw new Error('Set EXPO_PUBLIC_API_URL to the public frontend HTTPS origin for this build.');
    }
    if (process.env.EXPO_PUBLIC_USE_MOCK_API === 'true') {
      throw new Error('Disable EXPO_PUBLIC_USE_MOCK_API for live builds.');
    }
  }
  return config;
};
