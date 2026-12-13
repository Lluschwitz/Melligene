import json
import random
import sys
import os
from collections import defaultdict
from typing import List, Dict, Optional, Tuple
from .hex_math import HexCoord, generate_flower_pattern, distance
from .constants import *

def get_resource_path(filename):
    """Get absolute path to resource, works for dev and for PyInstaller"""
    # Check if running as compiled exe
    if hasattr(sys, '_MEIPASS'):
        return os.path.join(sys._MEIPASS, filename)
    return filename

class Tile:
    def __init__(self, q: int, r: int, color: Tuple[int, int, int],
                 meeple_color: Optional[Tuple[int, int, int]] = None,
                 image: Optional[str] = None,
                 meeple_image: Optional[str] = None):
        self.local_coord = HexCoord(q, r)
        self.color = color
        self.meeple_color = meeple_color
        self.image = image  # Image key (e.g. "HONEYCOMB") or None
        self.meeple_image = meeple_image  # Image key for meeple marker or None

    def to_dict(self):
        data = {
            "q": self.local_coord.q,
            "r": self.local_coord.r,
            "color": self.color,
            "meeple_color": self.meeple_color
        }
        if self.color in COLOR_TO_NAME:
            data["color_name"] = COLOR_TO_NAME[self.color]
        if self.image:
            data["image"] = self.image
        if self.meeple_image:
            data["meeple_image"] = self.meeple_image
        return data

    @staticmethod
    def from_dict(data):
        meeple_color = None
        if "meeple_color" in data and data["meeple_color"]:
            meeple_color = tuple(data["meeple_color"])
        
        # Load color
        if "color_name" in data and data["color_name"] in COLOR_NAMES:
            color = COLOR_NAMES[data["color_name"]]
        else:
            color = tuple(data["color"])
            
            # Legacy Color Migration (Standard RGB to Tinted)
            if color == (0, 0, 0): color = BLACK
            elif color == (255, 0, 0): color = RED
            elif color == (0, 255, 0): color = GREEN
            elif color == (0, 0, 255): color = BLUE
            elif color == (0, 255, 255): color = CYAN
            elif color == (255, 0, 255): color = MAGENTA

        image = data.get("image", None)
        meeple_image = data.get("meeple_image", None)
            
        return Tile(data["q"], data["r"], color, meeple_color, image, meeple_image)

class Sector:
    # Basis vectors for sector tiling (Radius 2)
    BASIS_Q = HexCoord(5, -2)
    BASIS_R = HexCoord(2, 3)

    def __init__(self, sector_id: int):
        self.sector_id = sector_id
        self.rotation = 0 # 0 to 5, representing 0 to 300 degrees
        self.macro_coord = HexCoord(0, 0) # Position in the macro board
        self.tiles: Dict[HexCoord, Tile] = {}
        self._init_tiles()

    def _init_tiles(self):
        # 19 tiles = radius 2 flower
        coords = generate_flower_pattern(2)
        for coord in coords:
            # Default color white, we'll set it later or load it
            self.tiles[coord] = Tile(coord.q, coord.r, WHITE)

    def set_rotation(self, rotation: int):
        self.rotation = rotation % 6

    def set_macro_pos(self, q: int, r: int):
        self.macro_coord = HexCoord(q, r)

    def get_boundary_tiles(self, rotation: Optional[int] = None) -> set:
        """Return local coords on the outer ring (hex distance 2 from center), optionally rotated."""
        if rotation is None:
            rotation = self.rotation
        center = HexCoord(0, 0)
        return {
            coord.rotate_60(rotation)
            for coord in self.tiles
            if distance(coord, center) == 2
        }

    def get_global_hex_coords(self) -> Dict[HexCoord, Tile]:
        """
        Returns a mapping of GlobalHexCoord -> Tile for this sector.
        Global Grid Stride is based on tiling basis vectors for radius 2 hexagons.
        """
        global_map = {}
        # Basis Vectors
        basis_q = Sector.BASIS_Q
        basis_r = Sector.BASIS_R
        
        # Calculate Center based on Macro Coord (linear combination of basis)
        # Global Center = Macro.q * Basis_q + Macro.r * Basis_r
        # HexCoord addition and scalar multiplication need to be handled
        
        # q component
        q_pos = self.macro_coord.q * basis_q.q + self.macro_coord.r * basis_r.q
        # r component
        r_pos = self.macro_coord.q * basis_q.r + self.macro_coord.r * basis_r.r
        
        center_global = HexCoord(q_pos, r_pos)

        for local_coord, tile in self.tiles.items():
            # Rotate local coord
            rotated_local = local_coord.rotate_60(self.rotation)
            # Add to center
            global_pos = center_global + rotated_local
            global_map[global_pos] = tile
        
        return global_map

    def to_dict(self):
        return {
            "id": self.sector_id,
            "rotation": self.rotation,
            "macro_q": self.macro_coord.q,
            "macro_r": self.macro_coord.r,
            "tiles": [t.to_dict() for t in self.tiles.values()]
        }

    @staticmethod
    def from_dict(data):
        s = Sector(data["id"])
        s.rotation = data["rotation"]
        s.macro_coord = HexCoord(data["macro_q"], data["macro_r"])
        # Load tiles
        s.tiles = {}
        for t_data in data["tiles"]:
            t = Tile.from_dict(t_data)
            s.tiles[t.local_coord] = t
        return s

