# Board Game Visualizer

A Pygame-based visualizer for a hexagonal board game prototype.

## Features

- **Interactive Board**: 19 sectors, each with 19 hex tiles.
- **Randomized Layout**: Sectors are arranged in a flower pattern with random positions and rotations.
- **Painting**: Click to paint tiles with the selected color from the palette.
- **Persistence**: Board state (sector layout and tile colors) is saved to `board_state.json` on exit or when clicking "Save".
- **Debug Mode**: Toggle to see Sector IDs and rotation angles.
- **Analysis**: Prints the size of the largest connected group of the painted color to the console.

## Setup

1.  **Install Python**: Ensure you have Python installed.
2.  **Install Dependencies**:
    ```bash
    pip install pygame
    ```
    (Or use the provided `requirements.txt`: `pip install -r requirements.txt`)

## Running

Run the main script:

```bash
python main.py
```

## Controls

- **Left Click**: Paint a tile / Select color from palette / Click buttons.
- **Shuffle**: Randomize the sector layout (clears colors).
- **Debug**: Toggle overlay info.
- **Save**: Save current state immediately (also saves on exit).
