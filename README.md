# Piano Trainer

A browser-based piano training application that uses your computer keyboard as a piano. Practice scales, learn note positions, and improve your musical ear — no MIDI keyboard required.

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

### Interactive Piano Display
- Visual 3-octave piano (C3 to C6)
- Real-time key highlighting as you play
- Optional note labels (C, D, E...) and keyboard labels (Q, W, E...)
- Target note highlighting for guided practice
- Click keys to play them, also in lessons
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

### Audio Engine
- Web Audio API synthesis with ADSR envelope shaping
- Two waveforms: Soft (triangle) and Pure (sine)
- 16-voice polyphony with intelligent voice stealing
- Adjustable volume with chord compression
- Panic button to stop all notes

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

The tests use Node's built-in test runner on the TypeScript sources. Those for the lesson flow need `npm install` first and are skipped without it.

### Building for Production

```bash
npm run build
npm run preview  # Preview the build locally
```

The build uses relative paths, so it can be served from any folder. The "Deploy to GitHub Pages" workflow publishes it, only when started by hand from the Actions tab.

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
│   └── midi.ts
├── components/      # React components
│   ├── ui/          # Reusable UI components (Button, Select, etc.)
│   ├── Piano.tsx
│   ├── PianoKey.tsx
│   ├── KeyboardOverlay.tsx
│   ├── LessonPanel.tsx
│   └── ControlsBar.tsx
├── hooks/           # Custom React hooks
│   ├── useKeyboardInput.ts
│   ├── useLesson.ts
│   └── useAudio.ts
├── input/           # Keyboard mapping
│   ├── keymaps.ts
│   ├── KeyMapper.ts
│   ├── InputManager.ts
│   └── playNote.ts
├── lessons/         # Lesson system
│   ├── scales.ts
│   ├── LessonEngine.ts
│   └── lessonActions.ts
├── lib/             # Utilities
│   ├── storage.ts
│   ├── personalBests.ts
│   └── utils.ts
├── store/           # Zustand stores
│   ├── appStore.ts
│   └── lessonStore.ts
└── App.tsx
tests/               # Unit tests (npm test)
```

## How It Works

### Keyboard Mapping
The app uses `event.code` (physical key position) rather than `event.key` (character produced), ensuring consistent behavior across different keyboard layouts (QWERTY, AZERTY, Dvorak, etc.).

### Audio Synthesis
Notes are generated using the Web Audio API's OscillatorNode with configurable waveform. Each note has an ADSR envelope:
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
