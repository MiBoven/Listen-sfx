# Changelog

### 0.15.0 — 2026-12-17 — Recorded instruments in Chord Glide
- Chord Glide can play the 20 recorded instruments ("Recorded" below the sounds), also in Melody mode and as Loop station parts
- Held instruments glide and hand over to the nearest recorded note with a short crossfade; their recordings now loop endlessly, so long chords keep sounding
- Piano, guitars, harp and xylophone strike again on every chord and bend while they ring
- Dragging a note previews it with the recorded instrument

### 0.14.0 — 2026-12-17 — Acoustic drums in the Sound Workshop
- The recorded drum kit is now also an instrument of the Notes source: 🎙 Acoustic drums
- Drum pads instead of keys: pick kick, snare, hi-hats, cymbals and toms; in Arpeggio they play as a pattern in the order you tap them
- Chord hits drums together, Random scatters them; Glide and Vibrato tune the drums
- Layer and pitch summaries name the drums

### 0.13.0 — 2026-12-16 — Acoustic drum kit in the Loop station
- New Loop station sound "Acoustic drums": a recorded kit with crash, ride, open and closed hi-hat, rimshot, snare, side stick, high tom, tom, floor tom and kick
- Three recorded hits per drum take turns, so repeated hits sound natural
- Switching between synth drums and the acoustic kit keeps the pattern (ride, high and floor tom become hi-hat and tom on the synth kit)
- Samples from Big Rusty Drums by Karoryfer Samples (CC0), credited in About and the README

### 0.12.0 — 2026-12-16 — Recorded instruments in the Sound Workshop
- The 20 recorded instruments (🎙 Piano, guitars, strings, winds, brass, organs …) are now also instruments of the Notes source in the Sound Workshop
- They follow glide and vibrato, and work with single notes, chords, arpeggios and random notes; guitars open the fretboard note picker
- A layer that uses one loads it on first use and redraws once it is there; clips, exports and My Sounds wait for the recordings
- The loader is shared by the Sound Workshop and the Loop station

### 0.11.0 — 2026-12-16 — Recorded instruments in the Loop station
- 20 recorded instruments as Loop station sounds: piano, guitars, basses, harp, xylophone, strings, winds, brass, pipe organ, harmonium
- Loaded on first use and kept for offline use (own cache that survives app updates)
- Held instruments repeat the steady part of their recording, so long notes keep sounding
- The sound list is grouped: Synth, Recorded instruments, More
- Samples from tonejs-instruments (CC BY 3.0), credited in About and the README

