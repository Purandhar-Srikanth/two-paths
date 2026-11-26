# TWO PATHS — Power & Fear

A cinematic, scroll-driven fan tribute to Spider-Man and Batman (Nolan's Dark Knight trilogy).
Eight chapters set the two heroes side by side through the conversations that shaped them, ending
in an archive of 54 conversations.

**Live site:** _coming soon — add the Vercel URL here after the first deploy_

> Unofficial fan tribute. Spider-Man and Batman are trademarks of Marvel/Sony and DC/Warner Bros.
> This site is not affiliated with them. Images belong to their respective owners.

## Tech stack

- [Vite](https://vite.dev) for the dev server and build
- [three.js](https://threejs.org) and GLSL shaders for the two worlds (web, skyline, rain, searchlight, smoke, embers)
- [GSAP](https://gsap.com) and [Lenis](https://lenis.darkroom.engineering) for scroll-driven animation and smooth scrolling
- Canvas 2D for the ash dissolve, plain CSS for layout and the HUD
- Hosted on [Vercel](https://vercel.com) (`vercel.json` is included)

The effects are generated in code. The pictures in `public/images/` were supplied by the site owner
(see [Images and licence](#images-and-licence)).

## Folder structure

```
index.html            page shell, meta tags and link-preview (Open Graph) tags
public/
  images/             chapter, hero and interlude pictures (WebP)
  og-image.png        1200x630 link-preview image (drawn in code)
  favicon.svg
src/
  data/               ALL text and image settings: chapters.json, conversations.json, site.json
  sections/           Preloader, Hero, Chapter, GirlInterlude, Finder, Archive, Epilogue, Footer
  scenes/             the WebGL worlds and effects
  styles/             CSS
```

---

## Run it locally

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:5173.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the production build locally |

These URL flags work in dev only and have no effect in production:

- `?fast` skips the preloader count.
- `?reduced` forces the reduced-motion version of the site.

---

## Edit the dialogues and text

All text lives in `src/data/`. Nothing is hardcoded in the UI.

### `conversations.json`: every conversation (54 in total)

```json
{
  "id": "bm-bb-2",
  "hero": "batman",
  "number": 2,
  "title": "Bruce's Childhood Fear",
  "film": "Batman Begins",
  "year": 2005,
  "label": "INSPIRED BY",
  "lines": [
    { "speaker": "BRUCE", "text": "Why do we fall?", "filmQuote": true }
  ]
}
```

- **id:** use `sm-<number>` for Spider-Man. For Batman use `bm-bb-<n>`, `bm-tdk-<n>` or `bm-tdkr-<n>`.
- **filmQuote:** `true` adds the white **FILM QUOTE** badge to that line. It shows in the chapters and in the archive.
- **label + film + year:** these build the "INSPIRED BY — FILM (YEAR)" tag automatically.
- **Order:** the archive groups conversations by film, in the order they appear in this file.

### `chapters.json`: the 8 chapters

```json
{
  "id": "04", "number": 4, "title": "THE GIRL", "scene": "C",
  "lesson": "Love doesn't need a hero. It needs you to show up as yourself.",
  "spiderman": ["sm-16", "sm-9"],
  "batman": ["bm-tdk-5"]
}
```

- **scene:** one of three moods.
  - `A` is DARK HERO: a glowing subject with smoke and embers.
  - `B` is ATMOSPHERE: a foggy skyline with letterbox bars.
  - `C` is LIGHT DISSOLVE: a white stage where things turn to ash.
- **spiderman / batman:** lists of conversation ids, played in order. Lines from the two sides alternate (Spider-Man, Batman, Spider-Man…), so the conversations answer each other.
- **Scroll length:** a chapter's scroll distance grows with its number of lines. You don't need to set it.
- **Quote card:** the glass card beside the subject shows the last line of the chapter's first Spider-Man conversation.

### `site.json`: everything else

- HUD labels and readouts
- Preloader steps
- Hero
- Girl interlude lines
- Finder buttons, each mapping an answer to a chapter id
- Archive UI text
- Epilogue
- Footer quotes and disclaimer

After editing, the dev server reloads by itself. Run `npm run build` to check that it still builds.

### Image slots (your own pictures)

You can place a picture in each half of any chapter, and in the hero.

1. Put the files in `public/images/`. Use WebP, ideally under 300 KB. Portrait (3:4) suits the default slot.
2. Point to them from the data files.

In `chapters.json`, add an `images` field to any chapter:

```json
"images": {
  "spiderman": { "src": "/images/ch01-spiderman.webp", "alt": "Describe the image", "credit": "Photo: you" },
  "batman":    { "src": "/images/ch01-batman.webp",    "alt": "Describe the image", "credit": "Photo: you" }
}
```

In `site.json`, inside `hero`:

```json
"images": {
  "left":  { "src": "/images/hero-left.webp",  "alt": "..." },
  "right": { "src": "/images/hero-right.webp", "alt": "..." }
}
```

What happens to each image:

- Its edges are feathered and it gets a rim light in that hero's colours.
- It sits on the glowing subject of its half.
- When the chapter's lesson arrives, it burns into ash in its own colours.
- In hero images, the pictures slide out with their halves.
- A missing file simply hides its slot.
- `"position": "60% 35%"` sets the focal point of the crop (like CSS `object-position`).
- `"shape": "wide"` gives the slot a 4:3 frame with an oval fade, for images with two subjects (chapter 03 uses it).

**Only use images you made yourself or have permission to use.** Movie stills, posters and official character art belong to the studios, and publishing them on a public site can get it taken down.

---

## How it works

```
src/
  main.js                  boot, Lenis + GSAP ScrollTrigger sync, section registry, frame loop
  hud/Hud.js               brackets, nav, live readouts, SEQ counter, progress, LOCATING overlay
  hud/Cursor.js            dot + ring (web reticle over Spider-Man, searchlight ring over Batman)
  scenes/SceneManager.js   ONE WebGL renderer; both worlds render into scissored halves of one canvas
  scenes/SpiderWorld.js    sunset skyline, web, web-knot subject, smoke, embers
  scenes/BatWorld.js       fogged skyline, rain, searchlight + clouds, lens subject, smoke
  scenes/Web.js            radial threads + logarithmic spiral, drawn on scroll, trembles toward the mouse
  scenes/Rain.js           GPU rain in 3 depth layers + ground splashes
  scenes/Searchlight.js    volumetric cone + lit cloud deck (plain circle) + lens subject
  scenes/Smoke.js          fbm noise smoke peeling sideways off the subject
  scenes/Embers.js         rising embers that become drifting ash on the white stage
  scenes/WebLine.js        a single web line that shoots, swings across the skyline and releases
  scenes/SmokeSweep.js     a dark smoke ribbon that sweeps through the searchlight beam
  lib/photo.js             optional image slots (your own pictures)
  scenes/AshDissolve.js    samples text pixels into particles and scatters them with curl noise
  scenes/common.js         sky dome, instanced city with procedural windows
  sections/                Preloader, Hero, Chapter, GirlInterlude, Finder, Archive, Epilogue, Footer
  shaders/*.glsl           noise, smoke, searchlight beam, clouds
  styles/                  tokens.css, base.css, hud.css, sections.css, pages.css
  data/                    conversations.json, chapters.json, site.json
```

### Chapters

Each chapter is a tall section with a `position: sticky` stage, which gives a jump-free pin. Scroll progress (0 to 1) drives everything:

| Progress | What happens |
| --- | --- |
| 0.00–0.12 | Chapter number and title. The title then burns into ash. |
| 0.15–0.80 | Lines appear as glass bubbles, alternating left and right. |
| 0.82–1.00 | The split closes to the centre, the worlds blur and the lesson appears. |

### Scenes

The same two worlds are reused for every chapter. Each one smoothly blends to the chapter's mood (A, B or C): colours, fog, subject, smoke, rain and camera path. The renderer only draws while a scene section is on screen. During the finder, archive, epilogue and footer it pauses completely.

### Performance

- **Resolution:** the pixel ratio is capped at 1.75 and drops automatically if frames get slow.
- **Particles:** particle counts halve on phones and on low-end devices.
- **Shaders:** noise uses cheap value noise, which compiles fast on Windows/ANGLE.
- **Off-screen content:** off-screen chapter stages are hidden, and chat bubbles that aren't visible leave the compositor. Too many `backdrop-filter` layers can make Chrome drop frames.
- **Bundle:** about 215 KB gzipped in total. Three.js is in its own cacheable chunk.

### Accessibility

- **Real text:** all dialogue is real HTML text in reading order, so screen readers read the conversations as conversations. Each chapter is an `h2`, each feed is an `ol`, and the source film is announced at the start of each conversation.
- **Keyboard:**
  - There's a skip link.
  - Every control has a styled focus ring.
  - The finder supports arrow keys.
  - Archive cards are native `<details>`.
  - The filters are a real radio group, a select and a search box.
- **Reduced motion:** `prefers-reduced-motion` turns off smooth scrolling, pinning, smoke, rain, ash and scroll-scrubbed effects. Chapters become static, readable conversations with simple fades.
- **Phones:** under 768 px the worlds stack, with Spider-Man on top and Batman below. Bubbles go full width and minor HUD labels hide.

---

## Deploy for free (GitHub + Vercel Hobby)

### 1. Put the project on GitHub

1. Create a free account at https://github.com if you don't have one.
2. Click **New repository**, name it `two-paths`, choose **Private** and leave it empty (no README). Keep it private while it contains studio images.
3. In this project folder (already a git repository), run the following. Replace `YOUR-NAME` with your GitHub username.

```bash
git remote add origin https://github.com/YOUR-NAME/two-paths.git
git push -u origin main
```

`node_modules/`, `dist/`, `.env*`, `.vercel/` and `image-originals/` are in `.gitignore`, so they won't be uploaded.

### 2. Deploy on Vercel (Hobby plan, free)

1. Go to https://vercel.com/signup and choose **Continue with GitHub**. Pick the **Hobby** plan.
2. Click **Add New… → Project**, find `two-paths` in the list and click **Import**.
3. Vercel detects **Vite** automatically, and `vercel.json` already sets the rest:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |

4. Click **Deploy**. After about a minute you get a live URL like `https://two-paths.vercel.app`.

### 3. Update the site

Every `git push` to `main` redeploys automatically:

```bash
git add .
git commit -m "Edit dialogues"
git push
```

Pull requests and other branches get their own preview URLs.

**Optional:** to use your own domain, go to **Vercel → Project → Settings → Domains**.

---

## Credits

- **Libraries (all free and open source):** [three.js](https://threejs.org), [GSAP](https://gsap.com), [Lenis](https://lenis.darkroom.engineering) and [simplex-noise](https://github.com/jwagner/simplex-noise.js).
- **Fonts:** Inter, Inter Tight and JetBrains Mono, from Google Fonts.
- **Effects:** the skylines, web, rain, searchlight, smoke, embers and ash are procedural and live in this repository.

## Images and licence

The **code** is released under the [MIT licence](LICENSE).

The licence does **not** cover the images in `public/images/`, the film quotes, or the characters.
Those belong to their respective owners. Most of the current pictures are studio stills or official
art. Replace them with images you made or have permission to use before making the site or the
repository public, or the site can be taken down.

> Unofficial fan tribute. Spider-Man and Batman are trademarks of Marvel/Sony and DC/Warner Bros.
> This site is not affiliated with them. Images belong to their respective owners.
