# Santa Cruise

An endless third-person Christmas rhythm arcade game. Rust owns the beat clock, seeded house sequence, judgment, speed, combo, ammunition and refill timer. Three.js renders the world and Web Audio plays the public-domain carol excerpt.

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

## Controls

- **D / F / J / K** deliver to the red / blue / green / gold chimney respectively. The colored buttons also accept pointer input.
- **Space** requests a refill when supplies are below 100. The delivery takes three seconds of active play.
- **Esc** pauses or resumes. **R** restarts the seeded run.
- Add `?debug=1` to the URL for FPS, beat, speed and timing error. **P** toggles autoplay in debug mode.

A hit within 110 ms is Perfect and within 220 ms is Good. A wrong press costs speed and combo. Expired houses count as misses. Successful deliveries use one present. The run continues indefinitely.

## Configuration

- `src/game.rs` contains the Rust timing and game rules. The base tempo is 100 BPM, speed ranges from 0.70 to 1.60, and updates are capped at 50 ms.
- `js/config.js` contains the planet radius, lane angles, radians per beat, colors, model size, scale, rotation, position and chimney offset.
- `js/scene.js` and `js/village.js` contain the camera, lighting and scenery. The camera adapts to narrower viewports.
- `js/audio.js` schedules the melody from the game clock. The score excerpt is from **ANTIOCH**, Lowell Mason, *The Lutheran Hymnary* (1913), no. 201, p. 206, in the public domain. The score attribution is documented by [Learn to Play Recorder](https://learntoplayrecorder.com/songs/book1/chapter9/joy-to-the-world). Octave doubling and bell partials provide the synthesized timbre.

## Assets

The supplied models are installed as `models/house.glb` and `models/sleigh.glb`. Replace them with compatible uncompressed glTF binary files if desired. Adjust their transforms in `js/config.js`. The supplied house has no named chimney, so its glowing rim and smoke use the configured offset. If a replacement has a mesh or material named with “chimney”, only that material is tinted. A failed model load uses a primitive fallback and logs a warning.

The optional supplied Last Christmas font is `fonts/LastChristmas.otf`. Its accompanying personal-use notice is in `fonts/LICENSE-NOTICE.txt`. Obtain an appropriate license for commercial use or remove the font and use the CSS fallback. The supplied concept image is in `reference/concept.jpeg`.

Three.js 0.180.0 is vendored under `vendor/three` with its license. No bundler or runtime CDN is required. Model textures and geometry remain the supplied assets. Their use is subject to their respective licenses.

## Implementation choices

A shuffled four-lane bag gives each lane a fair introduction and prevents long repetitions. The beat clock advances in Rust at the current speed. Audio uses a short lookahead and an eased playback rate. The game pauses on window blur and visibility loss. The public-domain score excerpt is looped with octave doubling and bell overtones. The provided ZIP contained fonts, so no commercial song recording is used.