### 0.10.0 — 2026-12-16 — Voices and animal sounds in Chord Glide
- New sound "Voice": sung vowels that morph from note to note (a e i o u ä ö ü, m/n to hum), with breath, vibrato and a voice size from Small to Giant
- New Melody mode: single notes with their octave (A3 E4 C#5) for one gliding voice
- `*2` after a chord or note changes its length (Am*2, E4*1.5); the Loop station fits such parts too
- "Each note": Connected, Syllables or Separate
- One-tap voices and animals: Wolf, Cat, Cow, Whale, Owl, Monkey, Bird, Sigh, Hum, Ghost choir
- Shorter lengths per chord or note (0.1–0.8 s)

### 0.9.0 — 2026-12-16 — More Chord Glide sounds, free tempo
- Chord Glide: *Keys at once* sets how many notes are held together (2–8, default 5)
- Chord Glide: seven new sounds — Organ, Brass, Supersaw, Flute, Soft, Dark, Ooh
- Chord Glide: 🎲 Random makes a chosen number of chords (2–16) or any number
- Loop station: any tempo from 10 to 400 BPM, plus a list of common tempos
- The project bar (undo / redo, and play / stop / position in the Loop station) stays at the top while scrolling

### 0.8.0 — 2026-12-16 — Sounds and chord glides in the Loop station
- New part type "Sound": any preset, Workshop sound, My Sounds item or clip plays on the notes like a sampler (C4 = original pitch), whole sound or note length
- New part type "Chord glide": chords fitted to the loop's tempo (spread over the loop or ½ / 1 / 2 bars per chord), shown as glowing lines with chord names
- "Edit in Workshop" / "Edit chords" on a part, with "Update loop part" to bring changes back
- "＋ Loop" in the Sound Workshop and Chord Glide adds the sound as a new Loop station part
- Audio used by loop parts is kept when a project is cleaned up and copied when it is duplicated

### 0.7.0 — 2026-12-16 — Loop station and home page
- New home page: new project, start from an audio/video file (drag and drop) or a recording, and the project list
- Back button/gesture closes the Sound Workshop or Chord Glide, then goes from a project to the home page instead of leaving the app
- New Loop station: switch a project between Track and Loop; piano roll with bars, BPM, grid, up to four parts (instruments, bass, slide lead, drums), endless playback, add to track 1–8×, "Edit loop" on loop clips
- Chord Glide: start from a chosen note or chord, end Long / Short / Cut, seamless Loop mode, undo/redo
- Chord Glide "Epic" idea uses a new progression

### 0.6.0 — 2026-12-16 — Chord Glide
- New "Chord glide" in the Create tab: type chord names or tap an idea, and five voices slide smoothly from chord to chord
- Automatic voice leading: every voice moves to the nearest note of the next chord; bass with sub octave
- Piano roll view with keyboard, chord names, glowing glide lines, playhead and lit keys; drag a dot to move a single note
- Choices for sound (Pad, Strings, Glass, Choir, Chip), length per chord, glide, start (Fan out / Straight) and space (Dry, Room, Hall)
- Chord glide clips reopen with "Edit chords" and can be saved to My Sounds
- Fixed: MP3 export could not find the encoder (wrong folder path); the encoder is now also cached for offline use

### 0.5.0 — 2026-12-02 — Rebuild from audio
- New "Rebuild from audio" in the Sound Workshop: analyses up to 10 s from a file, the microphone, the selected clip or the timeline selection and rebuilds it with editable layers
- Modes Auto / Voice / Tone / Noise and one-tap styles Natural / 16-bit / 8-bit / Robot
- Result is added as a new variant; "Orig" plays the original for comparison
- Layers can follow pitch, volume and brightness curves; curves are drawn on the layer wave and reshaped by dragging, with shift controls and "Remove curve"
- New Voice source (vocoder) for rebuilt speech with selectable voice sound, formant shift and breath
- New "Sample rate" control in Character for retro console sound
- Fixed: recording and section picker could open behind another dialog

### 0.4.0 — 2026-11-29 — Multiple tracks
- Up to 8 tracks with colored, numbered heads (switchable in Settings); older projects open with everything on Track 1
- Active track: new clips land on the track you tapped last
- Mute and Solo per track; Solo is exclusive for quick A/B comparisons, hold S to add more tracks; changes apply while playing
- Track settings (tap the active track again): name, volume, pan, move up/down, duplicate with all clips, delete
- Drag a selected clip up or down to move it to another track; snapping works across tracks
- Timeline height adjustable with a grip (default up to 4 visible tracks, saved per project)
- Export of the active track; "Everything" and "Selection" leave out muted and not-soloed tracks
- Projects are also saved immediately when the app is closed or sent to the background

### 0.3.1 — 2026-11-28 — Volume section first
- Level and Length moved back into the Volume section, which is now the first section of every layer and open by default
- Volume summary shows level, length, start time and fade
- Fade out explains that 0 % keeps a constant level, like a tone generator

### 0.3.0 — 2026-11-26 — Workshop controls, notes & playback
- Choices are now buttons; numbers use round knobs with a vertical jog wheel beside them (also in Magic Transform)
- Level and Length are always visible under each layer head; the other volume settings stay collapsible
- Each layer shows its wave with a playhead; tap it to switch between "layer only" and "in the mix"
- Mix wave with a positionable playhead, play/pause, stop and a pin to keep it at the top
- Layer ▶ turns into ■ while playing
- Autoplay with three modes (Off / Layer / Mix), default Off, switchable in the Workshop
- Pick your own notes for Notes layers: piano keyboard, 6-string fretboard or text (note names, octaves and chord names, incl. German H/Fis/Es)
- Create tab: "New sound" starts with a single sine layer, "Edit in Workshop" opens the selected preset
- Fixed: knob values were drawn above the sticky Workshop buttons
- Fixed: knobs with negative values (e.g. Pan) showed a wrong, half-filled ring

### 0.2.0 — 2026-11-26 — Sound Workshop
- New full-screen Sound Workshop with its own undo/redo: every sound is built from 1–4 layers with identical sections (Source, Pitch, Volume, Brightness, Movement, Character)
- Sources: Sine, Triangle, Saw, Square, Noise (bright/medium/dark) and Notes with six synthesized instruments (E-piano, Bell, Pluck, Organ, Pad, Chip), four play modes and seven moods
- Variants (A, B, C …) to compare ideas side by side; solo and mute per layer; duplicate and remove layers
- Source and Pitch open by default, other sections collapsed with a summary line
- All 48 presets rebuilt from layers, so they can be opened and rebuilt step by step; the crackling explosion was replaced
- Clips from the Workshop can be reopened via "Edit in Workshop" and updated
- My Sounds: a library shared by all projects, filled from the Workshop or from any clip (effects and trim included)
- Create tab simplified to preset browsing with Preview, Vary, Add to track and Open in Sound Workshop
- Fixed: ruler of the dials could be drawn squashed
- Clips made with the v0.1.0 generator still play but can't be edited anymore

### 0.1.0 — 2026-11-26 — First release
- Sound generator with six themes (Standard, Sci-Fi, Fantasy, RPG, Horror, Retro) and 48 presets built on eight synthesis engines (8-Bit, Impact, Power, Whoosh, Zap, Sparkle, Goosebumps, Drone)
- Infinity dials: round value buttons plus a swipeable tick ruler with an explanation of what each setting does; double-tap resets to the preset value
- 🎲 Vary for instant variations, and optional auto-play after every change
- Magic Transform: 12 one-tap recipes, a visible step-by-step effect chain (on/off, edit, reorder, remove), 18 effects and your own saved recipes
- Import of audio and video files (sound only) via picker, drag & drop or Android share target, with a section picker for long files (threshold adjustable)
- Microphone recording with level meter
- One track with free clip placement, snapping, split, trim to selection, duplicate and delete; playhead, range selection, loop and zoom
- Export of everything, the selection or a single clip as MP3 (via vendored lamejs) or WAV 16/24-bit, stereo or mono, with optional normalization; download or share
- Projects with autosave, project list (open, rename, duplicate, delete) and storage info
- Undo/redo with 20 steps by default (adjustable in Settings)
- Dark mode by default, installable PWA with offline support
