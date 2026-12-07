# EPISTEMIC COLLAPSE

Desktop-only (1366×768 / 1920×1080), vanilla HTML/CSS/JS, fully local. No frameworks, APIs or AI.

## Run
Open `index.html` in Chrome/Edge/Firefox. For recorded voices/music to route through the Web Audio
panner/reverb reliably, serve the folder instead of using `file://`:
`python3 -m http.server 8000` → http://localhost:8000

## Structure
- `index.html` — all screens (home, game, conversation window, Official Record, dilemma, report, leaderboard)
- `style.css` — visual identity, animations, progressive corruption
- `script.js` — data (levels, characters, dialogue, challenges, events) + engine, in numbered sections
- `assets/` — audio and image folders, ready for your recordings

## Flow
5 levels, 10 challenges (Perception / Memory / Trust & judgment / Investigation).
Repetitions: c5 = literal repeat of c1, c3/c8/c9/c10 = mechanical repeats, c7 = deceptive repeat of c2.
Conversation windows: Level 02 (separate 75 s phase) and Level 04 (inside c8, timer keeps running).
Level 05 ends in the collective confrontation → forced choice → report → leaderboard → homepage (SESSION STATUS: ACTIVE).

## Scores (all stored separately in localStorage `ec_sessions`)
- REAL — 100 + time bonus per correct answer (+15 investigation bonus), 50 for open questions.
- DISPLAY — equals REAL early on; from Level 03 the system re-evaluates (e.g. identical answer to c1 is judged differently in c5), Level 04 adds accepted/ignored instruction modifiers, Level 05 reinterprets actions.
- LEADERBOARD — independent formula that partly rewards low REAL score, trust discrepancy, ignored instructions, confrontations and the final choice.

## Audio files (all optional — missing files fail silently, subtitles always show)
- Voices: `assets/audio/voices/<char>/<tone>/<challengeId>_<id>.mp3`, tones: normal, sussurros, irritado, calmo, distante.
  Examples: `miguel/calmo/c1_intro.mp3`, `helena/calmo/c3_intro.mp3`, `david/irritado/dil_00.mp3` (dilemma lines `dil_00…`),
  conversation replies `conv_<intent>_<n>.mp3`, greetings `conv_greet.mp3`.
- Whispers: `assets/audio/vozes_nao_identificadas/sussurro_01.mp3 … sussurro_06.mp3` (no subtitles, isolated from voices).
- SFX (replace the synthetic placeholders): `efeitos_sonoros/interface/click.mp3`, `respostas/correto.mp3`, `respostas/incorreto.mp3`,
  `transicoes/nova_ronda.mp3`, `transicoes/nivel.mp3`, `temporizadores/tick.mp3`, `temporizadores/aviso.mp3`,
  `interferencias/digital.mp3`, `colapso/ambiencia.mp3`.
- Music: `assets/audio/musica/nivel_1.mp3 … nivel_5.mp3` (loops). If absent, a synthetic drone evolves per level.
- Character photos: `assets/images/characters/miguel.jpg|helena.jpg|david.jpg|ines.jpg` (shown at 36×44, sepia). Placeholder silhouettes are generated if missing.

## Documented simplifications
- Absolute silence is triggered by the Level 04 false elimination (until c8 ends) and the Level 05 conflicting termination (until c9 ends).
- Level 03 Official Record timer: first consultation per level suspends the timer, later ones run at half speed.
- Whispers only play if the whisper files exist (none are generated).
- The leaderboard distortion only changes what is drawn; stored records are never modified. It is local to this browser, not a global ranking.
- The institutional system voice has no placeholder audio; its messages are text in the notification area.
