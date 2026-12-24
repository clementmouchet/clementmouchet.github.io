# Clément Mouchet

## Preview

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1`
and open [the local page](http://127.0.0.1:8000/).

Each page load picks one of six background games at random. To preview
a specific game, open [falling blocks](http://127.0.0.1:8000/?theme=blocks),
[brick builder](http://127.0.0.1:8000/?theme=bricks),
[paddle rally](http://127.0.0.1:8000/?theme=pong),
[space invaders](http://127.0.0.1:8000/?theme=invaders),
[snake](http://127.0.0.1:8000/?theme=snake), or
[lemmings](http://127.0.0.1:8000/?theme=lemmings).
The shuffle button beside Pause opens a picker numbered 1–6 in the order
above. Select a number or choose Shuffle for a different random game.
The keyboard button shows the controls for the current game. Games start
paused when the system requests reduced motion.

## Checks and publishing

Run `node --test` from the repository root with Node.js 24 or newer. GitHub
Actions checks JavaScript syntax and runs the tests on pull requests and
pushes to `master`. GitHub Pages publishes from `master` independently.

When changing a game, bump the version on `src/main.js` in `index.html`.
The game picker passes that version to the game modules it loads.

The canonical URL is `https://clementmouchet.github.io/`. If the domain changes,
update `index.html`, `robots.txt`, and `sitemap.xml` together. The 1200 × 630
[sharing image](assets/images/social-preview.png) is a static PNG. Update it
when changing the name, tagline, or artwork.

## License

The site code is licensed under the [MIT License](LICENSE).
