import pygame
import sys
import os
import math
import threading
import queue as queue_mod
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from typing import Tuple, Optional, Union
from .constants import *
from .models import Board, Tile, Sector
from .hex_math import hex_to_pixel, pixel_to_hex, HexCoord, distance, hex_line_draw
from .solver import TileSolver

class Game:
    def __init__(self):
        pygame.init()
        # Windowed Fullscreen
        info = pygame.display.Info()
        self.screen_width = int(info.current_w * 0.8)
        self.screen_height = int(info.current_h * 0.8)
        # Windowed mode filling screen
        self.screen = pygame.display.set_mode((self.screen_width, self.screen_height), pygame.RESIZABLE)
        
        pygame.display.set_caption("Board Visualizer")
        self.clock = pygame.time.Clock()
        self.font = pygame.font.SysFont("Arial", 12)
        self.large_font = pygame.font.SysFont("Arial", 24)
        self.toast_font = pygame.font.SysFont("Arial", 28, bold=True)
        self.tooltip_font = pygame.font.SysFont("Arial", 14)

        self.board = Board()
        self.board.load_from_file()

        # Update Constants based on screen size (if needed, but constants are imported as values)
        # We should update BOARD_CENTER_X/Y dynamically if possible or just use self.screen_width/2
        
        # Load hex tile images
        self._source_images = {}
        self._hex_image_cache = {}  # (image_key, radius) -> pygame.Surface
        self._load_hex_images()

        # UI State
        self.selected_color = RED # Default painting color (can be a color tuple or image key string)
        self.palette_colors = [WHITE, BLACK, RED, GREEN, BLUE, YELLOW, CYAN, MAGENTA, GRAY]
        self.paint_palette = list(self.palette_colors) + list(IMAGE_FILLS.keys())
        
        # Stats State
        self.stats_items = list(self.palette_colors)
        for _ik, (_ifn, _irc, _idn) in IMAGE_FILLS.items():
            if _irc not in self.stats_items:
                self.stats_items.append(_irc)
        self.stats_selected_colors = set(self.stats_items)
        self.is_stats_menu_open = False
        self.dropdown_scroll = {
            "stats": 0,
            "debug": 0,
            "distance": 0,
            "meeple": 0,
            "paint": 0,
        }

        # Toast State
        self.toast_message = ""
        self.toast_timer = 0.0
        
        # Tooltip State
        self.tooltip_text = ""
        self.tooltip_timer = 0.0
        self.last_hovered_item = None
        
        # Debug State
        self.notification_log = []
        self.log_scroll_offset = 0
        self.debug_flags = {
            "SECTOR_BORDERS": False,
            "SECTOR_NUMBERS": False,
            "SECTOR_ANGLES": False,
            "LOGS": False,
            "SHOW_CONTROLS": False
        }
        self.is_debug_menu_open = False
        
        # Tool State
        self.tool_mode = "PAINT" # PAINT, DISTANCE, MEEPLE
        self.undo_stack = [] # Stack for storing board states
        self.dist_start: Optional[HexCoord] = None
        self.dist_end: Optional[HexCoord] = None
        
        # Distance Tool Configuration
        self.dist_allowed_colors = {WHITE} # Set of allowed colors for pathfinding
        self.is_dist_config_open = False
        
        # Meeple Tool State
        self.meeple_tool_color = BLUE
        self.meeple_tool_fill = self.meeple_tool_color
        self.meeple_palette = list(self.palette_colors) + list(IMAGE_FILLS.keys())
        self.is_meeple_config_open = False
        
        # View State
        self.zoom_level = 1.0
        self.pan_offset = [0, 0] # [x, y]
        self.is_panning = False
        self.last_mouse_pos = (0, 0)
        
        # Buttons
        # Top Left Group: [Shuffle] [Reset] [Debug]
        self.btn_shuffle = pygame.Rect(20, 20, 100, 40)
        self.btn_reset = pygame.Rect(130, 20, 100, 40)
        self.btn_debug = pygame.Rect(240, 20, 100, 40)
        self.btn_stats = pygame.Rect(350, 20, 100, 40)
        self.btn_export = pygame.Rect(460, 20, 100, 40)
        self.btn_solve = pygame.Rect(570, 20, 100, 40)
        
        self.update_ui_layout()
        
        # Palette UI area
        # Removed palette_rects in favor of dropdown
        self.is_paint_config_open = False

        # Solver State
        self.is_solver_open = False
        self.solver_constraints = []
        self.solver_config = {"max_time": 30, "samples": 100, "preserve": False, "metric": "average", "maximize_white": True}
        self.solver_scroll = 0
        self.solver_color_dd_idx = -1
        self.solver_running = False
        self.solver_thread = None
        self.solver_instance = None
        self._solver_queue = queue_mod.Queue()
        self._solver_result = None

        self.solver_color_options = [c for c in self.palette_colors if c != WHITE]
        for _ik, (_ifn, _irc, _idn) in IMAGE_FILLS.items():
            if _irc not in self.solver_color_options:
                self.solver_color_options.append(_irc)

    def update_ui_layout(self):
        # Center Left Tool Buttons
        cy = self.screen_height // 2
        self.btn_tool_paint = pygame.Rect(20, cy - 50, 100, 40)
        self.btn_tool_dist = pygame.Rect(20, cy + 10, 100, 40)
        self.btn_tool_meeple = pygame.Rect(20, cy + 70, 100, 40)
        
        # Distance Config Button
        self.btn_dist_config = pygame.Rect(130, cy + 10, 120, 40)
        
        # Meeple Config Button
        self.btn_meeple_config = pygame.Rect(130, cy + 70, 120, 40)
        
        # Paint Config Button
        self.btn_paint_config = pygame.Rect(130, cy - 50, 120, 40)
    
    def _get_debug_menu_items(self):
        return [
            ("SECTOR_BORDERS", "Show Borders"),
            ("SECTOR_NUMBERS", "Show Numbers"),
            ("SECTOR_ANGLES", "Show Angles"),
            ("LOGS", "Show Logs"),
            ("SHOW_CONTROLS", "Show Controls")
        ]

    def _get_dropdown_open_attr(self, menu_key: str) -> str:
        return {
            "stats": "is_stats_menu_open",
            "debug": "is_debug_menu_open",
            "distance": "is_dist_config_open",
            "meeple": "is_meeple_config_open",
            "paint": "is_paint_config_open",
        }[menu_key]

    def _is_dropdown_open(self, menu_key: str) -> bool:
        return getattr(self, self._get_dropdown_open_attr(menu_key))

    def _is_dropdown_visible(self, menu_key: str) -> bool:
        if menu_key == "distance":
            return self.tool_mode == "DISTANCE"
        if menu_key == "meeple":
            return self.tool_mode == "MEEPLE"
        if menu_key == "paint":
            return self.tool_mode == "PAINT"
        return True

    def _set_dropdown_open(self, menu_key: str, is_open: bool):
        setattr(self, self._get_dropdown_open_attr(menu_key), is_open)
        self.dropdown_scroll[menu_key] = 0

    def _get_dropdown_layout(self, menu_key: str):
        if menu_key == "stats":
            anchor = self.btn_stats
            total_items = len(self.stats_items) + 1
            width = 140
            row_height = 30
        elif menu_key == "debug":
            anchor = self.btn_debug
            total_items = len(self._get_debug_menu_items()) + 1
            width = 140
            row_height = 30
        elif menu_key == "distance":
            anchor = self.btn_dist_config
            total_items = len(self.palette_colors)
            width = 120
            row_height = 30
        elif menu_key == "meeple":
            anchor = self.btn_meeple_config
            total_items = len(self.meeple_palette)
            width = 120
            row_height = 30
        elif menu_key == "paint":
            anchor = self.btn_paint_config
            total_items = len(self.paint_palette)
            width = 120
            row_height = 30
        else:
            raise ValueError(f"Unknown dropdown menu: {menu_key}")

        margin = 10
        rect_x = min(max(anchor.x, margin), max(margin, self.screen_width - width - margin))
        rect_y = min(anchor.bottom, max(margin, self.screen_height - margin - row_height))
        available_height = max(row_height, self.screen_height - rect_y - margin)
        visible_rows = max(1, min(total_items, available_height // row_height))
        rect = pygame.Rect(rect_x, rect_y, width, visible_rows * row_height)

        max_scroll = max(0, total_items - visible_rows)
        scroll = max(0, min(self.dropdown_scroll.get(menu_key, 0), max_scroll))
        self.dropdown_scroll[menu_key] = scroll

        return {
            "rect": rect,
            "row_height": row_height,
            "visible_rows": visible_rows,
            "scroll": scroll,
            "total_items": total_items,
            "max_scroll": max_scroll,
        }

    def _draw_dropdown_scrollbar(self, rect: pygame.Rect, visible_rows: int, total_items: int, scroll: int):
        if total_items <= visible_rows:
            return

        track_rect = pygame.Rect(rect.right - 8, rect.y + 2, 6, max(10, rect.height - 4))
        thumb_height = max(20, int(track_rect.height * visible_rows / total_items))
        scroll_range = max(1, total_items - visible_rows)
        thumb_y = track_rect.y + int((track_rect.height - thumb_height) * scroll / scroll_range)
        thumb_rect = pygame.Rect(track_rect.x, thumb_y, track_rect.width, thumb_height)
        pygame.draw.rect(self.screen, (60, 60, 70), track_rect, border_radius=3)
        pygame.draw.rect(self.screen, (140, 140, 160), thumb_rect, border_radius=3)

    def _handle_dropdown_scroll(self, pos: Tuple[int, int], wheel_y: int) -> bool:
        for menu_key in ("stats", "debug", "distance", "meeple", "paint"):
            if not self._is_dropdown_open(menu_key) or not self._is_dropdown_visible(menu_key):
                continue
            layout = self._get_dropdown_layout(menu_key)
            if not layout["rect"].collidepoint(pos):
                continue

            if layout["max_scroll"] > 0:
                delta = -1 if wheel_y > 0 else 1
                self.dropdown_scroll[menu_key] = max(
                    0,
                    min(layout["scroll"] + delta, layout["max_scroll"])
                )
            return True

        return False

    def _load_hex_images(self):
        from .models import get_resource_path
        for key, (filename, _rep_color, _display) in IMAGE_FILLS.items():
            path = os.path.join(HEX_IMAGES_DIR, filename)
            resolved = get_resource_path(path)
            if os.path.exists(resolved):
                self._source_images[key] = pygame.image.load(resolved).convert_alpha()
            else:
                print(f"Warning: hex image not found: {resolved}")

    def _get_hex_image(self, image_key: str, radius: float, preserve_alpha: bool = False) -> Optional[pygame.Surface]:
        int_radius = int(radius)
        if int_radius < 2:
            return None
        cache_key = (image_key, int_radius, preserve_alpha)
        if cache_key in self._hex_image_cache:
            return self._hex_image_cache[cache_key]

        source = self._source_images.get(image_key)
        if source is None:
            return None

        # Pointy-top hex bounding box
        hex_w = int(math.sqrt(3) * int_radius)
        hex_h = int(2 * int_radius)
        if hex_w < 2 or hex_h < 2:
            return None

        # Scale-to-fit within hex bbox (maintains aspect ratio, no cropping)
        sw, sh = source.get_size()
        scale = min(hex_w / sw, hex_h / sh)
        new_w = max(1, int(sw * scale))
        new_h = max(1, int(sh * scale))
        scaled = pygame.transform.smoothscale(source, (new_w, new_h))

        # Paint fills transparent pixels; meeple image markers preserve source alpha.
        bg = pygame.Surface((hex_w, hex_h), pygame.SRCALPHA)
        if not preserve_alpha:
            bg.fill((*HEX_IMAGE_TRANSPARENT_COLOR, 255))
        offset_x = (hex_w - new_w) // 2
        offset_y = (hex_h - new_h) // 2
        bg.blit(scaled, (offset_x, offset_y))

        hex_points = []
        cx, cy = hex_w / 2.0, hex_h / 2.0
        for i in range(6):
            angle_rad = math.radians(60 * i - 30)
            vx = cx + int_radius * math.cos(angle_rad)
            vy = cy + int_radius * math.sin(angle_rad)
            hex_points.append((vx, vy))

        result = pygame.Surface((hex_w, hex_h), pygame.SRCALPHA)
        result.blit(bg, (0, 0))

        mask = pygame.Surface((hex_w, hex_h), pygame.SRCALPHA)
        pygame.draw.polygon(mask, (255, 255, 255, 255), hex_points)

        result_alpha = pygame.surfarray.pixels_alpha(result)
        mask_alpha = pygame.surfarray.pixels_alpha(mask)
        if preserve_alpha:
            result_alpha[:] = (
                result_alpha.astype(np.uint16) * mask_alpha.astype(np.uint16) // 255
            ).astype(np.uint8)
        else:
            result_alpha[:] = mask_alpha
        del result_alpha, mask_alpha

        self._hex_image_cache[cache_key] = result
        return result

    def _is_image_fill(self, fill) -> bool:
        return isinstance(fill, str)

    def _get_fill_display_color(self, fill):
        if self._is_image_fill(fill):
            return IMAGE_FILLS[fill][1]
        return fill

    def run(self):
        running = True
        while running:
            dt = self.clock.tick(FPS) / 1000.0
            
            # Update Toast Timer
            if self.toast_timer > 0:
                self.toast_timer -= dt

            # Input Handling
            mouse_pos = pygame.mouse.get_pos()
            mouse_pressed = pygame.mouse.get_pressed()

            # Safety wrapper for Pygame event loop bug (KeyError: 0)
            events = []
            try:
                events = pygame.event.get()
            except (KeyError, SystemError):
                # Ignore internal Pygame errors to prevent crash
                pass

            for event in events:
                if event.type == pygame.QUIT:
                    if self.solver_instance:
                        self.solver_instance.cancel()
                    self.board.save_to_file()
                    running = False
                elif event.type == pygame.VIDEORESIZE:
                    self.screen_width = event.w
                    self.screen_height = event.h
                    self.update_ui_layout()
                elif event.type == pygame.KEYDOWN:
                    if self.is_solver_open:
                        if event.key == pygame.K_ESCAPE:
                            if not self.solver_running:
                                self.is_solver_open = False
                                self.solver_color_dd_idx = -1
                        continue
                    if event.key == pygame.K_z and (pygame.key.get_mods() & pygame.KMOD_CTRL):
                        self.undo_action()
                    elif event.key == pygame.K_ESCAPE:
                        self.board.save_to_file()
                        running = False
                elif event.type == pygame.MOUSEWHEEL:
                    # Solver popup scroll
                    if self.is_solver_open:
                        popup = self._get_solver_popup_rect()
                        if popup.collidepoint(pygame.mouse.get_pos()):
                            max_scroll = max(0, len(self.solver_constraints) - 5)
                            if event.y > 0:
                                self.solver_scroll = max(0, self.solver_scroll - 1)
                            else:
                                self.solver_scroll = min(max_scroll, self.solver_scroll + 1)
                        continue
                    if self._handle_dropdown_scroll(pygame.mouse.get_pos(), event.y):
                        continue
                    # Scroll debug log if hover
                    log_scrolled = False
                    if self.debug_flags["LOGS"]:
                        log_rect = pygame.Rect(self.screen_width - 300, self.screen_height - 220, 280, 200)
                        if log_rect.collidepoint(pygame.mouse.get_pos()):
                            log_scrolled = True
                            if event.y > 0: # Scroll up
                                self.log_scroll_offset = max(0, self.log_scroll_offset - 1)
                            else: # Scroll down
                                max_scroll = max(0, len(self.notification_log) - 8) # Show ~8 lines
                                self.log_scroll_offset = min(max_scroll, self.log_scroll_offset + 1)

                    if not log_scrolled:
                        # Zoom
                        old_zoom = self.zoom_level
                        if event.y > 0:
                            self.zoom_level *= 1.1
                        elif event.y < 0:
                            self.zoom_level /= 1.1
                        
                        # Clamp zoom
                        self.zoom_level = max(0.1, min(self.zoom_level, 5.0))
                    
                    # Optional: Zoom towards mouse position could be implemented here
                    # For now, simple center zoom is fine or maybe slightly jarring without offset adjustment
                    
                elif event.type == pygame.MOUSEBUTTONDOWN:
                    if self.is_solver_open:
                        if event.button == 1:
                            self._handle_solver_popup_click(event.pos)
                        continue
                    if event.button == 1: # Left click
                        # Handle UI clicks first
                        if not self.handle_ui_click(event.pos):
                            # If not UI, action
                            if self.tool_mode in ["PAINT", "MEEPLE"]:
                                self.save_state()
                            self.handle_board_click(event.pos, button=1)
                    elif event.button == 3: # Right click
                         if self.tool_mode in ["PAINT", "MEEPLE"]:
                             self.save_state()
                         self.handle_board_click(event.pos, button=3)
                    elif event.button == 2: # Middle click
                        self.is_panning = True
                        self.last_mouse_pos = event.pos
                elif event.type == pygame.MOUSEBUTTONUP:
                    if event.button == 2:
                        self.is_panning = False
                elif event.type == pygame.MOUSEMOTION:
                    if self.is_panning:
                        dx = event.pos[0] - self.last_mouse_pos[0]
                        dy = event.pos[1] - self.last_mouse_pos[1]
                        self.pan_offset[0] += dx
                        self.pan_offset[1] += dy
                        self.last_mouse_pos = event.pos
            
            # Continuous Painting (Drag) - Only in Paint Mode
            if not self.is_solver_open and self.tool_mode == "PAINT":
                if mouse_pressed[0]: # Left Click Drag
                    if not self.is_over_ui(mouse_pos):
                        self.handle_board_click(mouse_pos, button=1)
                elif mouse_pressed[2]: # Right Click Drag
                    if not self.is_over_ui(mouse_pos):
                        self.handle_board_click(mouse_pos, button=3)
            
            # Continuous Meeple Placement/Erasure (Drag)
            if not self.is_solver_open and self.tool_mode == "MEEPLE":
                if mouse_pressed[0]: # Left Click Drag
                    if not self.is_over_ui(mouse_pos):
                        self.handle_board_click(mouse_pos, button=1)
                elif mouse_pressed[2]: # Right Click Drag
                     if not self.is_over_ui(mouse_pos):
                        self.handle_board_click(mouse_pos, button=3)

            # Solver status check
            self._check_solver_status()

            # Tooltip Check
            self.update_tooltip(mouse_pos, dt)

            self.draw()
            pygame.display.flip()

        pygame.quit()
        sys.exit()

    def update_tooltip(self, pos: Tuple[int, int], dt: float):
        x, y = pos
        current_hovered_item = None
        current_tooltip_text = ""
        
        if self.btn_shuffle.collidepoint(x, y):
            current_hovered_item = "shuffle"
            current_tooltip_text = "Randomize sector positions and rotations"
        elif self.btn_debug.collidepoint(x, y):
            current_hovered_item = "debug"
            current_tooltip_text = "Debug Menu"
        elif self.btn_stats.collidepoint(x, y):
            current_hovered_item = "stats"
            current_tooltip_text = "Compute distribution of color group sizes (1000 shuffles)"
        elif self.btn_export.collidepoint(x, y):
            current_hovered_item = "export"
            current_tooltip_text = "Export each sector as PNG to /exports folder"
        elif self.btn_solve.collidepoint(x, y):
            current_hovered_item = "solve"
            current_tooltip_text = "Solve for tile distribution constraints"
        elif self.btn_reset.collidepoint(x, y):
            current_hovered_item = "reset"
            current_tooltip_text = "Reset layout to ordered flower pattern"
        elif self.btn_tool_paint.collidepoint(x, y):
            current_hovered_item = "tool_paint"
            current_tooltip_text = "Paint Tool: Color tiles"
        elif self.btn_tool_dist.collidepoint(x, y):
            current_hovered_item = "tool_dist"
            current_tooltip_text = "Distance Tool: Measure hex distance"
        elif self.btn_tool_meeple.collidepoint(x, y):
            current_hovered_item = "tool_meeple"
            current_tooltip_text = "Meeple Tool: Place meeples"
        elif self.tool_mode == "DISTANCE" and self.btn_dist_config.collidepoint(x, y):
            current_hovered_item = "dist_config"
            current_tooltip_text = "Configure Allowed Path Colors"
        elif self.tool_mode == "MEEPLE" and self.btn_meeple_config.collidepoint(x, y):
            current_hovered_item = "meeple_config"
            current_tooltip_text = "Select Meeple Color"
        elif self.tool_mode == "PAINT" and self.btn_paint_config.collidepoint(x, y):
            current_hovered_item = "paint_config"
            current_tooltip_text = "Select Paint Color / Image"
        
        # Tooltip Delay Logic
        if current_hovered_item:
            if current_hovered_item == self.last_hovered_item:
                self.tooltip_timer += dt
                if self.tooltip_timer >= 0.25:
                    self.tooltip_text = current_tooltip_text
            else:
                self.last_hovered_item = current_hovered_item
                self.tooltip_timer = 0.0
                self.tooltip_text = ""
        else:
            self.last_hovered_item = None
            self.tooltip_timer = 0.0
            self.tooltip_text = ""

    def is_over_ui(self, pos: Tuple[int, int]) -> bool:
        x, y = pos
        if self.btn_shuffle.collidepoint(x, y): return True
        if self.btn_debug.collidepoint(x, y): return True
        if self.btn_stats.collidepoint(x, y): return True
        if self.btn_export.collidepoint(x, y): return True
        if self.btn_solve.collidepoint(x, y): return True
        if self.is_solver_open: return True
        if self.is_stats_menu_open:
            if self._get_dropdown_layout("stats")["rect"].collidepoint(x, y): return True

        if self.is_debug_menu_open:
            if self._get_dropdown_layout("debug")["rect"].collidepoint(x, y): return True

        if self.btn_reset.collidepoint(x, y): return True
        if self.btn_tool_paint.collidepoint(x, y): return True
        if self.btn_tool_dist.collidepoint(x, y): return True
        if self.btn_tool_meeple.collidepoint(x, y): return True
        
        if self.tool_mode == "DISTANCE":
            if self.btn_dist_config.collidepoint(x, y): return True
            if self.is_dist_config_open:
                if self._get_dropdown_layout("distance")["rect"].collidepoint(x, y): return True

        if self.tool_mode == "MEEPLE":
            if self.btn_meeple_config.collidepoint(x, y): return True
            if self.is_meeple_config_open:
                if self._get_dropdown_layout("meeple")["rect"].collidepoint(x, y): return True

        if self.tool_mode == "PAINT":
            if self.btn_paint_config.collidepoint(x, y): return True
            if self.is_paint_config_open:
                if self._get_dropdown_layout("paint")["rect"].collidepoint(x, y): return True
        
        # Check Debug Log area if visible
        if self.debug_flags["LOGS"]:
            log_rect = pygame.Rect(self.screen_width - 300, self.screen_height - 220, 280, 200)
            if log_rect.collidepoint(x, y): return True

        return False

    def handle_ui_click(self, pos: Tuple[int, int]) -> bool:
        x, y = pos
        
        # Check Buttons
        if self.btn_shuffle.collidepoint(x, y):
            self.board.shuffle_layout()
            self.show_toast("Board Shuffled")
            return True
        if self.btn_stats.collidepoint(x, y):
            self._set_dropdown_open("stats", not self.is_stats_menu_open)
            self._set_dropdown_open("debug", False)
            return True

        if self.btn_export.collidepoint(x, y):
            self.export_sectors()
            return True

        if self.btn_solve.collidepoint(x, y):
            self.is_solver_open = True
            self.solver_color_dd_idx = -1
            self.solver_scroll = 0
            self._set_dropdown_open("stats", False)
            self._set_dropdown_open("debug", False)
            self._set_dropdown_open("distance", False)
            self._set_dropdown_open("meeple", False)
            self._set_dropdown_open("paint", False)
            return True

        if self.is_stats_menu_open:
            layout = self._get_dropdown_layout("stats")
            if layout["rect"].collidepoint(x, y):
                item_index = layout["scroll"] + ((y - layout["rect"].y) // layout["row_height"])
                if 0 <= item_index < len(self.stats_items):
                    color = self.stats_items[item_index]
                    if color in self.stats_selected_colors:
                        self.stats_selected_colors.remove(color)
                    else:
                        self.stats_selected_colors.add(color)
                    return True
                if item_index == len(self.stats_items):
                    self.show_toast("Computing stats...", 2.0)
                    self.draw()
                    pygame.display.flip()
                    
                    # Run simulation
                    results = self.board.run_simulation(1000)
                    self._plot_stats(results)
                    self.show_toast("Stats saved to color_group_distribution.png", 3.0)
                    self._set_dropdown_open("stats", False)
                    return True
        
        if self.btn_debug.collidepoint(x, y):
            self._set_dropdown_open("debug", not self.is_debug_menu_open)
            self._set_dropdown_open("stats", False)
            return True
        
        if self.is_debug_menu_open:
            layout = self._get_dropdown_layout("debug")
            debug_items = self._get_debug_menu_items()
            if layout["rect"].collidepoint(x, y):
                item_index = layout["scroll"] + ((y - layout["rect"].y) // layout["row_height"])
                if 0 <= item_index < len(debug_items):
                    flag_key, _label = debug_items[item_index]
                    self.debug_flags[flag_key] = not self.debug_flags[flag_key]
                    return True
                if item_index == len(debug_items):
                    all_true = all(self.debug_flags[k] for k, _ in debug_items)
                    new_state = not all_true
                    for k, _ in debug_items:
                        self.debug_flags[k] = new_state
                    return True

        if self.btn_reset.collidepoint(x, y):
            self.board.reset_layout()
            self.show_toast("Layout Reset")
            return True
            
        if self.btn_tool_paint.collidepoint(x, y):
            self.tool_mode = "PAINT"
            self._set_dropdown_open("distance", False)
            self._set_dropdown_open("meeple", False)
            self._set_dropdown_open("paint", False)
            self.show_toast("Mode: Paint Tool")
            return True
            
        if self.btn_tool_dist.collidepoint(x, y):
            self.tool_mode = "DISTANCE"
            self.dist_start = None
            self.dist_end = None
            self._set_dropdown_open("distance", False)
            self._set_dropdown_open("meeple", False)
            self._set_dropdown_open("paint", False)
            self.show_toast("Mode: Distance Tool")
            return True

        if self.btn_tool_meeple.collidepoint(x, y):
            self.tool_mode = "MEEPLE"
            self.dist_start = None
            self.dist_end = None
            self._set_dropdown_open("distance", False)
            self._set_dropdown_open("meeple", False)
            self._set_dropdown_open("paint", False)
            self.show_toast("Mode: Meeple Tool")
            return True

        if self.tool_mode == "DISTANCE":
            if self.btn_dist_config.collidepoint(x, y):
                self._set_dropdown_open("distance", not self.is_dist_config_open)
                return True
            
            if self.is_dist_config_open:
                layout = self._get_dropdown_layout("distance")
                if layout["rect"].collidepoint(x, y):
                    item_index = layout["scroll"] + ((y - layout["rect"].y) // layout["row_height"])
                    if 0 <= item_index < len(self.palette_colors):
                        color = self.palette_colors[item_index]
                        if color in self.dist_allowed_colors:
                            if len(self.dist_allowed_colors) > 1: # Prevent empty set? Or allow empty (no path)
                                self.dist_allowed_colors.remove(color)
                        else:
                            self.dist_allowed_colors.add(color)
                        return True

        if self.tool_mode == "MEEPLE":
            if self.btn_meeple_config.collidepoint(x, y):
                self._set_dropdown_open("meeple", not self.is_meeple_config_open)
                return True
            
            if self.is_meeple_config_open:
                layout = self._get_dropdown_layout("meeple")
                if layout["rect"].collidepoint(x, y):
                    item_index = layout["scroll"] + ((y - layout["rect"].y) // layout["row_height"])
                    if 0 <= item_index < len(self.meeple_palette):
                        fill = self.meeple_palette[item_index]
                        self.meeple_tool_fill = fill
                        if not self._is_image_fill(fill):
                            self.meeple_tool_color = fill
                        self._set_dropdown_open("meeple", False)
                        if self._is_image_fill(fill):
                            self.show_toast(f"Meeple: {IMAGE_FILLS[fill][2]}")
                        else:
                            self.show_toast(f"Meeple Color Selected")
                        return True

        if self.tool_mode == "PAINT":
            if self.btn_paint_config.collidepoint(x, y):
                self._set_dropdown_open("paint", not self.is_paint_config_open)
                return True
            
            if self.is_paint_config_open:
                layout = self._get_dropdown_layout("paint")
                if layout["rect"].collidepoint(x, y):
                    item_index = layout["scroll"] + ((y - layout["rect"].y) // layout["row_height"])
                    if 0 <= item_index < len(self.paint_palette):
                        fill = self.paint_palette[item_index]
                        self.selected_color = fill
                        self._set_dropdown_open("paint", False)
                        if self._is_image_fill(fill):
                            self.show_toast(f"Paint: {IMAGE_FILLS[fill][2]}")
                        else:
                            self.show_toast(f"Paint Color Selected")
                        return True
        
        return False

    def handle_board_click(self, pos: Tuple[int, int], button: int = 1):
        x, y = pos
        
        # Inverse Transform
        # screen_x = (board_x * zoom) + pan_x + screen_center_x
        # board_x = (screen_x - pan_x - screen_center_x) / zoom
        
        board_x = (x - self.pan_offset[0] - self.screen_width // 2) / self.zoom_level
        board_y = (y - self.pan_offset[1] - self.screen_height // 2) / self.zoom_level
        
        clicked_coord = pixel_to_hex(board_x, board_y, HEX_RADIUS)
        
        global_map = self.board.get_all_tiles_global()
        if clicked_coord not in global_map:
            return

        if self.tool_mode == "PAINT":
            if button == 1:
                tile = global_map[clicked_coord]
                if self._is_image_fill(self.selected_color):
                    image_key = self.selected_color
                    rep_color = IMAGE_FILLS[image_key][1]
                    if tile.image != image_key:
                        tile.image = image_key
                        tile.color = rep_color
                        size = self.board.get_largest_connected_group(rep_color)
                        self.show_toast(f"Largest connected group of selected fill: {size}")
                else:
                    if tile.color != self.selected_color or tile.image is not None:
                        tile.color = self.selected_color
                        tile.image = None
                        size = self.board.get_largest_connected_group(self.selected_color)
                        self.show_toast(f"Largest connected group of selected color: {size}")
            elif button == 3: # Right click: Paint White (clear)
                tile = global_map[clicked_coord]
                if tile.color != WHITE or tile.image is not None:
                    tile.color = WHITE
                    tile.image = None
        
        elif self.tool_mode == "DISTANCE" and button == 1:
            # Selection logic
            if self.dist_start is None:
                self.dist_start = clicked_coord
                self.dist_end = None # Reset end
                self.show_toast("Select second hex")
            elif self.dist_start == clicked_coord:
                # Deselect if clicked again
                self.dist_start = None
                self.dist_end = None
                self.show_toast("Deselected")
            else:
                self.dist_end = clicked_coord
                # Calculate path based on allowed colors
                path = self.board.find_path(self.dist_start, self.dist_end, list(self.dist_allowed_colors))
                
                if path:
                    d = len(path) - 1
                    self.show_toast(f"Distance: {d}")
                else:
                    self.show_toast("No Path Found")
                
                # Reset logic (keep selected to show path?)
                # We redraw based on self.dist_start and self.dist_end
                # If both set, next click starts new pair.
                if self.dist_start is not None and self.dist_end is not None:
                     if clicked_coord != self.dist_end:
                         self.dist_start = clicked_coord
                         self.dist_end = None
                         self.show_toast("Select second hex")

        elif self.tool_mode == "MEEPLE":
            tile = global_map[clicked_coord]
            if button == 1: # Left Click: Place
                if self._is_image_fill(self.meeple_tool_fill):
                    tile.meeple_image = self.meeple_tool_fill
                    tile.meeple_color = None
                else:
                    tile.meeple_color = self.meeple_tool_fill
                    tile.meeple_image = None
            elif button == 3: # Right Click: Clear
                tile.meeple_color = None
                tile.meeple_image = None

    def paint_at(self, pos: Tuple[int, int]):
        # Refactored into handle_board_click
        pass

    def save_state(self):
        # Snapshot the board state
        state = [s.to_dict() for s in self.board.sectors]
        self.undo_stack.append(state)
        # Limit stack size
        if len(self.undo_stack) > 50:
            self.undo_stack.pop(0)

    def undo_action(self):
        if not self.undo_stack:
            self.show_toast("Nothing to Undo")
            return
            
        state = self.undo_stack.pop()
        self.board.sectors = [Sector.from_dict(s) for s in state]
        self.show_toast("Undo")

    def show_toast(self, message: str, duration: float = 1.0):
        self.toast_message = message
        self.toast_timer = duration
        # Add to log
        self.notification_log.append(message)
        # Auto-scroll to bottom if at bottom?
        # Simple logic: always scroll to latest message
        if len(self.notification_log) > 8:
             self.log_scroll_offset = len(self.notification_log) - 8
        else:
             self.log_scroll_offset = 0

    def draw(self):
        self.screen.fill(BLACK) # Dark background

        # Draw Tiles
        global_map = self.board.get_all_tiles_global()
        
        # Helper for transform
        def transform(px, py):
            tx = (px * self.zoom_level) + self.pan_offset[0] + self.screen_width // 2
            ty = (py * self.zoom_level) + self.pan_offset[1] + self.screen_height // 2
            return tx, ty

        for coord, tile in global_map.items():
            cx, cy = hex_to_pixel(coord, HEX_RADIUS)
            
            # Draw Hexagon
            points = []
            for i in range(6):
                angle_deg = 60 * i - 30 
                angle_rad = math.radians(angle_deg)
                vx = cx + HEX_RADIUS * math.cos(angle_rad)
                vy = cy + HEX_RADIUS * math.sin(angle_rad)
                tx, ty = transform(vx, vy)
                points.append((tx, ty))
            
            if tile.image:
                screen_radius = HEX_RADIUS * self.zoom_level
                hex_img = self._get_hex_image(tile.image, screen_radius)
                if hex_img:
                    scx, scy = transform(cx, cy)
                    self.screen.blit(hex_img, (scx - hex_img.get_width() / 2,
                                               scy - hex_img.get_height() / 2))
                else:
                    pygame.draw.polygon(self.screen, tile.color, points)
            else:
                pygame.draw.polygon(self.screen, tile.color, points)
            pygame.draw.polygon(self.screen, BLACK, points, 1)

            # Draw Meeple
            if tile.meeple_image:
                mc_x, mc_y = transform(cx, cy)
                screen_radius = HEX_RADIUS * self.zoom_level
                hex_img = self._get_hex_image(tile.meeple_image, screen_radius, preserve_alpha=True)
                if hex_img:
                    self.screen.blit(hex_img, (mc_x - hex_img.get_width() / 2,
                                               mc_y - hex_img.get_height() / 2))
                    pygame.draw.polygon(self.screen, BLACK, points, 1)
            elif tile.meeple_color:
                mc_x, mc_y = transform(cx, cy)
                z = self.zoom_level

                # Simple Meeple Shape
                # Body
                pygame.draw.circle(self.screen, tile.meeple_color, (mc_x, mc_y + 2 * z), 6 * z)
                pygame.draw.circle(self.screen, BLACK, (mc_x, mc_y + 2 * z), 6 * z, 1)
                # Head
                pygame.draw.circle(self.screen, tile.meeple_color, (mc_x, mc_y - 5 * z), 4 * z)
                pygame.draw.circle(self.screen, BLACK, (mc_x, mc_y - 5 * z), 4 * z, 1)

        # Draw Debug Overlay (Sectors)
        if self.debug_flags["SECTOR_BORDERS"]:
            # Draw Sector Edges
            edge_indices = [(0, 1), (5, 0), (4, 5), (3, 4), (2, 3), (1, 2)]
            
            for sector in self.board.sectors:
                sector_tiles = sector.get_global_hex_coords()
                for coord in sector_tiles:
                    cx, cy = hex_to_pixel(coord, HEX_RADIUS)
                    
                    # Compute vertices for this tile
                    verts = []
                    for i in range(6):
                        angle_deg = 60 * i - 30 
                        angle_rad = math.radians(angle_deg)
                        vx = cx + HEX_RADIUS * math.cos(angle_rad)
                        vy = cy + HEX_RADIUS * math.sin(angle_rad)
                        verts.append(transform(vx, vy))
                    
                    neighbors = coord.neighbors()
                    for i, neighbor in enumerate(neighbors):
                        if neighbor not in sector_tiles:
                            # Edge is a boundary of the sector
                            v1_idx, v2_idx = edge_indices[i]
                            pygame.draw.line(self.screen, BLACK, verts[v1_idx], verts[v2_idx], 3)

        if self.debug_flags["SECTOR_NUMBERS"] or self.debug_flags["SECTOR_ANGLES"]:
            # Basis vectors for macro grid (radius 2)
            basis_q = Sector.BASIS_Q
            basis_r = Sector.BASIS_R

            for sector in self.board.sectors:
                # Calculate Global Center of Sector
                q_pos = sector.macro_coord.q * basis_q.q + sector.macro_coord.r * basis_r.q
                r_pos = sector.macro_coord.q * basis_q.r + sector.macro_coord.r * basis_r.r
                global_c = HexCoord(q_pos, r_pos)
                
                cx, cy = hex_to_pixel(global_c, HEX_RADIUS)
                sx, sy = transform(cx, cy)
                
                if self.debug_flags["SECTOR_NUMBERS"]:
                    text_surf = self.large_font.render(f"S{sector.sector_id}", True, BLACK)
                    self.screen.blit(text_surf, (sx - text_surf.get_width()//2, sy - 10))
                
                if self.debug_flags["SECTOR_ANGLES"]:
                    rot_surf = self.font.render(f"{sector.rotation * 60}°", True, BLACK)
                    self.screen.blit(rot_surf, (sx - rot_surf.get_width()//2, sy + 15))
            
        # Draw Debug Log
        if self.debug_flags["LOGS"]:
            self._draw_debug_log()

        if self.debug_flags["SHOW_CONTROLS"]:
            self._draw_controls_overlay()

        # Draw UI
        self._draw_ui()
        
        # Highlight Selected Hexes (Distance Tool)
        if self.tool_mode == "DISTANCE":
            if self.dist_start:
                self._highlight_hex(self.dist_start, (255, 100, 100)) # Red highlight
            if self.dist_end:
                self._highlight_hex(self.dist_end, (255, 100, 100))
                # Draw path using pathfinding
                path = self.board.find_path(self.dist_start, self.dist_end, list(self.dist_allowed_colors))
                if path:
                    for h in path:
                        if h != self.dist_start and h != self.dist_end:
                             self._highlight_hex(h, (255, 150, 150)) # Lighter red path
        
        # Draw Solver Popup
        if self.is_solver_open:
            self._draw_solver_popup()

        # Draw Toast
        if self.toast_timer > 0:
            self._draw_toast()
            
        # Draw Tooltip
        if self.tooltip_text:
            self._draw_tooltip()

    def _highlight_hex(self, coord: HexCoord, color: Tuple[int, int, int]):
        cx, cy = hex_to_pixel(coord, HEX_RADIUS)
        
        points = []
        for i in range(6):
            angle_deg = 60 * i - 30 
            angle_rad = math.radians(angle_deg)
            vx = cx + HEX_RADIUS * math.cos(angle_rad)
            vy = cy + HEX_RADIUS * math.sin(angle_rad)
            
            tx = (vx * self.zoom_level) + self.pan_offset[0] + self.screen_width // 2
            ty = (vy * self.zoom_level) + self.pan_offset[1] + self.screen_height // 2
            points.append((tx, ty))
        
        pygame.draw.polygon(self.screen, color, points, 3)

    def _draw_debug_log(self):
        log_rect = pygame.Rect(self.screen_width - 300, self.screen_height - 220, 280, 200)
        
        # Background
        s = pygame.Surface((log_rect.width, log_rect.height))
        s.set_alpha(200)
        s.fill(BLACK)
        self.screen.blit(s, log_rect.topleft)
        pygame.draw.rect(self.screen, WHITE, log_rect, 2)
        
        # Title
        title = self.font.render("Debug Log", True, YELLOW)
        self.screen.blit(title, (log_rect.x + 10, log_rect.y + 10))
        
        # Content
        line_height = 20
        start_y = log_rect.y + 35
        
        visible_lines = self.notification_log[self.log_scroll_offset : self.log_scroll_offset + 8]
        
        for i, line in enumerate(visible_lines):
            # Calculate actual log index (1-based)
            log_index = self.log_scroll_offset + i + 1
            txt = self.font.render(f"{log_index}. {line}", True, WHITE)
            self.screen.blit(txt, (log_rect.x + 10, start_y + i * line_height))

    def _draw_controls_overlay(self):
        # Bottom Left
        controls = [
            "Controls:",
            "L-Click: Paint / Select",
            "R-Click: Clear / Secondary",
            "M-Click / Drag: Pan",
            "Ctrl+Z: Undo",
            "Scroll: Zoom",
            "ESC: Save & Quit"
        ]
        
        line_height = 20
        width = 220
        height = len(controls) * line_height + 20
        
        rect = pygame.Rect(20, self.screen_height - height - 20, width, height)
        
        # Background
        s = pygame.Surface((rect.width, rect.height))
        s.set_alpha(200)
        s.fill(BLACK)
        self.screen.blit(s, rect.topleft)
        pygame.draw.rect(self.screen, WHITE, rect, 2)
        
        # Text
        for i, line in enumerate(controls):
            color = YELLOW if i == 0 else WHITE
            txt = self.font.render(line, True, color)
            self.screen.blit(txt, (rect.x + 10, rect.y + 10 + i * line_height))

    def _draw_toast(self):
        text_surf = self.toast_font.render(self.toast_message, True, WHITE)
        # Create a background rect
        bg_rect = text_surf.get_rect(center=(self.screen_width // 2, self.screen_height - 120))
        bg_rect.inflate_ip(20, 20)
        
        # Draw semi-transparent background (Pygame workaround: separate surface)
        s = pygame.Surface((bg_rect.width, bg_rect.height))
        s.set_alpha(200)
        s.fill(BLACK)
        self.screen.blit(s, bg_rect.topleft)
        
        # Draw Text
        text_rect = text_surf.get_rect(center=bg_rect.center)
        self.screen.blit(text_surf, text_rect)

    def _draw_tooltip(self):
        mouse_pos = pygame.mouse.get_pos()
        text_surf = self.tooltip_font.render(self.tooltip_text, True, BLACK)
        
        bg_rect = text_surf.get_rect(topleft=(mouse_pos[0] + 15, mouse_pos[1] + 15))
        bg_rect.inflate_ip(10, 6)
        
        # Keep within screen bounds
        if bg_rect.right > self.screen_width:
            bg_rect.right = mouse_pos[0] - 5
        if bg_rect.bottom > self.screen_height:
            bg_rect.bottom = mouse_pos[1] - 5
            
        pygame.draw.rect(self.screen, (255, 255, 200), bg_rect) # Light yellow tooltip
        pygame.draw.rect(self.screen, BLACK, bg_rect, 1)
        
        text_rect = text_surf.get_rect(center=bg_rect.center)
        self.screen.blit(text_surf, text_rect)

    def _draw_ui(self):
        # Top Left Buttons
        self._draw_button(self.btn_shuffle, "Shuffle", BLUE)
        self._draw_button(self.btn_reset, "Reset", CYAN)
        
        # Debug Button Color Logic
        debug_active = any(self.debug_flags.values())
        debug_color = GREEN if debug_active or self.is_debug_menu_open else GRAY
        self._draw_button(self.btn_debug, "Debug", debug_color)
        
        # Stats Button
        self._draw_button(self.btn_stats, "Stats", RED)
        
        # Export Button
        self._draw_button(self.btn_export, "Export", (200, 200, 255))

        # Solve Button
        solve_color = YELLOW if self.solver_running else (255, 200, 100)
        self._draw_button(self.btn_solve, "Solve", solve_color)

        # Stats Dropdown
        if self.is_stats_menu_open:
            layout = self._get_dropdown_layout("stats")
            bg_rect = layout["rect"]
            pygame.draw.rect(self.screen, BLACK, bg_rect)
            pygame.draw.rect(self.screen, BLACK, bg_rect, 2)
            clip_surf = pygame.Surface((bg_rect.width, bg_rect.height), pygame.SRCALPHA)
            mouse_pos = pygame.mouse.get_pos()
            hovered_index = None
            if bg_rect.collidepoint(mouse_pos):
                hovered_index = layout["scroll"] + ((mouse_pos[1] - bg_rect.y) // layout["row_height"])

            visible_end = min(layout["scroll"] + layout["visible_rows"], layout["total_items"])
            for item_index in range(layout["scroll"], visible_end):
                item_y = (item_index - layout["scroll"]) * layout["row_height"]
                item_rect = pygame.Rect(0, item_y, bg_rect.width, layout["row_height"])

                if hovered_index == item_index:
                    pygame.draw.rect(clip_surf, (70, 70, 80), item_rect)

                if item_index < len(self.stats_items):
                    color = self.stats_items[item_index]
                    swatch_rect = pygame.Rect(item_rect.x + 10, item_rect.y + 5, 20, 20)
                    if color in IMAGE_REP_COLORS:
                        image_key = IMAGE_REP_COLORS[color]
                        source = self._source_images.get(image_key)
                        if source is not None:
                            sw, sh = source.get_size()
                            min_dim = min(sw, sh)
                            crop_rect = pygame.Rect((sw - min_dim) // 2, (sh - min_dim) // 2, min_dim, min_dim)
                            cropped = source.subsurface(crop_rect)
                            scaled = pygame.transform.smoothscale(cropped, (swatch_rect.width, swatch_rect.height))
                            clip_surf.blit(scaled, swatch_rect.topleft)
                            pygame.draw.rect(clip_surf, WHITE, swatch_rect, 1, border_radius=3)
                        else:
                            pygame.draw.rect(clip_surf, GRAY, swatch_rect, border_radius=3)
                        name_txt = self.font.render(IMAGE_FILLS[image_key][2], True, WHITE)
                        clip_surf.blit(name_txt, (swatch_rect.right + 5, item_rect.centery - name_txt.get_height() // 2))
                    else:
                        pygame.draw.rect(clip_surf, color, swatch_rect, border_radius=3)
                        pygame.draw.rect(clip_surf, WHITE if color == BLACK else BLACK, swatch_rect, 1, border_radius=3)

                    check_rect = pygame.Rect(item_rect.right - 30, item_rect.y + 5, 20, 20)
                    pygame.draw.rect(clip_surf, WHITE, check_rect, 2)
                    if color in self.stats_selected_colors:
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+3, check_rect.y+10), (check_rect.x+8, check_rect.y+17), 3)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+8, check_rect.y+17), (check_rect.right-3, check_rect.y+3), 3)
                else:
                    run_rect = item_rect
                    pygame.draw.line(clip_surf, (100, 100, 100), run_rect.topleft, run_rect.topright, 1)
                    r_txt = self.font.render("Run Stats", True, WHITE)
                    clip_surf.blit(r_txt, (run_rect.centerx - r_txt.get_width()//2, run_rect.centery - r_txt.get_height()//2))

            self.screen.blit(clip_surf, bg_rect.topleft)
            self._draw_dropdown_scrollbar(bg_rect, layout["visible_rows"], layout["total_items"], layout["scroll"])

        # Debug Dropdown
        if self.is_debug_menu_open:
            layout = self._get_dropdown_layout("debug")
            debug_items = self._get_debug_menu_items()
            bg_rect = layout["rect"]
            pygame.draw.rect(self.screen, BLACK, bg_rect)
            pygame.draw.rect(self.screen, BLACK, bg_rect, 2)
            clip_surf = pygame.Surface((bg_rect.width, bg_rect.height), pygame.SRCALPHA)
            mouse_pos = pygame.mouse.get_pos()
            hovered_index = None
            if bg_rect.collidepoint(mouse_pos):
                hovered_index = layout["scroll"] + ((mouse_pos[1] - bg_rect.y) // layout["row_height"])

            visible_end = min(layout["scroll"] + layout["visible_rows"], layout["total_items"])
            for item_index in range(layout["scroll"], visible_end):
                item_y = (item_index - layout["scroll"]) * layout["row_height"]
                item_rect = pygame.Rect(0, item_y, bg_rect.width, layout["row_height"])

                if hovered_index == item_index:
                    pygame.draw.rect(clip_surf, (70, 70, 80), item_rect)

                if item_index < len(debug_items):
                    flag_key, label = debug_items[item_index]
                    check_rect = pygame.Rect(item_rect.x + 10, item_rect.y + 5, 20, 20)
                    pygame.draw.rect(clip_surf, WHITE, check_rect, 2)
                    if self.debug_flags[flag_key]:
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+3, check_rect.y+10), (check_rect.x+8, check_rect.y+17), 3)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+8, check_rect.y+17), (check_rect.right-3, check_rect.y+3), 3)

                    txt = self.font.render(label, True, WHITE)
                    clip_surf.blit(txt, (check_rect.right + 10, item_rect.centery - txt.get_height()//2))
                else:
                    pygame.draw.line(clip_surf, (100, 100, 100), item_rect.topleft, item_rect.topright, 1)
                    all_true = all(self.debug_flags[k] for k, _ in debug_items)
                    toggle_label = "Deselect All" if all_true else "Select All"
                    t_txt = self.font.render(toggle_label, True, WHITE)
                    clip_surf.blit(t_txt, (item_rect.centerx - t_txt.get_width()//2, item_rect.centery - t_txt.get_height()//2))

            self.screen.blit(clip_surf, bg_rect.topleft)
            self._draw_dropdown_scrollbar(bg_rect, layout["visible_rows"], layout["total_items"], layout["scroll"])

        # Tool Buttons (Center Left)
        paint_color = GREEN if self.tool_mode == "PAINT" else GRAY
        dist_color = GREEN if self.tool_mode == "DISTANCE" else GRAY
        meeple_color = GREEN if self.tool_mode == "MEEPLE" else GRAY
        
        self._draw_button(self.btn_tool_paint, "Paint Tool", paint_color)
        self._draw_button(self.btn_tool_dist, "Dist Tool", dist_color)
        self._draw_button(self.btn_tool_meeple, "Meeple Tool", meeple_color)
        
        # Distance Config Dropdown
        if self.tool_mode == "DISTANCE":
            # Draw Config Button
            self._draw_button(self.btn_dist_config, "Allowed Colors", (200, 200, 220))
            
            if self.is_dist_config_open:
                layout = self._get_dropdown_layout("distance")
                bg_rect = layout["rect"]
                pygame.draw.rect(self.screen, BLACK, bg_rect)
                pygame.draw.rect(self.screen, BLACK, bg_rect, 2)
                clip_surf = pygame.Surface((bg_rect.width, bg_rect.height), pygame.SRCALPHA)
                mouse_pos = pygame.mouse.get_pos()
                hovered_index = None
                if bg_rect.collidepoint(mouse_pos):
                    hovered_index = layout["scroll"] + ((mouse_pos[1] - bg_rect.y) // layout["row_height"])

                visible_end = min(layout["scroll"] + layout["visible_rows"], layout["total_items"])
                for item_index in range(layout["scroll"], visible_end):
                    color = self.palette_colors[item_index]
                    item_y = (item_index - layout["scroll"]) * layout["row_height"]
                    item_rect = pygame.Rect(0, item_y, bg_rect.width, layout["row_height"])

                    if hovered_index == item_index:
                        pygame.draw.rect(clip_surf, (70, 70, 80), item_rect)

                    swatch_rect = pygame.Rect(item_rect.x + 10, item_rect.y + 5, 20, 20)
                    pygame.draw.rect(clip_surf, color, swatch_rect, border_radius=3)
                    pygame.draw.rect(clip_surf, WHITE if color == BLACK else BLACK, swatch_rect, 1, border_radius=3)

                    check_rect = pygame.Rect(item_rect.right - 30, item_rect.y + 5, 20, 20)
                    pygame.draw.rect(clip_surf, WHITE, check_rect, 2)
                    if color in self.dist_allowed_colors:
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+3, check_rect.y+10), (check_rect.x+8, check_rect.y+17), 3)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+8, check_rect.y+17), (check_rect.right-3, check_rect.y+3), 3)

                self.screen.blit(clip_surf, bg_rect.topleft)
                self._draw_dropdown_scrollbar(bg_rect, layout["visible_rows"], layout["total_items"], layout["scroll"])

        # Meeple Config Dropdown
        if self.tool_mode == "MEEPLE":
            # Draw Config Button showing current meeple fill
            self._draw_button(self.btn_meeple_config, "Meeple", (200, 200, 220))
            
            # Draw swatch on button
            swatch_rect = pygame.Rect(self.btn_meeple_config.right - 30, self.btn_meeple_config.y + 10, 20, 20)
            if self._is_image_fill(self.meeple_tool_fill):
                self._draw_image_swatch(swatch_rect, self.meeple_tool_fill)
            else:
                pygame.draw.rect(self.screen, self.meeple_tool_fill, swatch_rect, border_radius=3)
                pygame.draw.rect(self.screen, BLACK, swatch_rect, 1, border_radius=3)

            if self.is_meeple_config_open:
                layout = self._get_dropdown_layout("meeple")
                bg_rect = layout["rect"]
                pygame.draw.rect(self.screen, BLACK, bg_rect)
                pygame.draw.rect(self.screen, BLACK, bg_rect, 2)
                clip_surf = pygame.Surface((bg_rect.width, bg_rect.height), pygame.SRCALPHA)
                mouse_pos = pygame.mouse.get_pos()
                hovered_index = None
                if bg_rect.collidepoint(mouse_pos):
                    hovered_index = layout["scroll"] + ((mouse_pos[1] - bg_rect.y) // layout["row_height"])

                visible_end = min(layout["scroll"] + layout["visible_rows"], layout["total_items"])
                for item_index in range(layout["scroll"], visible_end):
                    fill = self.meeple_palette[item_index]
                    item_y = (item_index - layout["scroll"]) * layout["row_height"]
                    item_rect = pygame.Rect(0, item_y, bg_rect.width, layout["row_height"])

                    if hovered_index == item_index:
                        pygame.draw.rect(clip_surf, (70, 70, 80), item_rect)

                    swatch_rect = pygame.Rect(item_rect.x + 10, item_rect.y + 5, 20, 20)
                    if self._is_image_fill(fill):
                        source = self._source_images.get(fill)
                        if source is not None:
                            sw, sh = source.get_size()
                            min_dim = min(sw, sh)
                            crop_rect = pygame.Rect((sw - min_dim) // 2, (sh - min_dim) // 2, min_dim, min_dim)
                            cropped = source.subsurface(crop_rect)
                            scaled = pygame.transform.smoothscale(cropped, (swatch_rect.width, swatch_rect.height))
                            clip_surf.blit(scaled, swatch_rect.topleft)
                            pygame.draw.rect(clip_surf, WHITE, swatch_rect, 1, border_radius=3)
                        else:
                            pygame.draw.rect(clip_surf, GRAY, swatch_rect, border_radius=3)
                        label = IMAGE_FILLS[fill][2]
                        txt = self.font.render(label, True, WHITE)
                        clip_surf.blit(txt, (swatch_rect.right + 5, item_rect.centery - txt.get_height()//2))
                    else:
                        pygame.draw.rect(clip_surf, fill, swatch_rect, border_radius=3)
                        pygame.draw.rect(clip_surf, WHITE if fill == BLACK else BLACK, swatch_rect, 1, border_radius=3)

                    if fill == self.meeple_tool_fill:
                        check_rect = pygame.Rect(item_rect.right - 30, item_rect.y + 5, 20, 20)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+3, check_rect.y+10), (check_rect.x+8, check_rect.y+17), 3)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+8, check_rect.y+17), (check_rect.right-3, check_rect.y+3), 3)

                self.screen.blit(clip_surf, bg_rect.topleft)
                self._draw_dropdown_scrollbar(bg_rect, layout["visible_rows"], layout["total_items"], layout["scroll"])

        # Paint Config Dropdown
        if self.tool_mode == "PAINT":
            self._draw_button(self.btn_paint_config, "Paint Color", (200, 200, 220))
            
            # Draw swatch on button (image thumbnail or color)
            swatch_rect = pygame.Rect(self.btn_paint_config.right - 30, self.btn_paint_config.y + 10, 20, 20)
            if self._is_image_fill(self.selected_color):
                self._draw_image_swatch(swatch_rect, self.selected_color)
            else:
                pygame.draw.rect(self.screen, self.selected_color, swatch_rect, border_radius=3)
                pygame.draw.rect(self.screen, BLACK, swatch_rect, 1, border_radius=3)

            if self.is_paint_config_open:
                layout = self._get_dropdown_layout("paint")
                bg_rect = layout["rect"]
                pygame.draw.rect(self.screen, BLACK, bg_rect)
                pygame.draw.rect(self.screen, BLACK, bg_rect, 2)
                clip_surf = pygame.Surface((bg_rect.width, bg_rect.height), pygame.SRCALPHA)
                mouse_pos = pygame.mouse.get_pos()
                hovered_index = None
                if bg_rect.collidepoint(mouse_pos):
                    hovered_index = layout["scroll"] + ((mouse_pos[1] - bg_rect.y) // layout["row_height"])

                visible_end = min(layout["scroll"] + layout["visible_rows"], layout["total_items"])
                for item_index in range(layout["scroll"], visible_end):
                    fill = self.paint_palette[item_index]
                    item_y = (item_index - layout["scroll"]) * layout["row_height"]
                    item_rect = pygame.Rect(0, item_y, bg_rect.width, layout["row_height"])

                    if hovered_index == item_index:
                        pygame.draw.rect(clip_surf, (70, 70, 80), item_rect)

                    swatch_rect = pygame.Rect(item_rect.x + 10, item_rect.y + 5, 20, 20)
                    if self._is_image_fill(fill):
                        source = self._source_images.get(fill)
                        if source is not None:
                            sw, sh = source.get_size()
                            min_dim = min(sw, sh)
                            crop_rect = pygame.Rect((sw - min_dim) // 2, (sh - min_dim) // 2, min_dim, min_dim)
                            cropped = source.subsurface(crop_rect)
                            scaled = pygame.transform.smoothscale(cropped, (swatch_rect.width, swatch_rect.height))
                            clip_surf.blit(scaled, swatch_rect.topleft)
                            pygame.draw.rect(clip_surf, WHITE, swatch_rect, 1, border_radius=3)
                        else:
                            pygame.draw.rect(clip_surf, GRAY, swatch_rect, border_radius=3)
                        label = IMAGE_FILLS[fill][2]
                        txt = self.font.render(label, True, WHITE)
                        clip_surf.blit(txt, (swatch_rect.right + 5, item_rect.centery - txt.get_height()//2))
                    else:
                        pygame.draw.rect(clip_surf, fill, swatch_rect, border_radius=3)
                        pygame.draw.rect(clip_surf, WHITE if fill == BLACK else BLACK, swatch_rect, 1, border_radius=3)

                    if fill == self.selected_color:
                        check_rect = pygame.Rect(item_rect.right - 30, item_rect.y + 5, 20, 20)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+3, check_rect.y+10), (check_rect.x+8, check_rect.y+17), 3)
                        pygame.draw.line(clip_surf, GREEN, (check_rect.x+8, check_rect.y+17), (check_rect.right-3, check_rect.y+3), 3)

                self.screen.blit(clip_surf, bg_rect.topleft)
                self._draw_dropdown_scrollbar(bg_rect, layout["visible_rows"], layout["total_items"], layout["scroll"])

    def _draw_image_swatch(self, rect: pygame.Rect, image_key: str):
        source = self._source_images.get(image_key)
        if source is None:
            pygame.draw.rect(self.screen, GRAY, rect, border_radius=3)
            return
        sw, sh = source.get_size()
        min_dim = min(sw, sh)
        crop_rect = pygame.Rect((sw - min_dim) // 2, (sh - min_dim) // 2, min_dim, min_dim)
        cropped = source.subsurface(crop_rect)
        scaled = pygame.transform.smoothscale(cropped, (rect.width, rect.height))
        self.screen.blit(scaled, rect.topleft)
        pygame.draw.rect(self.screen, BLACK, rect, 1, border_radius=3)

    def _draw_button(self, rect, text, color):
        pygame.draw.rect(self.screen, color, rect, border_radius=8)
        pygame.draw.rect(self.screen, BLACK, rect, 2, border_radius=8)
        txt = self.font.render(text, True, BLACK)
        self.screen.blit(txt, (rect.centerx - txt.get_width()//2, rect.centery - txt.get_height()//2))

    # ── Solver Popup ──────────────────────────────────────────────────

    def _get_solver_popup_rect(self):
        w = 540
        h = min(560, self.screen_height - 60)
        return pygame.Rect((self.screen_width - w) // 2, (self.screen_height - h) // 2, w, h)

    def _get_color_display_name(self, color):
        if color in COLOR_TO_NAME:
            return COLOR_TO_NAME[color]
        if color in IMAGE_REP_COLORS:
            key = IMAGE_REP_COLORS[color]
            return IMAGE_FILLS[key][2]
        return f"RGB{color}"

    def _draw_solver_popup(self):
        overlay = pygame.Surface((self.screen_width, self.screen_height), pygame.SRCALPHA)
        overlay.fill((0, 0, 0, 128))
        self.screen.blit(overlay, (0, 0))

        popup = self._get_solver_popup_rect()
        pygame.draw.rect(self.screen, (40, 40, 50), popup, border_radius=6)
        pygame.draw.rect(self.screen, WHITE, popup, 2, border_radius=6)
        mx, my = pygame.mouse.get_pos()

        px, py = popup.x + 15, popup.y + 10

        # Header
        title = self.large_font.render("Solver Settings", True, WHITE)
        self.screen.blit(title, (px, py))
        close_rect = pygame.Rect(popup.right - 35, popup.y + 8, 26, 26)
        hover_close = close_rect.collidepoint(mx, my)
        pygame.draw.rect(self.screen, (180, 60, 60) if hover_close else (100, 50, 50), close_rect, border_radius=4)
        xt = self.font.render("X", True, WHITE)
        self.screen.blit(xt, (close_rect.centerx - xt.get_width() // 2, close_rect.centery - xt.get_height() // 2))
        py += 38

        pygame.draw.line(self.screen, (100, 100, 110), (px, py), (popup.right - 15, py))
        py += 8

        # Constraints header
        lbl = self.font.render("Constraints:", True, YELLOW)
        self.screen.blit(lbl, (px, py))

        add_rect = pygame.Rect(popup.right - 75, py - 2, 55, 22)
        hover_add = add_rect.collidepoint(mx, my)
        pygame.draw.rect(self.screen, (60, 120, 60) if hover_add else (50, 90, 50), add_rect, border_radius=4)
        at = self.font.render("+ Add", True, WHITE)
        self.screen.blit(at, (add_rect.centerx - at.get_width() // 2, add_rect.centery - at.get_height() // 2))
        py += 26

        # Constraint list area
        ROW_H = 40
        max_visible = 5
        area_h = max_visible * ROW_H
        constraint_area = pygame.Rect(px, py, popup.width - 30, area_h)
        clip_surf = pygame.Surface((constraint_area.width, constraint_area.height), pygame.SRCALPHA)

        vis_start = self.solver_scroll
        vis_end = min(vis_start + max_visible, len(self.solver_constraints))
        for vi, ci in enumerate(range(vis_start, vis_end)):
            c = self.solver_constraints[ci]
            ry = vi * ROW_H

            # Rank number
            rank_txt = self.font.render(f"#{ci+1}", True, WHITE)
            clip_surf.blit(rank_txt, (0, ry + 12))

            # Color swatch
            sw_rect = pygame.Rect(30, ry + 8, 24, 24)
            pygame.draw.rect(clip_surf, c["color"], sw_rect, border_radius=3)
            outline_c = (255, 255, 255) if c["color"] == BLACK else (0, 0, 0)
            pygame.draw.rect(clip_surf, outline_c, sw_rect, 1, border_radius=3)
            name_txt = self.font.render(self._get_color_display_name(c["color"]), True, WHITE)
            clip_surf.blit(name_txt, (58, ry + 12))

            # Size spinner
            sx = 155
            st = self.font.render("Sz:", True, (180, 180, 180))
            clip_surf.blit(st, (sx, ry + 12))
            sx += 22
            minus_sz = pygame.Rect(sx, ry + 8, 20, 24)
            pygame.draw.rect(clip_surf, (80, 80, 90), minus_sz, border_radius=3)
            mt = self.font.render("-", True, WHITE)
            clip_surf.blit(mt, (minus_sz.centerx - mt.get_width() // 2, minus_sz.centery - mt.get_height() // 2))
            sx += 22
            sv = self.font.render(str(c["group_size"]), True, WHITE)
            clip_surf.blit(sv, (sx + 4, ry + 12))
            sx += 22
            plus_sz = pygame.Rect(sx, ry + 8, 20, 24)
            pygame.draw.rect(clip_surf, (80, 80, 90), plus_sz, border_radius=3)
            pt = self.font.render("+", True, WHITE)
            clip_surf.blit(pt, (plus_sz.centerx - pt.get_width() // 2, plus_sz.centery - pt.get_height() // 2))

            # Count spinner
            cx_off = 275
            ct_label = self.font.render("Ct:", True, (180, 180, 180))
            clip_surf.blit(ct_label, (cx_off, ry + 12))
            cx_off += 22
            minus_ct = pygame.Rect(cx_off, ry + 8, 20, 24)
            pygame.draw.rect(clip_surf, (80, 80, 90), minus_ct, border_radius=3)
            mct = self.font.render("-", True, WHITE)
            clip_surf.blit(mct, (minus_ct.centerx - mct.get_width() // 2, minus_ct.centery - mct.get_height() // 2))
            cx_off += 22
            cv = self.font.render(str(c["target_count"]), True, WHITE)
            clip_surf.blit(cv, (cx_off + 2, ry + 12))
            cx_off += 28
            plus_ct = pygame.Rect(cx_off, ry + 8, 20, 24)
            pygame.draw.rect(clip_surf, (80, 80, 90), plus_ct, border_radius=3)
            pct = self.font.render("+", True, WHITE)
            clip_surf.blit(pct, (plus_ct.centerx - pct.get_width() // 2, plus_ct.centery - pct.get_height() // 2))

            # Up/Down/Delete
            bx = 380
            if ci > 0:
                up_r = pygame.Rect(bx, ry + 8, 22, 24)
                pygame.draw.rect(clip_surf, (70, 70, 100), up_r, border_radius=3)
                ut = self.font.render("^", True, WHITE)
                clip_surf.blit(ut, (up_r.centerx - ut.get_width() // 2, up_r.centery - ut.get_height() // 2))
            bx += 24
            if ci < len(self.solver_constraints) - 1:
                dn_r = pygame.Rect(bx, ry + 8, 22, 24)
                pygame.draw.rect(clip_surf, (70, 70, 100), dn_r, border_radius=3)
                dt_txt = self.font.render("v", True, WHITE)
                clip_surf.blit(dt_txt, (dn_r.centerx - dt_txt.get_width() // 2, dn_r.centery - dt_txt.get_height() // 2))
            bx += 24
            del_r = pygame.Rect(bx, ry + 8, 22, 24)
            pygame.draw.rect(clip_surf, (120, 50, 50), del_r, border_radius=3)
            dx = self.font.render("x", True, WHITE)
            clip_surf.blit(dx, (del_r.centerx - dx.get_width() // 2, del_r.centery - dx.get_height() // 2))

        self.screen.blit(clip_surf, constraint_area.topleft)

        # Scroll indicator
        if len(self.solver_constraints) > max_visible:
            bar_x = constraint_area.right + 2
            bar_h = constraint_area.height
            total = len(self.solver_constraints)
            thumb_h = max(20, int(bar_h * max_visible / total))
            thumb_y = constraint_area.y + int((bar_h - thumb_h) * self.solver_scroll / max(1, total - max_visible))
            pygame.draw.rect(self.screen, (60, 60, 70), (bar_x, constraint_area.y, 6, bar_h), border_radius=3)
            pygame.draw.rect(self.screen, (140, 140, 160), (bar_x, thumb_y, 6, thumb_h), border_radius=3)

        py += area_h + 8
        pygame.draw.line(self.screen, (100, 100, 110), (px, py), (popup.right - 15, py))
        py += 8

        # Settings section
        lbl2 = self.font.render("Settings:", True, YELLOW)
        self.screen.blit(lbl2, (px, py))
        py += 22

        # Max Time spinner
        self._draw_popup_spinner(px, py, "Max Time (s):", self.solver_config["max_time"], mx, my)
        py += 28

        # Samples spinner
        self._draw_popup_spinner(px, py, "Shuffle Samples:", self.solver_config["samples"], mx, my)
        py += 28

        # Preserve checkbox
        pres_lbl = self.font.render("Preserve Painted Tiles:", True, WHITE)
        self.screen.blit(pres_lbl, (px, py + 2))
        chk = pygame.Rect(px + 170, py, 20, 20)
        pygame.draw.rect(self.screen, WHITE, chk, 2)
        if self.solver_config["preserve"]:
            pygame.draw.line(self.screen, GREEN, (chk.x + 3, chk.y + 10), (chk.x + 8, chk.y + 17), 3)
            pygame.draw.line(self.screen, GREEN, (chk.x + 8, chk.y + 17), (chk.right - 3, chk.y + 3), 3)
        py += 28

        # Maximize White checkbox
        mw_lbl = self.font.render("Maximize White Tiles:", True, WHITE)
        self.screen.blit(mw_lbl, (px, py + 2))
        mw_chk = pygame.Rect(px + 170, py, 20, 20)
        pygame.draw.rect(self.screen, WHITE, mw_chk, 2)
        if self.solver_config["maximize_white"]:
            pygame.draw.line(self.screen, GREEN, (mw_chk.x + 3, mw_chk.y + 10), (mw_chk.x + 8, mw_chk.y + 17), 3)
            pygame.draw.line(self.screen, GREEN, (mw_chk.x + 8, mw_chk.y + 17), (mw_chk.right - 3, mw_chk.y + 3), 3)
        py += 28

        # Metric toggle
        met_lbl = self.font.render("Robustness Metric:", True, WHITE)
        self.screen.blit(met_lbl, (px, py + 2))
        met_btn = pygame.Rect(px + 145, py - 1, 90, 22)
        hover_met = met_btn.collidepoint(mx, my)
        met_col = (80, 80, 120) if hover_met else (60, 60, 80)
        pygame.draw.rect(self.screen, met_col, met_btn, border_radius=4)
        pygame.draw.rect(self.screen, WHITE, met_btn, 1, border_radius=4)
        met_text = "Average" if self.solver_config["metric"] == "average" else "Worst Case"
        mtxt = self.font.render(met_text, True, WHITE)
        self.screen.blit(mtxt, (met_btn.centerx - mtxt.get_width() // 2, met_btn.centery - mtxt.get_height() // 2))
        py += 32

        pygame.draw.line(self.screen, (100, 100, 110), (px, py), (popup.right - 15, py))
        py += 10

        # Submit button
        sub_w, sub_h = 120, 34
        sub_rect = pygame.Rect(popup.centerx - sub_w // 2, py, sub_w, sub_h)
        if self.solver_running:
            pygame.draw.rect(self.screen, (100, 100, 40), sub_rect, border_radius=6)
            stx = self.font.render("Running...", True, BLACK)
        else:
            hover_sub = sub_rect.collidepoint(mx, my)
            pygame.draw.rect(self.screen, (80, 180, 80) if hover_sub else (60, 140, 60), sub_rect, border_radius=6)
            stx = self.font.render("Submit", True, BLACK)
        self.screen.blit(stx, (sub_rect.centerx - stx.get_width() // 2, sub_rect.centery - stx.get_height() // 2))

        # Color dropdown overlay (drawn last, on top)
        if 0 <= self.solver_color_dd_idx < len(self.solver_constraints):
            dd_ci = self.solver_color_dd_idx
            vis_row = dd_ci - self.solver_scroll
            if 0 <= vis_row < max_visible:
                dd_x = constraint_area.x + 30
                dd_y = constraint_area.y + vis_row * ROW_H + 32
                dd_w = 120
                dd_h = len(self.solver_color_options) * 26
                if dd_y + dd_h > popup.bottom - 10:
                    dd_y = constraint_area.y + vis_row * ROW_H + 8 - dd_h
                bg_dd = pygame.Rect(dd_x, dd_y, dd_w, dd_h)
                pygame.draw.rect(self.screen, (30, 30, 40), bg_dd)
                pygame.draw.rect(self.screen, WHITE, bg_dd, 1)
                for di, dcol in enumerate(self.solver_color_options):
                    item_r = pygame.Rect(dd_x, dd_y + di * 26, dd_w, 26)
                    if item_r.collidepoint(mx, my):
                        pygame.draw.rect(self.screen, (70, 70, 80), item_r)
                    sw_r = pygame.Rect(item_r.x + 5, item_r.y + 3, 18, 18)
                    pygame.draw.rect(self.screen, dcol, sw_r, border_radius=2)
                    ol = (255, 255, 255) if dcol == BLACK else (0, 0, 0)
                    pygame.draw.rect(self.screen, ol, sw_r, 1, border_radius=2)
                    dn = self.font.render(self._get_color_display_name(dcol), True, WHITE)
                    self.screen.blit(dn, (sw_r.right + 4, item_r.centery - dn.get_height() // 2))

    def _draw_popup_spinner(self, x, y, label, value, mx, my):
        lbl = self.font.render(label, True, WHITE)
        self.screen.blit(lbl, (x, y + 2))
        sx = x + 145
        minus_r = pygame.Rect(sx, y, 20, 20)
        hover_m = minus_r.collidepoint(mx, my)
        pygame.draw.rect(self.screen, (100, 70, 70) if hover_m else (80, 80, 90), minus_r, border_radius=3)
        mt = self.font.render("-", True, WHITE)
        self.screen.blit(mt, (minus_r.centerx - mt.get_width() // 2, minus_r.centery - mt.get_height() // 2))
        vt = self.font.render(str(value), True, WHITE)
        self.screen.blit(vt, (sx + 25, y + 2))
        plus_r = pygame.Rect(sx + 55, y, 20, 20)
        hover_p = plus_r.collidepoint(mx, my)
        pygame.draw.rect(self.screen, (70, 100, 70) if hover_p else (80, 80, 90), plus_r, border_radius=3)
        pt = self.font.render("+", True, WHITE)
        self.screen.blit(pt, (plus_r.centerx - pt.get_width() // 2, plus_r.centery - pt.get_height() // 2))

    def _handle_solver_popup_click(self, pos):
        x, y = pos
        popup = self._get_solver_popup_rect()

        # Color dropdown (check first - drawn on top)
        if 0 <= self.solver_color_dd_idx < len(self.solver_constraints):
            dd_ci = self.solver_color_dd_idx
            ROW_H = 40
            max_visible = 5
            constraint_area_y = popup.y + 10 + 38 + 8 + 26
            vis_row = dd_ci - self.solver_scroll
            if 0 <= vis_row < max_visible:
                dd_x = popup.x + 15 + 30
                dd_y = constraint_area_y + vis_row * ROW_H + 32
                dd_w = 120
                dd_h = len(self.solver_color_options) * 26
                if dd_y + dd_h > popup.bottom - 10:
                    dd_y = constraint_area_y + vis_row * ROW_H + 8 - dd_h
                dd_rect = pygame.Rect(dd_x, dd_y, dd_w, dd_h)
                if dd_rect.collidepoint(x, y):
                    idx = (y - dd_y) // 26
                    if 0 <= idx < len(self.solver_color_options):
                        self.solver_constraints[dd_ci]["color"] = self.solver_color_options[idx]
                    self.solver_color_dd_idx = -1
                    return
            self.solver_color_dd_idx = -1
            return

        if not popup.collidepoint(x, y):
            if not self.solver_running:
                self.is_solver_open = False
            return

        px = popup.x + 15
        cur_y = popup.y + 10

        # Close button
        close_rect = pygame.Rect(popup.right - 35, popup.y + 8, 26, 26)
        if close_rect.collidepoint(x, y):
            if self.solver_running and self.solver_instance:
                self.solver_instance.cancel()
                self.solver_running = False
                self.show_toast("Solver cancelled")
            self.is_solver_open = False
            self.solver_color_dd_idx = -1
            return

        cur_y += 38 + 8

        # Add button
        add_rect = pygame.Rect(popup.right - 75, cur_y - 2, 55, 22)
        if add_rect.collidepoint(x, y) and not self.solver_running:
            default_color = self.solver_color_options[0] if self.solver_color_options else RED
            self.solver_constraints.append({"color": default_color, "group_size": 1, "target_count": 1})
            return
        cur_y += 26

        # Constraint list area
        ROW_H = 40
        max_visible = 5
        area_h = max_visible * ROW_H
        constraint_area = pygame.Rect(px, cur_y, popup.width - 30, area_h)

        if constraint_area.collidepoint(x, y) and not self.solver_running:
            rel_x = x - constraint_area.x
            rel_y = y - constraint_area.y
            row = rel_y // ROW_H
            ci = self.solver_scroll + row
            if 0 <= ci < len(self.solver_constraints):
                c = self.solver_constraints[ci]
                ry_base = row * ROW_H

                # Color swatch
                if 30 <= rel_x <= 120 and ry_base + 8 <= rel_y <= ry_base + 32:
                    self.solver_color_dd_idx = ci
                    return

                # Size minus
                if 177 <= rel_x <= 197 and ry_base + 8 <= rel_y <= ry_base + 32:
                    c["group_size"] = max(1, c["group_size"] - 1)
                    return
                # Size plus
                if 221 <= rel_x <= 241 and ry_base + 8 <= rel_y <= ry_base + 32:
                    c["group_size"] += 1
                    return

                # Count minus
                if 297 <= rel_x <= 317 and ry_base + 8 <= rel_y <= ry_base + 32:
                    c["target_count"] = max(0, c["target_count"] - 1)
                    return
                # Count plus
                if 347 <= rel_x <= 367 and ry_base + 8 <= rel_y <= ry_base + 32:
                    c["target_count"] += 1
                    return

                # Up
                if 380 <= rel_x <= 402 and ry_base + 8 <= rel_y <= ry_base + 32 and ci > 0:
                    self.solver_constraints[ci], self.solver_constraints[ci - 1] = \
                        self.solver_constraints[ci - 1], self.solver_constraints[ci]
                    return
                # Down
                if 404 <= rel_x <= 426 and ry_base + 8 <= rel_y <= ry_base + 32 and ci < len(self.solver_constraints) - 1:
                    self.solver_constraints[ci], self.solver_constraints[ci + 1] = \
                        self.solver_constraints[ci + 1], self.solver_constraints[ci]
                    return
                # Delete
                if 428 <= rel_x <= 450 and ry_base + 8 <= rel_y <= ry_base + 32:
                    self.solver_constraints.pop(ci)
                    self.solver_scroll = min(self.solver_scroll, max(0, len(self.solver_constraints) - max_visible))
                    return
            return

        cur_y += area_h + 8 + 8 + 22

        # Settings spinners
        spinner_sx = px + 145
        # Max Time
        if pygame.Rect(spinner_sx, cur_y, 20, 20).collidepoint(x, y) and not self.solver_running:
            self.solver_config["max_time"] = max(1, self.solver_config["max_time"] - 5)
            return
        if pygame.Rect(spinner_sx + 55, cur_y, 20, 20).collidepoint(x, y) and not self.solver_running:
            self.solver_config["max_time"] += 5
            return
        cur_y += 28

        # Samples
        if pygame.Rect(spinner_sx, cur_y, 20, 20).collidepoint(x, y) and not self.solver_running:
            self.solver_config["samples"] = max(1, self.solver_config["samples"] - 10)
            return
        if pygame.Rect(spinner_sx + 55, cur_y, 20, 20).collidepoint(x, y) and not self.solver_running:
            self.solver_config["samples"] += 10
            return
        cur_y += 28

        # Preserve checkbox
        chk = pygame.Rect(px + 170, cur_y, 20, 20)
        if chk.collidepoint(x, y) and not self.solver_running:
            self.solver_config["preserve"] = not self.solver_config["preserve"]
            return
        cur_y += 28

        # Maximize White checkbox
        mw_chk = pygame.Rect(px + 170, cur_y, 20, 20)
        if mw_chk.collidepoint(x, y) and not self.solver_running:
            self.solver_config["maximize_white"] = not self.solver_config["maximize_white"]
            return
        cur_y += 28

        # Metric toggle
        met_btn = pygame.Rect(px + 145, cur_y - 1, 90, 22)
        if met_btn.collidepoint(x, y) and not self.solver_running:
            self.solver_config["metric"] = "worst_case" if self.solver_config["metric"] == "average" else "average"
            return
        cur_y += 32 + 10

        # Submit
        sub_w, sub_h = 120, 34
        sub_rect = pygame.Rect(popup.centerx - sub_w // 2, cur_y, sub_w, sub_h)
        if sub_rect.collidepoint(x, y) and not self.solver_running:
            self._start_solver()
            return

    def _start_solver(self):
        if not self.solver_constraints:
            self.show_toast("Add at least one constraint")
            return

        self.save_state()
        sector_data = [s.to_dict() for s in self.board.sectors]

        constraints = []
        for i, c in enumerate(self.solver_constraints):
            constraints.append({
                "color": c["color"],
                "group_size": c["group_size"],
                "target_count": c["target_count"],
                "priority": i,
            })

        config = {
            "max_time": self.solver_config["max_time"],
            "samples": self.solver_config["samples"],
            "preserve": self.solver_config["preserve"],
            "metric": self.solver_config["metric"],
            "maximize_white": self.solver_config["maximize_white"],
        }

        self._solver_queue = queue_mod.Queue()
        self.solver_instance = TileSolver(sector_data, constraints, config,
                                          progress_callback=lambda msg: self._solver_queue.put(("log", msg)))
        self.solver_running = True
        self._solver_result = None

        def run_solver():
            result = self.solver_instance.solve()
            self._solver_queue.put(("done", result))

        self.solver_thread = threading.Thread(target=run_solver, daemon=True)
        self.solver_thread.start()
        self.show_toast("Solver started...")

    def _check_solver_status(self):
        try:
            while True:
                kind, payload = self._solver_queue.get_nowait()
                if kind == "log":
                    self.show_toast(payload, 0.5)
                elif kind == "done":
                    self.solver_running = False
                    if payload is not None:
                        self.board.sectors = [Sector.from_dict(sd) for sd in payload]
                        self.show_toast("Solver complete! Result applied.", 3.0)
                    else:
                        self.show_toast("Solver did not produce a result.", 2.0)
        except Exception:
            pass

    def export_sectors(self):
        """Export each sector as a PNG image to the exports/ directory."""
        if not os.path.exists("exports"):
            os.makedirs("exports")
            
        # Configuration for export - High Resolution
        EXPORT_SCALE = 10 
        EXPORT_RADIUS = HEX_RADIUS * EXPORT_SCALE
        
        # Calculate surface size
        # Sector radius 2 hexes. Max width ~5 hexes.
        # Safe buffer: 20 * Radius should be plenty covering center + 2 hexes + margin
        surface_dim = int(20 * EXPORT_RADIUS)
        surface_size = (surface_dim, surface_dim)
        center_x, center_y = surface_size[0] // 2, surface_size[1] // 2
        
        count = 0
        for sector in self.board.sectors:
            # Create large temporary surface with alpha channel
            temp_surf = pygame.Surface(surface_size, pygame.SRCALPHA)
            
            # Draw tiles
            for local_coord, tile in sector.tiles.items():
                # hex_to_pixel returns (x, y) relative to (0,0)
                px, py = hex_to_pixel(local_coord, EXPORT_RADIUS)
                
                # Shift to center of surface
                draw_x = center_x + px
                draw_y = center_y + py
                
                # Calculate polygon points
                points = []
                for i in range(6):
                    angle_deg = 60 * i - 30 
                    angle_rad = math.radians(angle_deg)
                    vx = draw_x + EXPORT_RADIUS * math.cos(angle_rad)
                    vy = draw_y + EXPORT_RADIUS * math.sin(angle_rad)
                    points.append((vx, vy))
                
                # Draw tile (image or color)
                if tile.image:
                    hex_img = self._get_hex_image(tile.image, EXPORT_RADIUS)
                    if hex_img:
                        temp_surf.blit(hex_img, (draw_x - hex_img.get_width() / 2,
                                                  draw_y - hex_img.get_height() / 2))
                    else:
                        pygame.draw.polygon(temp_surf, tile.color, points)
                else:
                    pygame.draw.polygon(temp_surf, tile.color, points)
                outline_width = int(2 * EXPORT_SCALE)
                pygame.draw.polygon(temp_surf, BLACK, points, outline_width) 
                
                # Draw meeple if exists
                if tile.meeple_image:
                    hex_img = self._get_hex_image(tile.meeple_image, EXPORT_RADIUS, preserve_alpha=True)
                    if hex_img:
                        temp_surf.blit(hex_img, (draw_x - hex_img.get_width() / 2,
                                                 draw_y - hex_img.get_height() / 2))
                        pygame.draw.polygon(temp_surf, BLACK, points, outline_width)
                elif tile.meeple_color:
                     # Scale meeple
                     radius_body = int(6 * EXPORT_SCALE)
                     radius_head = int(4 * EXPORT_SCALE)
                     offset_body_y = int(2 * EXPORT_SCALE)
                     offset_head_y = int(-5 * EXPORT_SCALE)
                     meeple_outline = max(1, int(1 * EXPORT_SCALE))

                     # Body
                     pygame.draw.circle(temp_surf, tile.meeple_color, (int(draw_x), int(draw_y + offset_body_y)), radius_body)
                     pygame.draw.circle(temp_surf, BLACK, (int(draw_x), int(draw_y + offset_body_y)), radius_body, meeple_outline)
                     
                     # Head
                     pygame.draw.circle(temp_surf, tile.meeple_color, (int(draw_x), int(draw_y + offset_head_y)), radius_head)
                     pygame.draw.circle(temp_surf, BLACK, (int(draw_x), int(draw_y + offset_head_y)), radius_head, meeple_outline)

            # Trim to content (non-transparent pixels)
            bounding_rect = temp_surf.get_bounding_rect()
            
            # Add a small padding if possible, or just exact trim
            # Let's add a small padding of 1-2 scaled pixels just in case, but get_bounding_rect is usually exact.
            # Just exact trim is requested "trimmed to non-transparent pixels"
            if bounding_rect.width > 0 and bounding_rect.height > 0:
                trimmed_surf = temp_surf.subsurface(bounding_rect)
                
                # Save
                filename = os.path.join("exports", f"sector_{sector.sector_id}.png")
                pygame.image.save(trimmed_surf, filename)
                count += 1
            
        self.show_toast(f"Exported {count} sectors (High Res) to /exports")

    def _plot_stats(self, results):
        # 1. Aggregate results
        # Collect all unique (color, size) keys
        all_keys = set()
        for res in results:
            all_keys.update(res.keys())
        
        # Compute mean and std
        stats = {}
        for key in all_keys:
            counts = [res.get(key, 0) for res in results]
            mean = np.mean(counts)
            std = np.std(counts)
            if mean > 0:
                stats[key] = (mean, std)
        
        # 2. Prepare Plot
        # Filter stats based on selected colors
        filtered_stats = {k: v for k, v in stats.items() if k[0] in self.stats_selected_colors}
        
        colors = sorted(list(set(k[0] for k in filtered_stats.keys())))
        sizes = sorted(list(set(k[1] for k in filtered_stats.keys())))
        
        if not colors:
            print("No data to plot")
            return

        plt.figure(figsize=(10, 6))
        
        width = 0.8 / len(colors)
        
        for i, color in enumerate(colors):
            x_vals = []
            y_vals = []
            y_errs = []
            
            for size in sizes:
                key = (color, size)
                if key in stats:
                    mean, std = stats[key]
                    # Offset bars
                    x_pos = size + (i - len(colors)/2 + 0.5) * width
                    x_vals.append(x_pos)
                    y_vals.append(mean)
                    y_errs.append(std)
            
            if x_vals:
                # Color conversion (0-255 to 0-1)
                c_norm = tuple(v/255.0 for v in color)
                # Check for "White" or "Black" to add border or make visible?
                # Matplotlib background is white, so white bars are invisible without edge
                edge_color = 'black' if color == (255, 255, 255) else None
                
                color_map = {
                    WHITE: "White",
                    BLACK: "Black",
                    RED: "Red",
                    GREEN: "Green",
                    BLUE: "Blue",
                    YELLOW: "Yellow",
                    CYAN: "Cyan",
                    MAGENTA: "Magenta",
                    GRAY: "Gray"
                }
                for _k, (_fn, _rc, _dn) in IMAGE_FILLS.items():
                    color_map[_rc] = _dn
                label = color_map.get(color, f"RGB{color}")
                
                bars = plt.bar(x_vals, y_vals, yerr=y_errs, width=width, 
                        color=c_norm, edgecolor=edge_color, capsize=0, label=label,
                        error_kw=dict(alpha=0.2))
                
                # Add text annotations
                for bar, val in zip(bars, y_vals):
                    plt.text(bar.get_x() + bar.get_width()/2, bar.get_height() + 0.01, 
                             f'{val:.1f}', ha='center', va='bottom', fontsize=8)

        plt.xlabel("Group Size")
        plt.ylabel("Frequency")
        plt.title("Color Group Size Distribution (1000 runs)")
        plt.xticks(sizes) # Ensure all integer sizes are shown
        plt.legend()
        # plt.grid(axis='y', alpha=0.3) # Grid disabled
        plt.tight_layout()
        plt.savefig("color_group_distribution.png")
        plt.close()

if __name__ == "__main__":
    game = Game()
    game.run()