class Board:
    def __init__(self):
        self.sectors: List[Sector] = []
        self._init_sectors()
        self.debug_mode = False

    def _init_sectors(self):
        for i in range(19): # 0 to 18
            self.sectors.append(Sector(i))
        self.shuffle_layout()

    def shuffle_layout(self):
        self.clear_meeples()
        
        # 1. Define Groups based on ID constraints
        # Sectors 4, 5, 8, 9, 10, 13, 14 must be in the middle 7 positions
        inner_sector_ids = {4, 5, 8, 9, 10, 13, 14}
        
        inner_sectors = [s for s in self.sectors if s.sector_id in inner_sector_ids]
        outer_sectors = [s for s in self.sectors if s.sector_id not in inner_sector_ids]
        
        # 2. Define Positions
        # Inner positions are the center 7 hexes (radius 0 and 1)
        inner_positions = generate_flower_pattern(1)
        
        # Outer positions are the remaining 12 hexes (radius 2 ring)
        all_positions = generate_flower_pattern(2)
        outer_positions = [p for p in all_positions if p not in inner_positions]
        
        # 3. Shuffle Positions
        random.shuffle(inner_positions)
        random.shuffle(outer_positions)
        
        # 4. Assign Positions and Random Rotations
        # Inner
        for i, sector in enumerate(inner_sectors):
            sector.set_macro_pos(inner_positions[i].q, inner_positions[i].r)
            sector.set_rotation(random.randint(0, 5))
            
        # Outer
        for i, sector in enumerate(outer_sectors):
            sector.set_macro_pos(outer_positions[i].q, outer_positions[i].r)
            sector.set_rotation(random.randint(0, 5))

    def reset_layout(self):
        self.clear_meeples()
        # 1. Sort sectors by ID
        self.sectors.sort(key=lambda s: s.sector_id)
        
        # 2. Get standard positions
        positions = generate_flower_pattern(2)
        
        # 3. Assign positions in order and set rotation to 0
        for i, sector in enumerate(self.sectors):
            if i < len(positions):
                sector.set_macro_pos(positions[i].q, positions[i].r)
                sector.set_rotation(0)

    def clear_meeples(self):
        for sector in self.sectors:
            for tile in sector.tiles.values():
                tile.meeple_color = None
                tile.meeple_image = None

    def get_all_tiles_global(self) -> Dict[HexCoord, Tile]:
        """Flatten the board into a single coordinate system."""
        all_tiles = {}
        for sector in self.sectors:
            sector_tiles = sector.get_global_hex_coords()
            # If there's overlap, this would overwrite, but valid layout shouldn't overlap
            all_tiles.update(sector_tiles)
        return all_tiles

    def get_largest_connected_group(self, color: Tuple[int, int, int]) -> int:
        """BFS to find largest group of connected tiles of 'color'."""
        global_map = self.get_all_tiles_global()
        visited = set()
        max_group_size = 0

        for coord, tile in global_map.items():
            if tile.color != color:
                continue
            if coord in visited:
                continue

            # Start BFS
            queue = [coord]
            visited.add(coord)
            current_group_size = 0
            
            while queue:
                curr = queue.pop(0)
                current_group_size += 1
                
                for neighbor in curr.neighbors():
                    if neighbor in global_map and neighbor not in visited:
                        neighbor_tile = global_map[neighbor]
                        if neighbor_tile.color == color:
                            visited.add(neighbor)
                            queue.append(neighbor)
            
            if current_group_size > max_group_size:
                max_group_size = current_group_size
                
        return max_group_size

    def compute_color_group_distribution(self) -> Dict[Tuple[Tuple[int, int, int], int], int]:
        """
        Computes the distribution of color group sizes.
        Returns a dict: {(color, size): count}
        """
        global_map = self.get_all_tiles_global()
        visited = set()
        distribution = defaultdict(int)

        for coord, tile in global_map.items():
            if coord in visited:
                continue

            color = tile.color
            
            # Start BFS for this group
            queue = [coord]
            visited.add(coord)
            current_group_size = 0
            
            while queue:
                curr = queue.pop(0)
                current_group_size += 1
                
                for neighbor in curr.neighbors():
                    if neighbor in global_map and neighbor not in visited:
                        neighbor_tile = global_map[neighbor]
                        if neighbor_tile.color == color:
                            visited.add(neighbor)
                            queue.append(neighbor)
            
            distribution[(color, current_group_size)] += 1
            
        return distribution

    def run_simulation(self, iterations: int = 1000) -> List[Dict[Tuple[Tuple[int, int, int], int], int]]:
        """
        Runs the simulation 'iterations' times.
        Returns a list of distribution dictionaries.
        """
        # Save current state
        initial_state = [s.to_dict() for s in self.sectors]
        
        results = []
        
        for _ in range(iterations):
            self.shuffle_layout()
            results.append(self.compute_color_group_distribution())
            
        # Restore state
        self.sectors = [Sector.from_dict(s) for s in initial_state]
        
        return results

    def find_path(self, start: HexCoord, end: HexCoord, allowed_colors: List[Tuple[int, int, int]]) -> Optional[List[HexCoord]]:
        """
        Find shortest path from start to end using only allowed colors.
        Returns list of HexCoords if path found, else None.
        """
        global_map = self.get_all_tiles_global()
        
        # Validate start and end
        if start not in global_map or end not in global_map:
            return None
            
        # Optimization: Check if start/end themselves are valid?
        # Actually, usually pathfinding implies start must be valid.
        # But if user clicks start on a disallowed color, maybe we should allow it as start point?
        # Let's assume path must consist entirely of allowed tiles, EXCEPT maybe start/end if they are the points we are measuring between?
        # Standard: Path nodes must be valid.
        
        # Let's strictly enforce allowed colors for traversal. 
        # If start/end are not allowed, maybe we can't path?
        # Relaxed rule: Start and End are always "valid" to be on, but we can only traverse through allowed colors.
        
        queue = [(start, [start])]
        visited = {start}
        
        while queue:
            curr, path = queue.pop(0)
            
            if curr == end:
                return path
            
            for neighbor in curr.neighbors():
                if neighbor in global_map and neighbor not in visited:
                    tile = global_map[neighbor]
                    
                    # Condition: Must be allowed color OR it must be the end node
                    # (Allow reaching the destination even if its color isn't "traversable" 
                    # if we treat it as "stepping onto the target")
                    # But usually "path of allowed hexes" means all intermediate nodes must be allowed.
                    # Let's enforce: Neighbor must be allowed color OR neighbor is the end target.
                    
                    is_allowed = tile.color in allowed_colors
                    if is_allowed or neighbor == end:
                        visited.add(neighbor)
                        queue.append((neighbor, path + [neighbor]))
                        
        return None

    def save_to_file(self, filename="board_state.json"):
        data = {
            "sectors": [s.to_dict() for s in self.sectors]
        }
        with open(filename, 'w') as f:
            json.dump(data, f, indent=2)

    def load_from_file(self, filename="board_state.json"):
        # 1. Try to find the file in the current directory (saved by user)
        if os.path.exists(filename):
            target_file = filename
        else:
            # 2. If not found, try to find the bundled default file inside the exe
            target_file = get_resource_path(filename)

        try:
            with open(target_file, 'r') as f:
                data = json.load(f)
            
            self.sectors = []
            for s_data in data["sectors"]:
                self.sectors.append(Sector.from_dict(s_data))
                
            # If file had different number of sectors, re-init? 
            # Assuming valid save file for now.
        except FileNotFoundError:
            print("No save file found, starting new.")
            pass
