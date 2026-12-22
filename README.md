# Clément Mouchet

## Preview

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1`
and open [the local page](http://127.0.0.1:8000/).

## Checks and publishing

Run `node --test` from the repository root with Node.js 24 or newer. GitHub
Actions checks JavaScript syntax and runs the tests on pull requests and
pushes to `master`. GitHub Pages publishes from `master` independently.

The canonical URL is `https://clementmouchet.github.io/`. If the domain changes,
update `index.html`, `robots.txt`, and `sitemap.xml` together. The 1200 × 630
[sharing image](assets/images/social-preview.png) is a static PNG. Update it
when changing the name, tagline, or artwork.

## License

The site code is licensed under the [MIT License](LICENSE).
DM Sans is distributed under the [SIL Open Font License](assets/fonts/OFL.txt).
