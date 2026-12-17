# Listen

**With G you get some fairy glisten**

Listen is a browser app for making cinematic sound effects fast, without digging through a thousand options. You can generate 8-bit blips, explosions, generator shutdowns, sweeping whooshes and goosebump choirs from presets. You can also record your own sounds (a knock, a clap, a scrape) and turn them into something big with one tap. Everything runs on your device and nothing is uploaded.

**Live at:** [listen.michels.world](https://listen.michels.world)

## Features

### Home page
- The app opens on a home page: **New project**, **start from an audio or video file** (tap or drag and drop) or **start with a recording**. Each of these opens a new project.
- Below that is the list of your projects (open, rename, duplicate, delete) and the storage used.
- The back button (or back gesture) never leaves the app by accident: it closes the Sound Workshop or Chord Glide, then returns from a project to the home page. ‹ next to the project name goes home as well.

### Create — presets
- **Themes**: Standard, Sci-Fi, Fantasy, RPG, Horror and Retro (8-Bit), each with 8 fitting sounds, e.g. Sci-Fi → *Laser shot, Shield up, Generator shutdown, Teleport, Spaceship fly-by*.
- Preview a sound, make a quick **🎲 Vary** version, or add it to the track.
- **Edit in Workshop** opens the selected preset in the Sound Workshop, and **New sound** starts there from a single sine wave.

### Sound Workshop
- A full-screen editor for building sounds step by step, with its **own undo/redo**.
- Every sound is made of **1–4 layers** that play together. Every layer has the **same sections with the same controls**, so a sound can always be understood and rebuilt:
  - **Source**: the raw material, either Sine, Triangle, Saw, Square, **Noise** (bright, medium, dark) or **Notes**. Notes come with an instrument (synthesized: E-piano, Bell, Pluck, Organ, Pad, Chip; or one of the 20 **🎙 recorded instruments**, the same as in the Loop station: piano, guitars, strings, winds, brass, organs …, and **🎙 Acoustic drums**), a play mode (single note, chord, arpeggio, random notes) and a mood (Major, Minor, Pentatonic, Dreamy, Mysterious, Dark, Power).
  - **Pitch**: start pitch → end pitch with a curve (for Notes: root note and glide, plus your own notes, see below)
  - **Volume** (first section): level, length, start time, fade in, fade out. Fade out at 0 % keeps a constant level until the end, like a tone generator
  - **Brightness**: low-, high- or band-pass filter, start → end with a curve, resonance
  - **Movement**: vibrato, pulse, pan start → pan end, stereo width
  - **Character**: drive and bit depth
- Volume, Source and Pitch are open by default; the other sections are collapsed and show a one-line summary.
- **Controls**: choices (Source, Noise color, Instrument, Play, Mood, Filter …) are buttons. Numbers are round knobs: tap one, then swipe the **vertical jog wheel** next to them up or down. A dot on the wheel marks the default value, and a short note explains what the setting does. Double-tap a knob to reset it.
- **Mix**: the wave of the whole sound with a playhead. Tap or drag on it to set the position. ▶/❚❚ plays and pauses, ■ stops and returns to the start. 📌 pins the mix at the top while you scroll.
- **Layer waves**: every layer shows its own wave with a playhead while playing. Tap the wave to switch between *layer only* (its own length) and *in the mix* (its position within the whole sound).
- **Autoplay** (Off / Layer / Mix, default Off) decides what plays after a change. *Layer* plays the changed layer, *Mix* plays the whole sound.
- **🎙 Acoustic drums** in a Notes layer shows **drum pads** (kick, snare, rimshot, side stick, closed and open hi-hat, ride, crash, three toms) instead of keys: *Single* plays one hit, *Chord* hits the picked drums together (kick + crash), *Arpeggio* plays them as a pattern in the order you tap them (the pads show their places), *Random* scatters them. Notes per s sets the speed; Glide and Vibrato tune the drums (a falling tom roll).
- **Pick your own notes** for Notes layers: tap keys on a two-octave **piano keyboard** (octave buttons ◀ ▶), tap a **6-string fretboard** (frets 0–12, standard tuning), or type note names and chords (`C E G`, `A3`, `Am`, `G7`, `Fmaj7`, `Dsus4`; German `H`, `Fis`, `Es` also work). Picked notes replace the automatic root note and chord. *Single* plays the first note, *Chord* plays all of them, *Arpeggio* plays them in the order you picked, *Random* picks among them. Each tapped note is previewed with the layer's instrument.
- Example: *Big explosion* = bright noise getting darker (the blast) + a sine dropping from 150 to 45 Hz (the punch) + dark noise fading in (the rumble).
- ▶ on a layer plays only that layer and turns into ■ to stop it. Switching layers off lets you hear what each one adds. Layers can be duplicated and removed.
- **Variants**: copy the sound as variant B, C … change it and tap the letters to compare.
- Start from any preset or from a simple sine layer. **Add to track**, or **Update clip** when the Workshop was opened from a clip (*Edit in Workshop*).

### Rebuild from audio
- In the Sound Workshop, **🎙 Rebuild from audio** analyses a sound (up to 10 s) and rebuilds it with layers you can keep changing. The source can be a file (audio or video), a microphone recording, the selected clip or the timeline selection. Longer sources first open the section picker.
- **Rebuild as**:
  - **Auto** picks one of the three modes below.
  - **Voice** is for speech and singing. It creates a *Voice* layer that keeps the words understandable, plus a noise layer for S, T and H sounds.
  - **Tone** is for whistles, beeps and melodies.
  - **Noise** is for hits, whooshes and wind.
- **Style** is applied right away and stays editable: *Natural*, *16-bit* (24 kHz, 12 bit), *8-bit* (11 kHz, 6 bit, square wave voice) or *Robot* (monotone pitch).
- The result is added as a **new variant**, so the current sound is kept. **Orig** in the mix bar plays the original for comparison (only during this Workshop session).
- **Curves**: rebuilt layers follow measured **pitch**, **volume** and **brightness** curves instead of a simple start → end. The curve is drawn over the layer wave; choose it with the curve buttons and **drag on the wave to reshape it**. *Pitch shift* and *Brightness shift* move a whole curve, and *Remove curve* turns it back into a normal start → end setting.
- **Voice source**: stores how the timbre of the voice changes over time (a vocoder, 18 bands, 100 frames per second) instead of the audio itself. You choose what the voice is made of: *Saw* (clear robot), *Square* (8-bit console), *Thin pulse*, *Noise* (whisper) or *Sine*. *Formant* makes the character bigger or smaller without changing the pitch, and *Breath* controls S/T/H sounds. Changing the layer *Length* speeds the voice up or slows it down without changing its pitch.
- **Sample rate** (Character section) is new for every layer: lower values give the grainy sound of old consoles.

### Chord Glide
- **🎹 Chord glide** in the Create tab: type a few chord names (`Am F C G`, `Dm Bb F C`, `Cmaj7`, `Dsus2`, `C/E` …) or tap an idea (*Epic, Hopeful, Dreamy, Sad, Mystery, Space*, 🎲 *Random* with a chosen number of chords, 2–16, or any number).
- Five voices by default (a bass with a sub octave plus four upper voices; *Keys at once* sets 2–8) slide smoothly from chord to chord. Each voice moves to the nearest note of the next chord, so the chords melt into each other.
- **Melody** mode: type single notes with their octave (`A3 E4 C#5`) for one gliding voice instead of chords.
- `*2` after a chord or note makes it twice as long (`Am*2`, `E4*1.5`, `C5*0.5`). In the Loop station it counts as two chords' worth of time.
- **Voices and animals**: one-tap starting points that set everything at once — Wolf, Cat, Cow, Whale, Owl, Monkey, Bird, Sigh, Hum, Ghost choir.
- Shown as a **piano roll**: keyboard on the left, chord names on top, one glowing line per voice, a yellow playhead and lit keys for the notes that sound. **Drag a dot** up or down to move that note; tap elsewhere to move the playhead.
- The choices are all buttons:
  - **Sound**: Pad, Strings, Glass, Choir, Chip, Organ, Brass, Supersaw, Flute, Soft, Dark, Ooh, **Voice**
  - **Recorded**: one of the 20 recorded instruments instead of a synth sound. Held ones (strings, winds, brass, organs) glide like the synth sounds and hand over to the next recorded note while they slide; piano, guitars, harp and xylophone strike again on every chord and bend while they ring.
  - **Voice** sings vowels: type one per chord or note (`i a u`, `mi-a-u`; a e i o u ä ö ü, m/n to hum) and it morphs from vowel to vowel while the pitch glides. **Voice size** (Small, Medium, Big, Giant) moves the vowel resonances, from a cat to a whale.
  - **Keys at once**: 2–8 notes held together (the bass plus 1–7 voices above it)
  - **Each note**: *Connected*, *Syllables* (the volume dips between notes, like "hu-hu") or *Separate* (short gaps)
  - **Length per chord** (or note): 0.1–5 s
  - **Glide**: Short, Medium, Long, Always
  - **Loop**: the last chord glides back into the first, so the sound repeats without a gap. The preview plays it endlessly; on the track, duplicate the clip to repeat it.
  - **Start**: all voices start together and spread into the first chord, *from a note* (with octave, e.g. `C6`; empty = one octave above the top voice) or *from a chord* (e.g. `Am`), or *Straight* on the first chord
  - **End**: *Long* (slow fade and the full hall), *Short*, or *Cut* (stops exactly at the end of the last chord)
  - **Space**: Dry, Room, Hall
- **Undo / redo** (↶ ↷, Ctrl+Z / Ctrl+Y) for every change in Chord Glide.
- **Add to track** makes a clip that can be reopened with **Edit chords**; it can also be saved to My Sounds and used with Magic Transform like any other clip.

### My Sounds
- A library shared by **all projects**: save sounds from the Workshop or any clip (*Save to My Sounds*, effect chain and trim included).
- Play, add to the track, rename or delete saved sounds.

### Magic Transform — effect chains
- **Recipes** apply a whole effect chain with one tap: *Monster, Giant step, Cinema hit, Explosion punch, Sci-fi door, Sword clang, Robot, Ghost, Space echo, Underwater, Radio, Pixie*.
- Every clip shows its effect chain step by step, so you can see what is happening: each step can be switched on/off, edited (same dials), moved up or down, or removed.
- 18 effects: Tape speed, Pitch (keeps length), Stretch (keeps pitch), Reverse, Distortion, Bitcrusher, Filter, Bass (incl. sub octave), Echo (normal / ping-pong), Reverb, Move L/R, Ring modulator, Flanger, Tremolo, Cinema boom (sub boom, can line up with the loudest hit), Volume & fades, Normalize, Trim silence.
- **Save as recipe** stores your own chains. They appear as extra chips, can be deleted, and work across projects.
- **A/B: original** plays the untouched source. Effects are non-destructive: the source sound is never changed.

### Add audio
- Load audio files, or video files (only the sound is used), by tapping or drag & drop.
- **Share to Listen**: once installed (Android), audio and video can be shared directly into the app.
- Long files (default: over 5 minutes, adjustable; 0 = always) first open a **section picker** with a waveform, start/end sliders and a preview, so only the part you need is kept. *Always pick a section first* forces the picker for every file.
- **Record with the microphone**, with a level meter. After recording, the app jumps straight to Magic Transform.

### Tracks & export
- Up to **8 tracks**, colored and numbered (can be switched off in Settings). Projects from earlier versions open with their clips on Track 1.
- **Track heads** (left, fixed while scrolling): tap = make the track **active** (new clips from Create, the Workshop, recordings, imports and My Sounds land there at the playhead); tap the active track again = **track settings** (name, volume, pan, move up/down, duplicate, delete).
- **M** mutes a track. **S** solos it *exclusively* for quick A/B comparisons; **hold S** to add more tracks to the solo. Muted or not-soloed tracks are dimmed, and changes apply instantly while playing.
- **Duplicate track** copies the track with all its clips, which is handy for trying a variation and comparing it with Solo.
- Clips can be placed freely and overlap (they are mixed). They snap to other clips on any track, to the playhead and to 0. Drag a selected clip up or down to move it to another track.
- The timeline shows up to 4 tracks by default; drag the **grip** under it to make it taller or smaller (saved per project).
- Clip actions: **Edit in Workshop** (Workshop sounds), **Split** at the playhead, **Trim to selection**, **Duplicate**, **Save to My Sounds**, **Delete**.
- Tap the ruler to place the playhead; drag along the ruler to select a range. Play, back to start, loop, and zoom (−, fit, +).
- **Export** everything, the current selection, the selected clip or the **active track** as **MP3** (320/192/128 kbps) or **WAV** (16/24-bit), in stereo or mono, with optional normalization (peak −1 dB). Muted and not-soloed tracks are left out of "Everything" and "Selection". Exports can be downloaded or shared via the share sheet.
- **Undo/redo** (default 20 steps, adjustable 5–100 in Settings) also covers track changes. Desktop shortcuts: Space = play/pause, Ctrl/Cmd+Z / Ctrl+Y = undo/redo, Delete = delete clip.

### Loop station
- Switch a project between **〰 Track** (the waveform timeline) and **▦ Loop station**: a piano roll with bars and beats, like the pattern editor of a DAW.
- **Tap** the grid to place a note, **tap a note** to remove it, **drag** a note to move it and drag its right edge to make it longer. New notes get the last length you used. Drag empty space (or use the mouse wheel) to scroll.
- Settings: **BPM** (type any tempo from 10 to 400, or pick a common one from the list), **1–8 bars**, **grid** (¼, ⅛, 1/16).
- Play / stop, the position and undo / redo sit in the project bar, which stays at the top while you scroll.
- Up to **four parts** play together, each with its own sound (E-piano, Bell, Pluck, Organ, Pad, Chip, Bass, Slide lead, Drums), volume and mute. Notes of the other parts show as grey ghost notes. **Drums** show named rows (kick, snare, clap, hats, tom, rim, crash). With **Slide lead**, notes that touch slide into each other.
- **Recorded instruments**: Piano, acoustic, nylon and electric guitar, electric bass, contrabass, harp, xylophone, violin, cello, flute, clarinet, saxophone, bassoon, trumpet, French horn, trombone, tuba, pipe organ and harmonium. They are real recordings (a note about every third semitone, the notes in between are pitched from the nearest one). Each instrument loads on first use (about 0.2–1.3 MB) and then also works offline. Plucked and struck instruments ring out after the note; held ones (strings, winds, organs) sound as long as the note.
- **Acoustic drums**: a recorded drum kit (about 0.7 MB, loaded on first use) with crash, ride, open and closed hi-hat, rimshot, snare, side stick, three toms and kick. Each drum has three recorded hits that take turns, so repeated hits don't sound like a machine. Switching between the synth drums and the acoustic kit keeps the pattern.
- **Sounds as parts**: choose *Sound (Workshop, My Sounds …)* and pick a preset, a sound from My Sounds or a clip of the project (or make a new one in the Sound Workshop). It plays on every note like a sampler: C4 plays it as it is, other notes change its pitch. *Each note plays* the whole sound or only as long as the note. **Edit in Workshop** changes it and **Update loop part** brings it back.
- **Chord Glide as a part**: choose *Chord glide* (or **Edit chords**) to type chords in Chord Glide. The part fits the loop: tempo and bars come from the Loop station, and *Each chord lasts* spreads the chords over the loop (*Fit loop*) or gives each ½, 1 or 2 bars. The last chord always glides back into the first. Its voices show as glowing lines with the chord names above the bars.
- **＋ Loop** in the Sound Workshop and in Chord Glide adds the sound as a new part of the Loop station.
- ▶ plays the loop endlessly; changes are heard right away.
- **Add to track** turns the loop into a clip that repeats it 1×, 2×, 4× or 8×. **Edit loop** on such a clip brings it back into the Loop station (**Update clip**).
- Loop edits are part of the project's undo/redo.

### Projects
- Projects save automatically while you work (and right away when the app is closed or sent to the background) and reopen on the next visit.
- **Projects…** in the menu: open, rename, duplicate or delete projects, create new ones, and see the storage used.
- Audio that is no longer used is cleaned up when a project is opened.

### General
- Dark mode by default (toggle in the menu), mobile-first layout, fullscreen button
- Installable PWA, works offline
- No tracking, no cookies, no third-party requests

## How it works

All sounds are synthesized sample by sample in plain JavaScript at 48 kHz, and no sample files are bundled. Each Workshop layer runs the same pipeline:

source (oscillator / noise / instrument notes) → pitch curve and vibrato → state-variable filter → envelope and pulse → drive and bit reduction → panning

The layers are then mixed and normalized. The synthesized instruments: E-piano as 2-operator FM, Bell as inharmonic partials, Pluck as a Karplus-Strong string, Organ as drawbar harmonics, Pad as detuned saws, Chip as a square wave. Recorded instruments play the nearest recorded note faster or slower and follow the layer's glide and vibrato; a layer that uses one shows as silent for a moment while its recordings load (renders for clips, exports and My Sounds wait for them). Rebuilding uses a YIN pitch tracker (plus zero-crossing measurement for high pure tones), per-frame loudness, spectral centroid and 18 band levels; the Voice source resynthesizes these bands with a band-normalized channel vocoder. Each layer uses a seeded random generator, so a clip stores only its *recipe* (layers, variants, seed). This keeps projects tiny and lets every sound be reopened in the Workshop later.

Effect chains are re-rendered from the original source whenever a step changes, and rendered results are cached. Pitch and Stretch use a WSOLA time-stretcher. Reverb runs through a generated impulse response in an `OfflineAudioContext`. Imported and recorded audio is decoded with `decodeAudioData` and stored as a blob in IndexedDB (recordings and trimmed or video sources as WAV). Projects and *My Sounds* are stored there as well. WAV encoding is built in, and MP3 encoding uses the vendored [lamejs](https://github.com/zhuker/lamejs).

Chord Glide picks the four upper notes of every chord by trying all close voicings that contain the chord tones and taking the one with the least total movement from the previous chord; the bass takes the root (or the note after a slash) nearest to the previous bass note. Glides use a smoothstep curve in semitones and end exactly when the next chord starts. Its hall is a fast Freeverb-style reverb (damped comb and allpass filters), so a whole progression renders in about a second. Seamless loops (Chord Glide and the Loop station) are rendered twice in a row and the second pass is kept, so the tails of the end already sound at the start; Chord Glide also crossfades the first 50 ms.

Clips made with the generator of v0.1.0 keep playing. They are still rendered by the old engines but can no longer be opened for editing.

## Files

- `index.html`: markup
- `style.css`: styling
- `app.js`: synth engines, effects, timeline, projects, import/recording, export
- `glide.js`: Chord Glide (voice leading, glide synth, piano roll editor)
- `loop.js`: Loop station (pattern piano roll, drum and bass synths, loop rendering)
- `instruments/`: recorded instrument samples (`<instrument>/<midi note>.mp3`, `index.json` lists the notes and whether an instrument is held), see `instruments/LICENSE.txt`
- `sw.js`: service worker (offline cache, share target)
- `site.webmanifest`: PWA manifest including `share_target`
- `favicon.ico`, `android-chrome-192x192.png`, `android-chrome-512x512.png`: repo root
- `icons/`: `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `favicon.webp`, `og-image.png` (link preview without transparency)
- `vendors/lamejs/lame.min.js`: MP3 encoder (**download it once**, see below)

## MP3 encoder (vendored, one-time download)

Listen never loads anything from a CDN at runtime. Download the MP3 encoder once and commit it:

1. Download **https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js**
2. Save it as `vendors/lamejs/lame.min.js`

```
vendors/
└── lamejs/
    └── lame.min.js
```

Without this file the app still works completely, but MP3 is greyed out in Export and only WAV is available.

## Browser support

Works in current Chrome, Edge, Firefox and Safari. Which video and audio formats can be read depends on the browser: MP3, WAV, AAC/M4A, MP4 and WebM work almost everywhere, while FLAC/Opus/OGG can be missing in older Safari versions. Sharing into the app (share target) is supported on Android with Chrome/Edge when the app is installed.

## Credits
- Recorded instruments: samples from [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus P. Brosowsky, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Listen uses a selection of notes, converted to mono, shortened and re-encoded (see `instruments/LICENSE.txt`).
- Acoustic drums: [Big Rusty Drums](https://github.com/sfzinstruments/karoryfer.big-rusty-drums) by Karoryfer Samples, CC0. Listen uses three hits per drum, close and overhead microphones mixed to mono.
