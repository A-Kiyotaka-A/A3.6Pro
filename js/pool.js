/* Deploy-time injection point. The GitHub Actions workflow overwrites this file
   from repository secrets (A36_KEY_1…A36_KEY_5) when they are configured.
   Empty by default: the engine then uses its embedded obfuscated pool. */
window.__A36_POOL__ = [];