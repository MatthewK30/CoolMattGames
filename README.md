# CoolMattGames

A hub for games built by Matthew and friends. Free to play. No ads. No pay to win.

## Adding Your Game

1. Add it to `public/games.js` (or use Admin in the site footer):

```js
{
  id: 'your-game',
  name: 'YOUR GAME',
  description: 'What it is.',
  url: 'https://...',
  creator: 'YOUR NAME',
  tags: ['MULTIPLAYER', 'ARCADE'],
  color: '#hex',
  featured: false
}
```

2. Optional: give it a look in `public/catalog.js` (short name, player count, colour, 3D art).
   Without an entry it uses its captured cover and gets its filters from its tags.

## How the site is put together

| File | Job |
|---|---|
| `public/games.js` | Which games exist (merged with the admin list) |
| `public/catalog.js` | How each game looks on the site |
| `public/app.js` | Cards, filters, search, info panel, player, theme, admin |
| `public/toys.js` | The home page stage: floating objects (matter.js) and the gameplay behind the headline |
| `public/hulls.js` | Generated outlines of those objects for the physics |
| `public/glow.js` | The moving light behind the page; takes the colour of the game you point at |
| `public/art`, `public/shots` | 3D renders and gameplay pictures (WebP) |
| `scripts/art` | Blender models for the 3D art. `blender -b --factory-startup -P scripts/art/toys.py -- OUT_DIR all 640 128` writes the images and outlines |

Each game has its own link, such as `/#/tour-golf`.

## Running Locally

```bash
npm install
npm start
# Open http://localhost:3000
```

## Deployment

Deployed on Vercel. Any push to `main` auto-deploys.

To deploy your own fork:
1. Go to [vercel.com](https://vercel.com)
2. Import `MatthewK30/CoolMattGames`
3. Deploy — no config needed

## Stack

- Express.js static server
- Vanilla JS / Canvas for game thumbnails
- No build step, no framework, no BS
