# Cuevia landing page

Open dist/index.html directly or run the following from the Cuevia folder.

    python3 -m http.server 8000 --directory dist

Visit http://localhost:8000/ in a browser. No npm install or build required.

- dist/index.html contains content, base styles, interactive charts and early access dialog.
- dist/theme.css contains the current visual theme and responsive styles.
- dist/scene.js renders the animated glass and particles using Canvas.
- dist/*.ttf and OFL.txt contain local Rethink Sans fonts and licence.
- .openai/hosting.json identifies the original site. For independent hosting deploy only dist.

The early access dialog copies a draft. There is no backend or lead storage. Charts use illustrative data.

Source revision 5d4af5cfc4f7c1214d65b6a341a2d2b738fc6c19