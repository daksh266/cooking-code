# Three.js

These are the official, unmodified build files of [Three.js](https://threejs.org) version 0.187.0, released under the MIT License (see `LICENSE`).

- `three.module.js` is the file the site imports. It loads `three.core.js` next to it.
- The page maps the name `three` to `three.module.js` with an import map, so the code can write `import * as THREE from 'three'`.

To update, download a newer version of the `three` package from npm and replace these two files with `build/three.module.js` and `build/three.core.js`. Nothing else in the project needs to change.
