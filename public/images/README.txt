IMAGE SLOTS
===========

Put your own images in this folder, then point to them from src/data/chapters.json
(per chapter) or src/data/site.json (hero). Example for chapter 01:

  "images": {
    "spiderman": { "src": "/images/ch01-spiderman.jpg", "alt": "Describe the image", "credit": "Photo: you" },
    "batman":    { "src": "/images/ch01-batman.jpg",    "alt": "Describe the image", "credit": "Photo: you" }
  }

Hero (site.json -> hero):

  "images": {
    "left":  { "src": "/images/hero-left.jpg",  "alt": "..." },
    "right": { "src": "/images/hero-right.jpg", "alt": "..." }
  }

Tips
- Portrait images (3:4) look best. JPG or WebP, ~1200px tall, under ~300 KB each.
- The edges are feathered automatically and the image burns into ash at the lesson.
- If a file is missing, its slot simply hides.

IMPORTANT: only use images you made yourself or have permission to use.
Movie stills, posters and official character art are owned by the studios and
publishing them on a public site can get it taken down.
