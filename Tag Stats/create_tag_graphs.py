"""Generate tag-frequency bar graphs for Larvae and Roles from Google Sheets."""

from __future__ import annotations

import csv
import io
import re
import urllib.request
from collections import Counter
from pathlib import Path

import matplotlib.pyplot as plt
from matplotlib.offsetbox import AnnotationBbox, OffsetImage
from matplotlib.ticker import MaxNLocator, NullLocator
from PIL import Image

BASE = Path(__file__).resolve().parent

# Published Google Sheets CSV exports (always fetch live)
SHEET_URLS = {
    "Larvae": (
        "https://docs.google.com/spreadsheets/d/e/"
        "2PACX-1vS8-bHGXMEp6uwiAGfbHJJX2k69wXHoSRGcN9fUSuguejz6f20x4DRy29v8nTigi2x2xFlFyEjrc_F0/"
        "pub?gid=1030132247&single=true&output=csv"
    ),
    "Roles": (
        "https://docs.google.com/spreadsheets/d/e/"
        "2PACX-1vS8-bHGXMEp6uwiAGfbHJJX2k69wXHoSRGcN9fUSuguejz6f20x4DRy29v8nTigi2x2xFlFyEjrc_F0/"
        "pub?gid=1351474620&single=true&output=csv"
    ),
}

# Map CSV tag values → canonical tag key used for icons/order/colors
TAG_ALIASES = {
    "Bee": "Bee",
    "(Bee)": "Bee",
    "Beekeeper": "Beekeeper",
    "(Brood Nest)": "Brood Nest",
    "Brood Nest": "Brood Nest",
    "(Discount)": "Discount",
    "Discount": "Discount",
    "(Pot o' Honey)": "Honey Pot",
    "Honey Pot": "Honey Pot",
    "Pot": "Honey Pot",
    "(Pot)": "Honey Pot",
    "Quest": "Quest",
    "Recycle": "Recycle",
}

# Map canonical tag → icon filenames
TAG_ICONS = {
    "Bee": "Bee.png",
    "Beekeeper": "Beekeeper.png",
    "Brood Nest": "Brood Nest Icon.png",
    "Discount": "discount icon.png",
    "Honey Pot": "Honey Pot.png",
    "Quest": "Quest.png",
    "Recycle": "recycle icon.png",
}

# Display order for tags (icons left → right)
TAG_ORDER = [
    "Bee",
    "Beekeeper",
    "Brood Nest",
    "Discount",
    "Honey Pot",
    "Quest",
    "Recycle",
]

# Friendly short labels (same as canonical keys)
TAG_LABELS = {t: t for t in TAG_ORDER}

# Warm honey/hive palette for bars
BAR_COLORS = {
    "Bee": "#F5C518",
    "Beekeeper": "#D4A017",
    "Brood Nest": "#E8913A",
    "Discount": "#E85A4F",
    "Honey Pot": "#F0A020",
    "Quest": "#5BA3C9",
    "Recycle": "#5CAD4A",
}

# Only Tag 1, Tag 2, ... — not bare "Tag" (used for other sheet math)
TAG_COL_RE = re.compile(r"^tag\s+\d+$", re.IGNORECASE)


def _is_empty_row(row: dict) -> bool:
    return not any((v or "").strip() for v in row.values())


def fetch_sheet_csv(url: str) -> str:
    """Download a published Google Sheets CSV export."""
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read().decode("utf-8-sig")


def count_tags(csv_text: str) -> tuple[int, int, Counter]:
    """Return (total, with_tags, tag_frequency) counting each tag at most once per row.

    Stops at the first fully empty row so trailing placeholders are ignored.
    """
    reader = csv.DictReader(io.StringIO(csv_text))
    if not reader.fieldnames:
        return 0, 0, Counter()

    tag_cols = [c for c in reader.fieldnames if c and TAG_COL_RE.match(c)]
    rows = []
    for row in reader:
        if _is_empty_row(row):
            break
        rows.append(row)

    freq: Counter = Counter()
    with_tags = 0
    for row in rows:
        card_tags = set()
        for col in tag_cols:
            raw = (row.get(col) or "").strip()
            if not raw:
                continue
            canonical = TAG_ALIASES.get(raw)
            if canonical:
                card_tags.add(canonical)
        if card_tags:
            with_tags += 1
        for tag in card_tags:
            freq[tag] += 1

    return len(rows), with_tags, freq


def load_icon(path: Path, size: int = 64) -> Image.Image:
    """Load an icon as-is (no recoloring), only clearing solid black canvas edges."""
    img = Image.open(path).convert("RGBA")
    pixels = img.load()
    w, h = img.size

    def is_black_bg(x: int, y: int) -> bool:
        r, g, b, a = pixels[x, y]
        return a > 0 and r < 25 and g < 25 and b < 25

    # Flood-fill only contiguous black from the corners so outlines stay intact
    stack = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    seen: set[tuple[int, int]] = set()
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        if not is_black_bg(x, y):
            continue
        pixels[x, y] = (0, 0, 0, 0)
        stack.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    img = img.resize((size, size), Image.Resampling.LANCZOS)
    return img


