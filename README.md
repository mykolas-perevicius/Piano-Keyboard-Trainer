# Piano Trainer

**[Play it in your browser](https://mykolas-perevicius.github.io/Piano-Keyboard-Trainer/)**

A browser-based piano training application that uses your computer keyboard as a piano. Practice scales, learn note positions, and improve your musical ear — no MIDI keyboard required, but you can plug one in.

![Piano Trainer](https://img.shields.io/badge/React-19-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue) ![Tailwind](https://img.shields.io/badge/Tailwind-4.0-blue) ![License](https://img.shields.io/badge/License-MIT-green)

## Features

### Keyboard-as-Piano
- **3-row chromatic layout**: 30 notes across your QWERTY keyboard
  - Bottom row (Z to /): Lowest octave
  - Middle row (A to ;): Middle octave
  - Top row (Q to P): Highest octave
- **Overlap zones**: `[`, `]`, `\`, and `'` provide ergonomic alternate fingerings
- **Sustain**: hold Space to keep notes sounding after you let go of their keys
- **Programmable number row** with three modes:
  - **Pentatonic**: Always sounds good — great for improvisation
  - **Major Scale**: Full diatonic scale for melodic practice
  - **Octave**: Extends chromatic range for advanced players

### MIDI Keyboards
- Press Connect MIDI keyboard and play: velocity, sustain pedal, several keyboards at once
- The browser is asked for MIDI only when you press the button
- The piano on the screen follows you over all 88 keys, and lessons, songs and recordings take MIDI notes too
- Needs a browser with Web MIDI: Chrome, Edge or Firefox on a computer, or Chrome on Android. Safari and every browser on an iPhone lack it, and the button says so.

### Interactive Piano Display
- Up to 3 octaves at a time out of A0 to C9, as many as fit the screen
- Real-time key highlighting as you play
- Optional note labels (C, D, E...) and keyboard labels (Q, W, E...)
- Target note highlighting for guided practice
- Click or touch keys to play them, also in lessons
- Made for phones too: chords with several fingers, sliding over the keys, a sustain button and octave buttons
- Wrong note feedback with visual indication

### Scale Practice System
- **8 built-in scales**: Major, Natural Minor, Harmonic Minor, Melodic Minor, Pentatonic Major, Pentatonic Minor, Blues, Chromatic
- **25 root note options** (C3 to C5)
- **4 directions**: up, down, up and down, random
- Optionally move on after a wrong note instead of repeating it
- Progress tracking with accuracy percentage
- Streak counter
- Personal best streak and accuracy saved for each scale and root note
- Performance rating feedback

### Play Along
- **4 public-domain melodies**: Ode to Joy, Twinkle Twinkle, Frère Jacques and the opening of Für Elise
- Notes fall onto their keys and wait for the right one, or follow you when you are early
- Tempo from 50% to 150%, and Listen to hear a song first
- Loop a part: choose the bars and play them over and over, with a score for each round
- Turn off Wait for the right key to play with a song that keeps going
- The notes you missed are listed at the end, with a button to practise just those bars
- Points for keeping to the beat, one to three stars, and your best score for each song

### Recordings
- Record what you play and play it back with the keys lighting up
- The last 5 takes are kept in the browser
- Share a take as a link. The notes are in the link itself, so nothing is uploaded. A take has at most 400 notes and 3 minutes.

### Audio Engine
- A piano made with Web Audio alone, without any recordings: up to 36 dying overtones a key, slightly out of step as on real strings, a soft hammer, and a tone that gets brighter the harder you play
- Two plain waves as well: Soft (triangle) and Pure (sine)
- 32 piano voices, or 16 of the waves, with intelligent voice stealing
- Adjustable volume, and a gentle limiter so that chords do not distort
- Panic button to stop all notes

### Offline
- Opens without a connection once it has been opened with one, and can be installed on a phone or computer
- A new version is loaded in the background and starts when you press Update, never in the middle of playing

### Settings Persistence
- All preferences saved to localStorage
- Base note, volume, waveform, and display options remembered

## Getting Started

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/mykolas-perevicius/Piano-Keyboard-Trainer.git
cd Piano-Keyboard-Trainer

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will open at `http://localhost:5173`

### Tests

```bash
npm test       # needs Node.js 22.18+
```

The tests use Node's built-in test runner on the TypeScript sources. Those that need the stores are skipped without `npm install`.

CI also plays the built site in a browser, as a desktop and as a phone, and measures the sound for clipping, level and clicks. To do the same:

```bash
npm run build
npm install --no-save playwright@1
npx playwright install chromium
node tests/browser/smoke.mjs
```

### Building for Production

```bash
npm run build
npm run preview  # Preview the build locally
```

The build uses relative paths, so it can be served from any folder. It includes a service worker (`offline/sw.js`), which is not there in development. To see the changes of a new build at once, press Update in the page or close all its tabs. The "Deploy to GitHub Pages" workflow publishes every change on `main`.

## Keyboard Layout

```
Number row: ` 1 2 3 4 5 6 7 8 9 0 - =   ← Programmable (Pentatonic/Major/Octave)
            ┌─────────────────────────────────────────────────────────┐
Top:        │ Q W E R T Y U I O P │ [ ] \  ← Spillover (overlap mid) │
            ├─────────────────────────────────────────────────────────┤
Middle:     │ A S D F G H J K L ; │ '      ← Spillover (overlap low) │
            ├─────────────────────────────────────────────────────────┤
Bottom:     │ Z X C V B N M , . / │        ← Base row                 │
            └─────────────────────────────────────────────────────────┘
```

With the default base note of C3:
- **Z** plays C3 (MIDI 48)
- **A** plays A#3 (MIDI 58)
- **Q** plays G#4 (MIDI 68)

The spillover keys (`[`, `]`, `\`, `'`) play the same notes as nearby keys in the row below, making certain chord voicings and runs more comfortable.

## Tech Stack

- **React 19** with hooks and memoization
- **TypeScript** for type safety
- **Zustand** for state management
- **Tailwind CSS 4** for styling
- **Radix UI** for accessible components
- **Vite** for fast development and building
- **Web Audio API** for sound synthesis

## Project Structure

```
src/
├── audio/           # Audio engine and MIDI utilities
│   ├── AudioEngine.ts
│   ├── Voice.ts     # One sounding note
│   ├── pianoSound.ts
│   ├── dynamics.ts  # Limiter and soft clip
│   └── midi.ts
├── components/      # React components
│   ├── ui/          # Reusable UI components (Button, Select, etc.)
│   ├── Piano.tsx, PianoKey.tsx, SustainButton.tsx
│   ├── FallingNotes.tsx
│   ├── PracticePanel.tsx (LessonPanel.tsx, SongPanel.tsx, PartSelect.tsx, MissedNotes.tsx)
│   ├── TakesPanel.tsx
│   ├── KeyboardOverlay.tsx
│   └── ControlsBar.tsx
├── hooks/           # Custom React hooks
├── input/           # Keyboard mapping, and all key, pointer and MIDI presses
│   ├── keymaps.ts
│   ├── KeyMapper.ts
│   ├── InputManager.ts
│   ├── MidiInput.ts # MIDI keyboards
│   └── playNote.ts
├── lessons/         # Scale lessons
│   ├── scales.ts
│   ├── LessonEngine.ts
│   └── lessonActions.ts
├── songs/           # Playing along
│   ├── songs.ts     # The melodies
│   ├── playAlong.ts # Waiting, timing and points
│   ├── songProgress.ts
│   └── songActions.ts
├── recording/       # Takes
│   ├── take.ts      # Format of links and storage
│   ├── TakeRecorder.ts
│   ├── replay.ts
│   └── takeActions.ts
├── lib/             # Piano layout and saved data
├── offline/         # Turning on the service worker
├── store/           # Zustand stores
└── App.tsx
offline/             # Service worker, and the build step that lists its files
tests/               # Unit tests (npm test), and the browser check (browser/smoke.mjs)
```

## How It Works

### Keyboard Mapping
The app uses `event.code` (physical key position) rather than `event.key` (character produced), ensuring consistent behavior across different keyboard layouts (QWERTY, AZERTY, Dvorak, etc.).

### Audio Synthesis
A piano key is calculated once from the physics of a struck string (`pianoSound.ts`) and then played from memory, which keeps ten notes at once cheap on a phone. The likely keys are calculated right after the sound is turned on.

Soft and Pure use the Web Audio API's OscillatorNode, with an ADSR envelope for each note:
- **Attack**: 10ms ramp up
- **Decay**: 80ms to sustain level
- **Sustain**: 70% of peak
- **Release**: 120ms fade out

### Lesson System
The lesson engine presents notes from the selected scale one at a time. It tracks:
- Correct/wrong note counts
- Current streak and best streak
- Overall accuracy percentage
- Performance rating (Perfect, Excellent, Good, etc.)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - feel free to use this project for learning, teaching, or building your own music applications.

## Acknowledgments

- Built with [Vite](https://vitejs.dev/)
- UI components from [Radix UI](https://www.radix-ui.com/)
- Icons from [Lucide](https://lucide.dev/)
