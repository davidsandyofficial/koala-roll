# Koala Roll

**[▶ Play: https://davidsandyofficial.com/koala-roll/](https://davidsandyofficial.com/koala-roll/)**

[![License](https://img.shields.io/github/license/davidsandyofficial/koala-roll)](LICENSE) [![Live demo](https://img.shields.io/badge/demo-play%20live-brightgreen)](https://davidsandyofficial.com/koala-roll/)

Part of [David Sandy Official](https://davidsandyofficial.com/).

A free **3D balance physics browser game** for mobile and desktop, starring Koda the Koala inside a crystal sphere. It rolls down one long valley, from snowy mountains through sea cliffs to red autumn hills, with real light, water and weather. The whole game is one HTML file, written in [Koalistic](https://davidsandyofficial.github.io/koalistic/), David Sandy's open-source game programming language.

![Koda rolls past red hills and swinging temple bells](pictures/red-hills.jpg)

| Alpine Sky-Ridge | Emerald Sea-Stacks |
|---|---|
| ![A wooden run over a mountain lake](pictures/alps.jpg) | ![A white stone run between sea cliffs](pictures/sea-stacks.jpg) |

## Features

- **30 Sequentially Unlocked Campaign Levels** across 3 chapters:
  - **Chapter 1: Alpine Sky-Ridge (Lv 1–10)**
  - **Chapter 2: Emerald Sea-Stacks (Lv 11–20)**
  - **Chapter 3: Kyoto Sky-Shrine (Lv 21–30)**
- **High-Speed Physics & Set Pieces:** Downhill plunge ramps, ski jumps, banked sweeping turns, descending S-chutes, zigzag switchbacks, stepping-stone gaps, laterally sliding ferries, tightropes, elastic mushroom bumpers, swinging temple bells, and panes of ice, glass and thin wood that shatter.
- **A Sky for Every Level:** clear mornings, rain, snow, a storm and low sunsets.
- **Endless Voyage Mode:** Infinite streaming course with **3 Breeze Lives**, **2× Golden Leaf farming**, a new land every 600 m, downhill plunges, and prestige cosmetic unlocks at **150m / 350m / 600m / 1000m**.
- **6 Unlockable Power-Ups:** *Leaf Magnet*, *Cloud Hop*, *Lotus Dash*, *Feather Glide*, *Guardian Halo*, and *Golden Flow*.
- **Live 3D Workshop:** Customize Koda with 6 fur coats, 6 sculpted 3D hats, 6 scarves, 6 crystal ball shells, and 6 rolling particle trails.
- **Mastery & Sharing:** Beat-the-clock countdown timers (with optional Zen Calm toggle), `★★★` mastery stars, Flow Streak multipliers (`×1–×5`), personal best ghost orb, one-tap score sharing, and a **Film** button that turns your last run into a video.

## Controls

- **Mobile:** Touch and drag anywhere on the left side to tilt/steer • Right-side buttons for **Jump** (hold in mid-air to glide), **Brake**, and **Dash**.
- **Desktop:** `WASD` / `Arrow Keys` to tilt • `Space` to jump / hold to glide • `Shift` to brake, or slam down in mid-air • `Q` to dash • `R` to quick restart.

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Changing It

`source/game/koala-roll.koala` is the whole game, in Koalistic. The levels are rows in the `.csv` files beside it, and Koda and the props are the `.glb` files. The menus, shop and saves are in `source/shell.js` and come from the first version of the page.

```bash
git clone https://github.com/davidsandyofficial/koala-roll
git clone https://github.com/davidsandyofficial/koalistic   # next to it; needs Node.js 20 or later
node koala-roll/source/build.mjs                            # writes index.html
node koala-roll/source/bot.mjs 0 1 2                        # a bot plays levels 1 to 3
```

The bot got home on all 30 levels inside the time limit. The first version, made with Three.js, is `source/first-version.html`.

## Credits

Created by [David Sandy](https://davidsandyofficial.com/).

Backup mirror: [GitHub Pages](https://davidsandyofficial.github.io/koala-roll/).

## Attribution & Embedding

If you host, fork, or embed this game, please keep the visible attribution link to the original live page on my site. When you embed it in an iframe, add this credit below the iframe:

```html
<p><a href="https://davidsandyofficial.com/koala-roll/">Koala Roll</a> by David Sandy, originally published on <a href="https://davidsandyofficial.com/">davidsandyofficial.com</a>.</p>
```

## License

MIT. See [LICENSE](LICENSE).

## More from David Sandy

- [All free browser games and tools](https://davidsandyofficial.com/app/)
- [David Sandy Official](https://davidsandyofficial.com/)
