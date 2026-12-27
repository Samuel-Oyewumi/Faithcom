# Audio asset sources and licences

All background audio under `public/ambience/` and `public/instrumentals/` is either original
(synthesized for this project) or in the public domain. No file here was taken from a source
whose licence could not be verified.

| File | What it is | Source | Licence |
|------|------------|--------|---------|
| `public/ambience/rain.mp3` | Gentle rain, 30 s seamless loop | Synthesized from noise with `scripts/synth_beds.py` (no samples) | Original work for FaithCom; no third-party rights |
| `public/ambience/wind.mp3` | Soft wind, 40 s loop | Synthesized, `scripts/synth_beds.py` | Original work; no third-party rights |
| `public/ambience/fire.mp3` | Crackling fire, 30 s loop | Synthesized, `scripts/synth_beds.py` | Original work; no third-party rights |
| `public/ambience/birds.mp3` | Synthesized birdsong, 36 s loop | Synthesized, `scripts/synth_beds.py` | Original work; no third-party rights |
| `public/instrumentals/piano.mp3` | "Amazing Grace" melody (tune *New Britain*), soft synthesized piano, 48 s loop | Synthesized, `scripts/synth_beds.py` | Tune *New Britain* (published 1829/1835) is public domain; the rendition is original |
| `public/instrumentals/pad.mp3` | Warm pad, slow G-Em-C-D chords, 32 s loop | Synthesized, `scripts/synth_beds.py` | Original work; no third-party rights |
| `public/instrumentals/eternal-father.mp3` | "Eternal Father, Strong to Save" (Navy Hymn), instrumental, ~60 s | United States Navy Band (Ceremonial Band). https://archive.org/details/NavyHymn , file `EternalFatherStrongToSaveinstrumental.mp3` (originally published at navyband.navy.mil) | Public domain: a work of the U.S. federal government (17 U.S.C. 105); composition by John B. Dykes (1861) is public domain. archive.org item licence: https://creativecommons.org/publicdomain/mark/1.0/ |

Processing: the Navy Band file was trimmed of leading/trailing silence, loudness-normalized,
given a short fade in/out and re-encoded to 112 kbps MP3 with ffmpeg. Synthesized files were
encoded to 96 kbps (ambience) / 112 kbps (music) MP3.

To regenerate the synthesized files: `python scripts/synth_beds.py <outdir>` (needs numpy), then
encode each WAV with ffmpeg, e.g. `ffmpeg -i rain.wav -c:a libmp3lame -b:a 96k public/ambience/rain.mp3`.

## Pictures

- `public/watch/`, all 14 pictures: made with Google Gemini by the FaithCom owner

## Fonts

Bundled from the npm packages `@fontsource-variable/inter` and `@fontsource-variable/playfair-display`,
both under the SIL Open Font License 1.1 (https://openfontlicense.org).

- Inter: Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter)
- Playfair Display: Copyright 2017 The Playfair Display Project Authors (https://github.com/clauseggers/Playfair-Display)
