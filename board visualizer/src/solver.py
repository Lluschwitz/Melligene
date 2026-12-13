import math
import random
import time
import threading
from collections import defaultdict
from typing import List, Dict, Tuple, Optional, Callable

from .hex_math import HexCoord, generate_flower_pattern, distance
from .constants import WHITE, COLOR_NAMES, COLOR_TO_NAME, IMAGE_REP_COLORS

INNER_SECTOR_IDS = frozenset({4, 5, 8, 9, 10, 13, 14})
_BASIS_Q = (5, -2)
_BASIS_R = (2, 3)

_ALL_LOCAL = generate_flower_pattern(2)
_CENTER = HexCoord(0, 0)
BOUNDARY_COORDS = frozenset(c for c in _ALL_LOCAL if distance(c, _CENTER) == 2)


class UnionFind:
    __slots__ = ('parent', 'rank', 'size')

    def __init__(self, n: int, sizes: List[int]):
        self.parent = list(range(n))
        self.rank = [0] * n
        self.size = list(sizes)

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int):
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1


class TileSolver:
    def __init__(self, sector_data: List[dict], constraints: list,
                 config: dict, progress_callback: Optional[Callable[[str], None]] = None):
        """
        sector_data: list of dicts from Sector.to_dict()
        constraints: list of dicts with keys: color, group_size, target_count, priority
        config: dict with keys: max_time, samples, preserve, metric
        """
        self.config = config
        self.progress = progress_callback or (lambda msg: None)
        self._cancelled = threading.Event()
        self._original_sector_data = [dict(sd) for sd in sector_data]

        self.constraints = sorted(constraints, key=lambda c: c["priority"])

        self.sector_colors: Dict[int, Dict[HexCoord, Tuple]] = {}
        self.sector_images: Dict[int, Dict[HexCoord, Optional[str]]] = {}
        self.original_colors: Dict[int, Dict[HexCoord, Tuple]] = {}
        self.sector_ids: List[int] = []

        for sd in sector_data:
            sid = sd["id"]
            self.sector_ids.append(sid)
            self.sector_colors[sid] = {}
            self.sector_images[sid] = {}
            self.original_colors[sid] = {}
            for td in sd["tiles"]:
                coord = HexCoord(td["q"], td["r"])
                if "color_name" in td and td["color_name"] in COLOR_NAMES:
                    color = COLOR_NAMES[td["color_name"]]
                else:
                    color = tuple(td["color"])
                image = td.get("image", None)
                self.sector_colors[sid][coord] = color
                self.sector_images[sid][coord] = image
                self.original_colors[sid][coord] = color

        self.available_colors = list({c["color"] for c in self.constraints} | {WHITE})

        self.mutable_tiles: List[Tuple[int, HexCoord]] = []
        if config.get("preserve", False):
            for sid in self.sector_ids:
                for coord, color in self.original_colors[sid].items():
                    if color == WHITE:
                        self.mutable_tiles.append((sid, coord))
        else:
            for sid in self.sector_ids:
                for coord in self.sector_colors[sid]:
                    self.mutable_tiles.append((sid, coord))

        max_prio = max((c["priority"] for c in self.constraints), default=0)
        self._weights = [2.0 ** (max_prio - c["priority"] + 1) for c in self.constraints]

        self._maximize_white = config.get("maximize_white", False)
        self._white_weight = 0.01

        self._sector_comp_cache: Dict[int, Tuple[List[Tuple], Dict[HexCoord, int]]] = {}
        self._shuffles: List[Dict[int, Tuple[HexCoord, int]]] = []
        self._shuffle_adj: List[List[Tuple[int, HexCoord, int, HexCoord]]] = []

    def cancel(self):
        self._cancelled.set()

    def solve(self) -> Optional[List[dict]]:
        if not self.mutable_tiles:
            self.progress("No mutable tiles available.")
            return self._export_result()
        if not self.constraints:
            self.progress("No constraints defined.")
            return self._export_result()

        self.progress("Generating shuffle configurations...")
        self._pregenerate_shuffles()
        if self._cancelled.is_set():
            return None

        self.progress("Computing initial sector components...")
        for sid in self.sector_ids:
            self._compute_sector_components(sid)

        best_score = self._evaluate_full()
        current_score = best_score
        best_state = self._snapshot()
        self.progress(f"Initial penalty: {best_score:.4f}")

        if best_score == 0.0:
            self.progress("Constraints already satisfied!")
            return self._export_result()

        t_start = max(best_score * 0.5, 1.0)
        t_end = 1e-6
        temp = t_start
        max_time = self.config.get("max_time", 30)
        start_time = time.time()
        steps = 0
        no_improve = 0
        last_report = start_time
        alpha = 0.99999

        while True:
            if self._cancelled.is_set():
                self.progress("Solver cancelled.")
                return None

            elapsed = time.time() - start_time
            if elapsed >= max_time:
                break

            if steps == 200 and elapsed > 0:
                rate = steps / elapsed
                remaining = max_time - elapsed
                est_steps = max(int(rate * remaining), 1000)
                alpha = (t_end / max(temp, 1e-12)) ** (1.0 / est_steps)

            sid, coord = random.choice(self.mutable_tiles)
            old_color = self.sector_colors[sid][coord]
            new_color = random.choice(self.available_colors)
            if new_color == old_color:
                steps += 1
                continue

            old_cache = self._sector_comp_cache[sid]
            self.sector_colors[sid][coord] = new_color
            self._compute_sector_components(sid)

            new_score = self._evaluate_full()
            delta = new_score - current_score

            if delta <= 0 or (temp > 0 and random.random() < math.exp(-delta / max(temp, 1e-30))):
                current_score = new_score
                if new_score < best_score:
                    best_score = new_score
                    best_state = self._snapshot()
                    no_improve = 0
                else:
                    no_improve += 1
            else:
                self.sector_colors[sid][coord] = old_color
                self._sector_comp_cache[sid] = old_cache
                no_improve += 1

            temp *= alpha
            steps += 1

            if no_improve > 5000:
                temp = t_start * 0.5
                no_improve = 0

            now = time.time()
            if now - last_report >= 1.0:
                self.progress(
                    f"Step {steps} | Penalty: {current_score:.2f} | "
                    f"Best: {best_score:.2f} | T: {temp:.4f} | "
                    f"{elapsed:.1f}s / {max_time}s"
                )
                last_report = now
                if best_score == 0.0:
                    break

        self._restore(best_state)
        for sid in self.sector_ids:
            self._compute_sector_components(sid)

        final = self._evaluate_full()
        self.progress(f"Done: penalty={final:.4f}, steps={steps}, "
                      f"time={time.time()-start_time:.1f}s")
        return self._export_result()

    def _pregenerate_shuffles(self):
        inner_positions = generate_flower_pattern(1)
        all_positions = generate_flower_pattern(2)
        outer_positions = [p for p in all_positions if p not in inner_positions]

        inner_ids = [sid for sid in self.sector_ids if sid in INNER_SECTOR_IDS]
        outer_ids = [sid for sid in self.sector_ids if sid not in INNER_SECTOR_IDS]

        n_samples = self.config.get("samples", 100)
        for _ in range(n_samples):
            if self._cancelled.is_set():
                return
            cfg = {}
            ip = list(inner_positions)
            op = list(outer_positions)
            random.shuffle(ip)
            random.shuffle(op)
            for j, sid in enumerate(inner_ids):
                cfg[sid] = (ip[j], random.randint(0, 5))
            for j, sid in enumerate(outer_ids):
                cfg[sid] = (op[j], random.randint(0, 5))

            self._shuffles.append(cfg)
            self._shuffle_adj.append(self._compute_adjacencies(cfg))

    def _compute_adjacencies(self, cfg):
        boundary_global = {}
        for sid, (macro, rot) in cfg.items():
            cq = macro.q * _BASIS_Q[0] + macro.r * _BASIS_R[0]
            cr = macro.q * _BASIS_Q[1] + macro.r * _BASIS_R[1]
            center = HexCoord(cq, cr)
            for lc in BOUNDARY_COORDS:
                gpos = center + lc.rotate_60(rot)
                boundary_global[gpos] = (sid, lc)

        result = []
        seen = set()
        for gpos, (sa, la) in boundary_global.items():
            for nb in gpos.neighbors():
                entry = boundary_global.get(nb)
                if entry is None:
                    continue
                sb, lb = entry
                if sa == sb:
                    continue
                if sa < sb:
                    key = (sa, la.q, la.r, sb, lb.q, lb.r)
                else:
                    key = (sb, lb.q, lb.r, sa, la.q, la.r)
                if key not in seen:
                    seen.add(key)
                    result.append((sa, la, sb, lb))
        return result

    def _compute_sector_components(self, sid):
        colors = self.sector_colors[sid]
        visited = set()
        components = []
        coord_to_comp = {}

        for coord in colors:
            if coord in visited:
                continue
            color = colors[coord]
            group = []
            stack = [coord]
            visited.add(coord)
            while stack:
                cur = stack.pop()
                group.append(cur)
                for nb in cur.neighbors():
                    if nb in colors and nb not in visited and colors[nb] == color:
                        visited.add(nb)
                        stack.append(nb)
            idx = len(components)
            for c in group:
                coord_to_comp[c] = idx
            components.append((color, len(group)))

        self._sector_comp_cache[sid] = (components, coord_to_comp)

    def _evaluate_full(self) -> float:
        all_comp = []
        comp_map = {}
        for sid in self.sector_ids:
            components, c2c = self._sector_comp_cache[sid]
            for li, (color, sz) in enumerate(components):
                gi = len(all_comp)
                comp_map[(sid, li)] = gi
                all_comp.append((color, sz))

        n = len(all_comp)
        if n == 0:
            return 0.0

        sizes_template = [sz for (_c, sz) in all_comp]
        metric = self.config.get("metric", "average")

        if metric == "worst_case":
            score = 0.0
            for si in range(len(self._shuffles)):
                dist = self._eval_shuffle(si, all_comp, comp_map, n, sizes_template)
                p = self._penalty(dist)
                if p > score:
                    score = p
        else:
            total = 0.0
            ns = len(self._shuffles)
            if ns == 0:
                return 0.0
            for si in range(ns):
                dist = self._eval_shuffle(si, all_comp, comp_map, n, sizes_template)
                total += self._penalty(dist)
            score = total / ns

        if self._maximize_white and self.mutable_tiles:
            non_white = sum(1 for sid, coord in self.mutable_tiles
                           if self.sector_colors[sid][coord] != WHITE)
            score += self._white_weight * non_white

        return score

    def _eval_shuffle(self, si, all_comp, comp_map, n, sizes_template):
        adjs = self._shuffle_adj[si]
        uf = UnionFind(n, sizes_template)

        for sa, la, sb, lb in adjs:
            ca = self.sector_colors[sa][la]
            cb = self.sector_colors[sb][lb]
            if ca != cb:
                continue
            _, c2c_a = self._sector_comp_cache[sa]
            _, c2c_b = self._sector_comp_cache[sb]
            lia = c2c_a.get(la)
            lib = c2c_b.get(lb)
            if lia is None or lib is None:
                continue
            ga = comp_map[(sa, lia)]
            gb = comp_map[(sb, lib)]
            uf.union(ga, gb)

        dist = defaultdict(int)
        seen = set()
        for i in range(n):
            r = uf.find(i)
            if r not in seen:
                seen.add(r)
                dist[(all_comp[r][0], uf.size[r])] += 1
        return dist

    def _penalty(self, dist) -> float:
        p = 0.0
        for i, c in enumerate(self.constraints):
            actual = dist.get((c["color"], c["group_size"]), 0)
            diff = actual - c["target_count"]
            p += self._weights[i] * diff * diff
        return p

    def _snapshot(self):
        return {sid: dict(c) for sid, c in self.sector_colors.items()}

    def _restore(self, snap):
        for sid, c in snap.items():
            self.sector_colors[sid] = dict(c)

    def _export_result(self) -> List[dict]:
        result = []
        for orig_sd in self._original_sector_data:
            sd = {
                "id": orig_sd["id"],
                "rotation": orig_sd["rotation"],
                "macro_q": orig_sd["macro_q"],
                "macro_r": orig_sd["macro_r"],
            }
            sid = sd["id"]
            new_tiles = []
            for td in orig_sd["tiles"]:
                coord = HexCoord(td["q"], td["r"])
                new_color = self.sector_colors[sid][coord]
                orig_color = self.original_colors[sid][coord]

                new_td = dict(td)
                if new_color != orig_color:
                    new_td["color"] = list(new_color)
                    if new_color in COLOR_TO_NAME:
                        new_td["color_name"] = COLOR_TO_NAME[new_color]
                    elif "color_name" in new_td:
                        del new_td["color_name"]
                    if new_color in IMAGE_REP_COLORS:
                        new_td["image"] = IMAGE_REP_COLORS[new_color]
                    elif "image" in new_td:
                        del new_td["image"]
                new_tiles.append(new_td)

            sd["tiles"] = new_tiles
            result.append(sd)
        return result
