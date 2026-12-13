import math
from dataclasses import dataclass
from typing import Tuple, List, Set

@dataclass(frozen=True)
class HexCoord:
    q: int
    r: int

    @property
    def s(self):
        return -self.q - self.r

    def __add__(self, other):
        return HexCoord(self.q + other.q, self.r + other.r)

    def __sub__(self, other):
        return HexCoord(self.q - other.q, self.r - other.r)

    def __eq__(self, other):
        return self.q == other.q and self.r == other.r

    def __hash__(self):
        return hash((self.q, self.r))

    def rotate_60(self, steps=1) -> 'HexCoord':
        """Rotate clockwise by 60 degrees * steps around (0,0)."""
        # Standard axial rotation: (q, r) -> (-r, q+r) for 60 degrees CW
        # Repeated application
        q, r = self.q, self.r
        for _ in range(steps % 6):
            q, r = -r, q + r
        return HexCoord(q, r)
        
    def neighbors(self) -> List['HexCoord']:
        directions = [
            HexCoord(1, 0), HexCoord(1, -1), HexCoord(0, -1),
            HexCoord(-1, 0), HexCoord(-1, 1), HexCoord(0, 1)
        ]
        return [self + d for d in directions]

def hex_to_pixel(hex_coord: HexCoord, size: float) -> Tuple[float, float]:
    """
    Convert axial hex coordinates to pixel coordinates (Pointy Top).
    Center is at (0,0).
    """
    x = size * math.sqrt(3) * (hex_coord.q + hex_coord.r / 2)
    y = size * 3/2 * hex_coord.r
    return x, y

def pixel_to_hex(x: float, y: float, size: float) -> HexCoord:
    """
    Convert pixel coordinates to axial hex coordinates (Pointy Top).
    """
    q = (math.sqrt(3)/3 * x - 1/3 * y) / size
    r = (2/3 * y) / size
    return hex_round(q, r)

def hex_round(fq: float, fr: float) -> HexCoord:
    """
    Round floating point axial coordinates to nearest integer hex.
    Using cube rounding algorithm.
    """
    fs = -fq - fr
    q = round(fq)
    r = round(fr)
    s = round(fs)

    q_diff = abs(q - fq)
    r_diff = abs(r - fr)
    s_diff = abs(s - fs)

    if q_diff > r_diff and q_diff > s_diff:
        q = -r - s
    elif r_diff > s_diff:
        r = -q - s
    else:
        # s = -q - r (implicit)
        pass
        
    return HexCoord(int(q), int(r))

def distance(a: HexCoord, b: HexCoord) -> int:
    vec = a - b
    return (abs(vec.q) + abs(vec.r) + abs(vec.s)) // 2

def hex_line_draw(a: HexCoord, b: HexCoord) -> List[HexCoord]:
    N = distance(a, b)
    results = []
    for i in range(N + 1):
        t = 0 if N == 0 else i / N
        # Cube lerp
        aq, ar, as_ = a.q, a.r, a.s
        bq, br, bs_ = b.q, b.r, b.s
        
        q = aq + (bq - aq) * t
        r = ar + (br - ar) * t
        
        results.append(hex_round(q, r))
    return results


def generate_flower_pattern(radius: int) -> List[HexCoord]:
    """
    Generate hex coordinates for a flower pattern (filled hexagon) of given radius.
    Radius 0 = 1 hex (center)
    Radius 1 = 1 center + 6 neighbors (7 total)
    Radius 2 = 19 hexes
    """
    hexes = []
    for q in range(-radius, radius + 1):
        r1 = max(-radius, -q - radius)
        r2 = min(radius, -q + radius)
        for r in range(r1, r2 + 1):
            hexes.append(HexCoord(q, r))
    return hexes
