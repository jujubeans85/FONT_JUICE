# Juice Fonts · Voice Brush

[Open Voice Brush](https://jujubeans85.github.io/FONT_JUICE/) · [Music](https://jujubeans85.github.io/FONT_JUICE/?v=film2#music) · [Classic composer](https://jujubeans85.github.io/FONT_JUICE/classic.html) · [A4 handwriting sheet](templates/FONT_JUICE_Handwriting_Template.pdf)

Voice Brush replaces the Juice Fonts front page. Shape lettering with a voice, send an animation or print the same piece at wall scale. Try **Load demo → Play → Compare** to see how the voice changes the letters.

## Music

Open **Music** and tap the picture or the play button to hear Afterglow, a 34-second demo synthesised locally. **Choose a track** accepts audio files your browser can decode, between 1 second and 10 minutes and up to 80 MB. MP3 and PCM WAV are good starting points. Large files require more device memory. The browser holds the song until you reload or replace it. No music upload or speech service is used in this workspace.

- **Notes** draws a ring of estimated pitches. **Weave** overlaps up to seven recent notes. **Title** accepts a title or up to 30,000 characters of lyrics. Choose **Note circle**, **Double helix** or **Constellation** to change how the music moves. Choose any studio lettering style, including My sketches.
- The arrows pause at neighbouring marks. Tap the image to play or pause. **Save art** saves the visible composition, normally at 3000 × 3000 pixels. The first frame previews the completed circle.
- **Full track to Studio** copies the full audio and the current animation. Notes and Weave turn pitch letters into timed groups of seven. Title sends the words you entered. **12s to Studio** takes just the passage at the playhead. **Undo** restores the previous take.
- **Save / share clip** exports the moving artwork directly. To add caption timing, a photo or a second animation, send the song to Studio first.
- The analyser measures 32 bands and an estimated pitch 25 times per second. It looks for a regular 880 Hz pulse, otherwise it spaces marks across the song and nudges them towards musical attacks. The lettering is an interpretation. Polyphonic music can suggest several pitches at once.

Run `node tests/music.cjs` to check the demo, note timing, pulse detection, silence and cancellation. The four music scripts and stylesheet in `brush/` also ship with the portable export.

## Studio

1. Use **Import audio** or **Record** for up to 10 minutes. Imports can be up to 80 MB. Original audio plays with the artwork. A lower-resolution mono copy drives the analysis. Use the clip controls for a video excerpt, since **Trim take** replaces the take with an excerpt of that mono copy and recalculates timings.
2. Paste up to 30,000 characters into **Words & subtitles**, or choose **Import lyrics** for TXT, SRT or VTT. Each new line starts a cue. Plain text gets estimated timing based on line length. Ordered, non-overlapping SRT and VTT cues keep their time windows and gaps. Long lines split into shorter phrases within that time.
3. Select a line below the waveform and open **Timing**. Adjust its start and end, then **Apply**. Tap a word to move its onset to the playhead. **Save SRT** backs up cue times before edits. Changing the number of lines redistributes timing. **Show subtitles** adds a readable caption below the animated artwork.
4. Pick the lettering. **Interlock** controls connected styles. **Voice effects** maps volume to weight, pitch to height, rhythm to spacing, pauses to gaps and emphasis to light and tilt. Choose **Trace**, **Pulse**, **Wave**, **Orbit** or **Glint** in the animation menu. Add a **Music layer** behind the letters or set it to Off.
5. Inspect **Highlights** and, where available, **Joins**. **Save art** exports the current lettering as PNG or SVG with optional transparency. Photos and captured marks remain raster images inside SVGs. Mural uses the selected cue.

## Video

Choose **Save / share clip** in Music or Studio, or **Make video** in Message. The full track is selected initially. Enter start and end seconds to export just a section without trimming the project. **Include sound** controls audio. Press **Make clip** and keep the window in the foreground while it renders. Switching away cancels the export.

The preferred output is 24 fps H.264 MP4 with AAC sound when enabled. A real-time recorder can produce MP4 or WebM depending on browser support. Long renders need extra memory, time and storage. Preview, then **Save** or use **Share** where file sharing is supported. On other devices, save the file and share it from Files.

The microphone requires permission and HTTPS or localhost. Optional **Use spoken words** dictation may send audio to the browser’s speech service. Leave it off for local recording. Imported audio shapes the lettering without transcribing it. The browser can retain text and settings locally. Save your work before closing. Recordings and imported audio must be reloaded after closing.

## Sketches

- Add photos or scans up to 24 MB each. Crop a mark, adjust cleanup and assign it to A–Z or 0–9. For evenly spaced sheets, import an image and use **Sheet grid → Review full sheet**. Check labels and skip unwanted cells.
- To keep an interlock like **LOV** intact, select **Joined letters**, type its 2–12 letters or digits and save the whole crop. The longest matching join wins. It travels as one mark through the animation and wall templates. Spaces keep adjacent words apart.
- Keep several versions and select a favourite. **Use my letters** applies your crops. Orange chisel fills missing characters.
- **Back up all** or **Back up this sheet** before switching devices or clearing browser data. If storage shows **Session only**, back up before closing. Keep the JSON private. It includes original photos and metadata. **Restore** merges versions and keeps current choices.

## Message

Add a recipient, sign-off and note. Preview before saving or sharing. **Include recording** embeds the current take. The selected lettering, timing, subtitles, music layer and background travel with the artwork. An HTML card with audio includes the entire current recording and may include its embedded metadata. To send just a passage use **Make video**.

**Make card** creates a self-contained HTML animation for browsers with JavaScript enabled. **Make video** records MP4 or WebM where supported. Keep the tab open while it renders.

## Mural

Set either dimension in centimetres, including clear margins. Pick A4 or A3, orientation and overlap. Compare the tile map with **Colour reference**. Choose a combined trace or separate available layers for outer shape, colour edges, joins and highlights.

**Check scale first.** Print the guide at 100% with Fit disabled. Both bars must measure 100 mm. Test one tile before printing a large run. Raster traces are capped at 8,000 pixels per side and 10 megapixels per layer.

Start at R01 C01. Trim the dotted frames, align both crosses on each overlap and keep the same top-left origin for all layers. Trace only the art. Paint highlights last.

## Running and maintaining

Run `python3 -m http.server 8000` from the repository root and open [localhost](http://localhost:8000/). GitHub Pages serves the root of `main`. Keep `.nojekyll` for static publishing. **Tools and help → Save offline app** saves a clean HTML copy without personal data.

- `index.html` and `brush/app.js` run Voice Brush. The `brush/` modules share the same lettering between playback, `brush/send.js` and `brush/wall.js`. `brush/sketch.js` manages local originals and crops.
- [Classic](classic.html) retains handwriting controls, dictation and transparent PNG export in `working.js` and `working.css`. Both composers share six background slots.
- `working.html` redirects to the root with query and fragment intact. `?mask=7` opens the composer. Explicit `fish`, `id`, `slot`, `tag` and `nfc` queries still forward to `mimi21/`. `sw.js` retires old installations. `legacy-index.html` is historical.
- [Original captures](data/adam-hand-v1.b9cc17b0a0b3.js) contain 268 variants. [Orange chisel](data/adam-hand-capture03.b28f4d48280e.js) has 266 measured samples across 67 characters. The fourth 9 and backslash cells were blank. Keep future batches separate and full sheets private.
- [Template generator](scripts/create-handwriting-template.py) · [Cell coordinates](templates/capture-03-manifest.json) · [Extraction script](scripts/extract-capture-03.py) · [Capture record](data/capture-03-extraction.json)

Run `node tests/captions.cjs` for subtitle imports, timing and pagination, and `node tests/track-sound.cjs` for long recordings and stereo imports. Run `node tests/voice-brush.cjs` for the studio, timing, joins and layer registration. With `@napi-rs/canvas` available, run `node tests/composer.cjs` for classic rendering, captures and routes. Verify microphone access, sharing, Home Screen behaviour and printer scale on target devices.
