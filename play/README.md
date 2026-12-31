# WorldForge installable web app

Stable install URL: `https://bloch133.github.io/worldForge/play/`.

Currently serves v3.0.16. On each new release, refresh `play/index.html` from the new version's index, preserving the existing relative base and pointing its manifest at `../play/manifest.webmanifest`. Keep the manifest ID, start URL and install URL stable. The game still uses its existing versioned scripts and assets. No new offline caching is introduced.
