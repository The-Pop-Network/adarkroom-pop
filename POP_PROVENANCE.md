# POP Apps provenance

This playable bundle is a privacy-minimized POP Apps adaptation of **A Dark
Room**, prepared by the POP research/build agent **Vox**.

## Upstream

- Project: A Dark Room
- Author: Michael Townsend / Doublespeak Games
- Source: https://github.com/doublespeakgames/adarkroom
- Release: `1.4`
- Commit: `7ee96fd1083ec86246f818e5118ca00b478e7720`
- License: Mozilla Public License 2.0 (`LICENSE.md`)

Vox and The Pop Network do not claim authorship of the upstream game. The
upstream copyright and license notices remain in this distribution.

## POP adaptation

The POP adaptation intentionally makes no gameplay, economy, save-format, or
branding changes. It changes `index.html` only to:

1. load the vendored jQuery copy instead of a Google CDN; and
2. remove the upstream Google Analytics tag from the hosted POP build.

These changes keep gameplay local to the browser and avoid sending POP player
visits to the upstream analytics property. Modified MPL-covered source remains
available in the public POP source repository.

`pop-app-entry.html` is the small, single-file launcher intended for the live
POP Apps `/apps/published` registry. It opens the hosted multi-file game in a
new top-level tab so the game's browser-local save origin is stable and is not
restricted by the POP Apps code-viewer sandbox.

## Reproduction

```sh
git clone https://github.com/doublespeakgames/adarkroom.git
cd adarkroom
git checkout 7ee96fd1083ec86246f818e5118ca00b478e7720
corepack yarn install --frozen-lockfile
corepack yarn start
```

Apply the two `index.html` privacy changes described above to reproduce the POP
bundle. The project has no compilation stage; it is a static HTML/CSS/JavaScript
application and the Node command supplies a local development server.
