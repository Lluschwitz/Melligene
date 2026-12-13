import math

# Window Dimensions
SCREEN_WIDTH = 1200
SCREEN_HEIGHT = 800
FPS = 60

# Color Utilities
def tint_color(color, factor=0.4):
    """
    Tints a color closer to white.
    factor: 0.0 means original color, 1.0 means white.
    """
    r, g, b = color
    new_r = int(r + (255 - r) * factor)
    new_g = int(g + (255 - g) * factor)
    new_b = int(b + (255 - b) * factor)
    return (new_r, new_g, new_b)

# Base Colors
WHITE = (255, 255, 255)
GRAY = (200, 200, 200)
YELLOW = (255, 255, 0)

# Tinted Colors
# Black is tinted slightly to be a dark charcoal/grey but distinct from GRAY
BLACK = tint_color((0, 0, 0), 0.2) 

RED = tint_color((255, 0, 0), 0.7)
GREEN = tint_color((0, 255, 0), 0.7)
BLUE = tint_color((0, 0, 255), 0.7)
CYAN = tint_color((0, 255, 255), 0.7)
MAGENTA = tint_color((255, 0, 255), 0.7)

# Color Mapping for Persistence
COLOR_NAMES = {
    "WHITE": WHITE,
    "GRAY": GRAY,
    "YELLOW": YELLOW,
    "BLACK": BLACK,
    "RED": RED,
    "GREEN": GREEN,
    "BLUE": BLUE,
    "CYAN": CYAN,
    "MAGENTA": MAGENTA
}

# Reverse mapping for saving
COLOR_TO_NAME = {v: k for k, v in COLOR_NAMES.items()}

# Hexagon Properties
HEX_RADIUS = 15
HEX_WIDTH = HEX_RADIUS * 2
HEX_HEIGHT = math.sqrt(3) * HEX_RADIUS
HEX_MARGIN = 2

# Sector Properties
SECTOR_RADIUS = (HEX_WIDTH * 2.5) # Approximate radius for placement
SECTOR_SPACING = SECTOR_RADIUS * 2.1 # Spacing between sector centers

# Board Properties
BOARD_CENTER_X = SCREEN_WIDTH // 2
BOARD_CENTER_Y = SCREEN_HEIGHT // 2

# Default Hex Color
DEFAULT_HEX_COLOR = WHITE

# --- Image Fills ---
HEX_IMAGES_DIR = "hex_images"
HEX_IMAGE_TRANSPARENT_COLOR = WHITE

# Image fill definitions: key -> (filename, representative_color, display_name)
# Representative colors are unique colors used for grouping/pathfinding/persistence.
IMAGE_FILLS = {
    "JELLY":                    ("jelly.png",                   (209, 150, 50), "Royal Jelly"),
    "HONEY":                    ("Honey.png",                   (200, 150, 50), "Honey"),
    "BOUNTY":                   ("Bounty.png",                  (201, 150, 50), "Bounty"),
    "CARDS":                    ("Cards.png",                   (202, 150, 50), "Cards"),
    "LARVA:":                   ("Larva.png",                   (210, 150, 50), "Larva"),
    "DRAW-CARD":                ("DrawCard.png",                (203, 150, 50), "Draw Card"),
    "DISCARD-CARD":             ("DiscardCard.png",             (204, 150, 50), "Discard Card"),
    "WING UPGRADE":             ("Wing Upgrade.png",            (205, 150, 50), "Wing Upgrade"),
    "HONEYPOT":                 ("Honeypot.png",                (206, 150, 50), "Honeypot"),
    "DOWN-ARROW":               ("down-arrow.png",              (207, 150, 50), "down-arrow"),
    "STARVATION-TOKEN":         ("Starvation Token.png",        (208, 150, 50), "Starvation Token"),
    "BONUS HEX":                ("Bonus Hex.png",               (211, 150, 50), "Bonus Hex"),
    "ROYAL JELLY BONUS HEX":    ("Royal Jelly Bonus Hex.png",   (212, 150, 50), "Royal Jelly Bonus Hex"),
    "BOUNTY BONUS HEX":         ("Bounty Bonus Hex.png",        (213, 150, 50), "Bounty Bonus Hex"),
    "LARVA BONUS HEX":          ("Larva Bonus Hex.png",         (214, 150, 50), "Larva Bonus Hex"),
    "HONEY BONUS HEX":          ("Honey Bonus Hex.png",         (215, 150, 50), "Honey Bonus Hex"),
    "QUEST":                    ("Quest.png",                   (216, 150, 50), "Quest"),
    "QUEST BONUS HEX":          ("Quest Bonus Hex.png",         (217, 150, 50), "Quest Bonus Hex"),

    # "HONEYCOMB": ("honeycomb-texture.jpg", (139, 90, 43), "Honeycomb"),
    # "HONEY0":     ("honey.webp",            (200, 150, 50), "Honey0"),
    # "HONEY1":     ("honey.png",            (201, 150, 50), "Honey1"),
    # "HONEY":     ("Honey Tile.png",            (202, 150, 50), "Honey2"),
    # "HONEYVP":     ("HoneyVP.png",            (203, 150, 50), "Honey3"),
}

# Add image representative colors to the color mappings
for _key, (_fname, _rep_color, _dname) in IMAGE_FILLS.items():
    COLOR_NAMES[f"IMG_{_key}"] = _rep_color

# Rebuild reverse mapping to include image colors
COLOR_TO_NAME = {v: k for k, v in COLOR_NAMES.items()}

# Reverse: representative color -> image key
IMAGE_REP_COLORS = {v[1]: k for k, v in IMAGE_FILLS.items()}
