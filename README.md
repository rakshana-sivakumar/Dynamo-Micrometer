# Dynamo-Micrometer

An interactive, browser-based 2D educational engineering game built with vanilla HTML5, CSS3, and JavaScript. Players explore mechanical precision, micrometer calibration, magnetism, electrical circuits, voltage regulation, and hydroelectric power generation across **5 levels** (20 phases total).

## Game Levels

| Level | Title | File | Phases |
|---|---|---|---|
| Dashboard | Game Hub & Progress Tracker | `dashboard.html` | Overview of all 5 levels |
| Level 1 | Hydro Workshop | `index.html` (`script.js`, `style.css`) | 1. Move & Jump, 2. Micrometer, 3. Magnet Bridge, 4. Hydro Turbine |
| Level 2 | Mechanical Adventure | `level2.html` | 1. Factory Escape, 2. Gear Machine, 3. Shaft Measurement, 4. Dynamo Core |
| Level 3 | Dynamo Power Station | `level3.html` | 1. Explorer, 2. Circuits, 3. Voltage Control, 4. Power Rescue |
| Level 4 | Quality Inspection Laboratory | `level4.html` | 1. Conveyor, 2. Precision Scanner, 3. Defect Detective, 4. Master Test |
| Level 5 | Final Dynamo Adventure | `level5.html` | 1. Gear Collector, 2. Gear Matching, 3. Measurement Dash, 4. Dynamo Celebration |

## Quick Start

No build step or external dependencies are required.

### Option 1: Local HTTP Server (Recommended)

Using Python:

```bash
python -m http.server 8080
```

Or using Node.js:

```bash
npx serve . -p 8080
```

Then open `http://localhost:8080/dashboard.html` in your browser.

### Option 2: Direct File Access

Open `dashboard.html` (or any level file such as `index.html`, `level2.html`–`level5.html`) directly in a modern web browser.

## Controls Summary

- **Movement (Levels 1, 2, 3, 5):** Arrow keys (`←` `→` `↑` `↓`) or `W` `A` `S` `D`, `Space` to jump, plus on-screen touch/click controls.
- **Micrometer & Sliders (Levels 1, 2, 4):** Mouse drag, scroll wheel, range sliders, or precision `±` step buttons.
- **Shortcuts (Level 1):** `P` to pause/resume, `L` to lock/unlock spindle, `F` to flip magnetic blocks, `Enter` to confirm measurement.

## Project Structure

- `dashboard.html` — Central mission hub and progression overview
- `index.html`, `script.js`, `style.css` — Level 1: Hydro Workshop
- `level2.html` — Level 2: Mechanical Adventure
- `level3.html` — Level 3: Dynamo Power Station
- `level4.html` — Level 4: Quality Inspection Laboratory
- `level5.html` — Level 5: Final Dynamo Adventure