def make_graph(
    title: str,
    noun: str,
    total_cards: int,
    with_tags: int,
    freq: Counter,
    out_path: Path,
) -> None:
    # Only include configured tags that appear in the data
    tags = [t for t in TAG_ORDER if freq.get(t, 0) > 0]

    counts = [freq[t] for t in tags]
    colors = [BAR_COLORS.get(t, "#888888") for t in tags]

    fig, ax = plt.subplots(figsize=(11, 6.5), facecolor="#FFFFFF")
    ax.set_facecolor("#F7F7F5")

    x = range(len(tags))
    bars = ax.bar(x, counts, color=colors, width=0.65, edgecolor="#2A2A2A", linewidth=0.8, zorder=3)

    # Value labels on bars: count + % of total
    for bar, count in zip(bars, counts):
        pct = 100.0 * count / total_cards if total_cards else 0
        ax.text(
            bar.get_x() + bar.get_width() / 2,
            bar.get_height() + max(counts) * 0.02,
            f"{count}\n({pct:.0f}%)",
            ha="center",
            va="bottom",
            color="#000000",
            fontsize=11,
            fontweight="bold",
            linespacing=1.15,
            zorder=4,
        )

    ax.set_xlim(-0.6, len(tags) - 0.4)
    ax.set_ylim(0, max(counts) * 1.32 if counts else 1)
    ax.set_xticks(list(x))
    ax.set_xticklabels([""] * len(tags))  # icons replace labels
    ax.set_ylabel(f"Number of {noun}", color="#000000", fontsize=12)
    ax.set_title(title, color="#000000", fontsize=16, fontweight="bold", pad=16)
    ax.tick_params(axis="y", colors="#000000")
    ax.yaxis.set_major_locator(MaxNLocator(integer=True))
    ax.yaxis.set_minor_locator(NullLocator())
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.spines["bottom"].set_color("#AAAAAA")
    ax.spines["left"].set_color("#AAAAAA")
    ax.yaxis.grid(True, color="#DDDDDD", linestyle="--", linewidth=0.7, zorder=0)
    ax.set_axisbelow(True)

    # Place icons under each bar
    for i, tag in enumerate(tags):
        icon_name = TAG_ICONS.get(tag)
        if not icon_name:
            ax.text(i, -max(counts) * 0.08, TAG_LABELS.get(tag, tag),
                    ha="center", va="top", color="#000000", fontsize=9)
            continue
        icon_path = BASE / icon_name
        if not icon_path.exists():
            ax.text(i, -max(counts) * 0.08, TAG_LABELS.get(tag, tag),
                    ha="center", va="top", color="#000000", fontsize=9)
            continue
        img = load_icon(icon_path, size=72)
        imagebox = OffsetImage(img, zoom=0.55)
        ab = AnnotationBbox(
            imagebox,
            (i, 0),
            xybox=(0, -10),
            boxcoords="offset points",
            frameon=False,
            box_alignment=(0.5, 1),
            pad=0,
            clip_on=False,
        )
        ax.add_artist(ab)

    # Totals annotation
    ax.text(
        0.98,
        0.97,
        f"Total {noun}: {total_cards}\n{noun} with tags: {with_tags}",
        transform=ax.transAxes,
        ha="right",
        va="top",
        color="#000000",
        fontsize=11,
        bbox=dict(boxstyle="round,pad=0.45", facecolor="#FFFFFF", edgecolor="#CCCCCC", alpha=0.95),
    )

    fig.subplots_adjust(bottom=0.18, top=0.90, left=0.08, right=0.97)
    fig.savefig(out_path, dpi=160, facecolor=fig.get_facecolor())
    plt.close(fig)
    print(f"Wrote {out_path}")


def main() -> None:
    datasets = [
        ("Larvae", "Larvae — Tag Frequency", "Larvae_Tag_Frequency.png", "Cards - Larvae.csv"),
        ("Roles", "Roles — Tag Frequency", "Roles_Tag_Frequency.png", "Cards - Roles.csv"),
    ]
    for noun, title, out_name, local_name in datasets:
        url = SHEET_URLS[noun]
        print(f"Fetching {noun} from Google Sheets...")
        csv_text = fetch_sheet_csv(url)
        # Keep a local cache copy in sync with the published sheet
        (BASE / local_name).write_text(csv_text, encoding="utf-8", newline="")
        total, with_tags, freq = count_tags(csv_text)
        print(f"{noun}: {total} {noun}, {with_tags} with tags, frequencies={dict(freq)}")
        make_graph(title, noun, total, with_tags, freq, BASE / out_name)


if __name__ == "__main__":
    main()
