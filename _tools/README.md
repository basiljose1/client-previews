# Landing page notes

This folder starts with an underscore, so GitHub Pages does not publish it.

## Publish the site

Every push to `main` publishes the site. To publish without a push, on GitHub open Actions > Deploy site > Run workflow.
Either way, one run publishes everything pushed so far, and its Summary page lists the full URL of each new or updated concept. This needs Settings > Pages > Source set to "GitHub Actions".

## Switch the landing page style

Each style is a git tag holding a full copy of `index.html`.

| Tag | Look |
| --- | --- |
| `style-clean` | Wall of concepts around the headline, grey and blue, Figtree |
| `style-original` | The page before the redesign: glass cards, chat beside the headline |

From the repo root, with the tag you want:

```
git pull
git checkout style-original -- index.html
git commit -m "Switch landing page style"
git push
```

The push publishes it (see above). Only `index.html` changes, so the concepts in `demos/` are untouched.
Any edits made to `index.html` since its tag was saved are replaced; save a new tag first to keep them.

Keep the `assets/` folder: `style-clean` needs it.

## Save a new backup

Commit and push the page first, then, with a name of your choice:

```
git tag -a style-NAME -m "What it looks like"
git push origin style-NAME
```

Add it to the table above.

## Refresh the wall picture

New concepts show up in the list by themselves. The wall in the hero uses a picture made from `demos/*/preview.jpg`,
so they join it only after this is run (needs Node and Playwright):

```
node _tools/build-wall.mjs
```

It rewrites `assets/wall.webp`, `assets/wall-small.webp` and `assets/concepts.json`. Commit and push all three together.
The six phone pictures (`assets/phone-*.webp`) are separate captures, and this does not update them.
