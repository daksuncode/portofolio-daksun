# daksun.id

Profile website of Dicky Abdurahman (Daksun). React, Vite and three.js, served by Cloudflare Workers static assets.

```
npm install
npm run dev      # http://localhost:5200
npm run deploy   # builds and deploys to daksun.id
```

A push to `main` deploys by itself (`.github/workflows/deploy.yml`). It needs the repository secret `CLOUDFLARE_API_TOKEN`.
The greeting shows on every visit until the 3D scene is ready, and types faster from the second one; `/?intro` types it at full length.

| Path | What |
|---|---|
| `src/App.jsx`, `src/Hero.jsx` | The page, in Indonesian and English |
| `src/Detail.jsx`, `src/details.js` | A page per project at `/projects/<slug>`, and its text |
| `src/Intro.jsx` | The typed greeting, shown while the scene loads |
| `public/hero-*.webp` | Stills of the scene, shown until it is ready |
| `src/data.js` | Projects, skills and the commit history |
| `src/scene/scene.js` | The sea, the islands, the orbits and the camera |
| `src/scene/person.js` | Clothes, laptop, controller and logo of the character |
| `src/scene/character.js` | Generated, see `character/` |
| `character/` | Hair and poses, applied to the character system of Fish-fi |

The logos of the skills come from [Simple Icons](https://simpleicons.org).
