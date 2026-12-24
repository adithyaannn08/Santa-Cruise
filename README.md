# Santa Cruise

An endless third-person Christmas rhythm arcade game. Rust owns the beat clock, seeded house sequence, judgment, speed, combo, ammunition and refill timer. Three.js renders the world and Web Audio mixes the supplied playlist and game sounds.

## Run

The generated `pkg/` and pinned local Three.js modules are included. From this directory:

```powershell
python -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000). Click **Start sleigh ride** to enable audio. A WebGL-capable desktop browser is recommended.

To rebuild, install Rust with rustup, then run

```powershell
rustup target add wasm32-unknown-unknown
cargo install wasm-pack --locked
cargo test
wasm-pack build --target web
python -m http.server 8000
```

The first build needs internet access for dependencies. On Windows, install the MSVC C++ build tools if the Rust linker is missing. The server must serve the directory over HTTP.

The scene uses a curved planet with a third-person camera. Drag the scene to orbit the sleigh and use the mouse wheel to zoom.

## Controls

- Follow the colored tiles down to the glowing **PRESS AT LINE** bar. Press the matching lane as its tile crosses the bar. The lanes also accept clicks or taps.
- **D / F / J / K** deliver to the red / blue / green / gold chimney respectively. The colored buttons also accept pointer input.
- **Space** requests a refill when supplies are below 100. The singing elf delivery takes eight seconds of active play.
- **Esc** pauses or resumes. **R** restarts the seeded run.
- Add `?debug=1` to the URL for FPS, beat, speed and timing error. **P** toggles autoplay in debug mode.

A hit within 110 ms is Perfect and within 220 ms is Good. A wrong press costs speed and combo. Expired houses count as misses. Successful deliveries use one present. The run continues indefinitely.

## Configuration

- `src/game.rs` contains the Rust timing and game rules. The base tempo is 100 BPM, speed ranges from 0.70 to 1.60, and updates are capped at 50 ms.
- `js/config.js` contains the planet radius, lane angles, radians per beat, colors, model size, scale, rotation, position and chimney offset.
- `js/scene.js` and `js/village.js` contain the camera, lighting and scenery. The camera adapts to narrower viewports.

## Assets

The Nixie HUD renders digits from `models/nixie.glb` and falls back to CSS if the model cannot load. The supplied 12-tree pack (using its four evergreen variants) is installed as `models/trees.glb` and instanced throughout the world. Decorative houses have been removed.

The supplied models are installed as `models/house.glb` and `models/sleigh.glb`. Replace them with compatible uncompressed glTF binary files if desired. Adjust their transforms in `js/config.js`. The supplied house has no named chimney, so its glowing rim and smoke use the configured offset. If a replacement has a mesh or material named with “chimney”, only that material is tinted. A failed model load uses a primitive fallback and logs a warning.

The optional supplied Last Christmas font is `fonts/LastChristmas.otf`. Its accompanying personal-use notice is in `fonts/LICENSE-NOTICE.txt`. Obtain an appropriate license for commercial use or remove the font and use the CSS fallback. The supplied concept image is in `reference/concept.jpeg`.

Three.js 0.180.0 is vendored under `vendor/three` with its license. No bundler or runtime CDN is required. Model textures and geometry remain the supplied assets. Their use is subject to their respective licenses.

## Implementation choices

A shuffled four-lane bag gives each lane a fair introduction and prevents long repetitions. The beat clock advances in Rust at the current speed. The game pauses on window blur and visibility loss. Playlist tracks play at their original speed, independently of the game clock.

## Music and volume

The seven supplied recordings are listed in `js/music.js` and stored in `audio/music/`. Playback cycles through the list with a 3.5-second preview before each track. The right-side card shows **Up next** and **Now playing** and can be reopened with its music button. Playback and the preview timer pause with the game. The recordings remain subject to their original licenses.

The menu provides separate main, music and surrounding volume sliders. Surrounding volume controls Santa, the elf, the jingle ambience and game effects. Settings are saved locally.

The menu's **Mute music** setting is saved locally. It silences the soundtrack while keeping Santa's voice, the elf and the jingle bells audible. Santa speaks at each multiple of ten in the combo.

## Resupply courier

The supplied `models/elf.glb` appears during a refill, sings while carrying the supply crates to the sleigh, then flies away with neon jet exhaust. The eight-second delivery pauses with the game. A quiet jingle-bell loop plays during active play. The supplied recordings are in `audio/` and remain subject to their original licenses. The elf's size and orientation are adjustable in `js/config.js`. Drag the scene to inspect the sleigh from either side.
