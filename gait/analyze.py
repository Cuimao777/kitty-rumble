"""Summarize the CL12 toe-marker timing in a user-supplied workbook.

This is an optional research check. No game code imports its output. The raw
study and the Blender marker scene are intentionally outside this repository.
Uses Python 3.10+ and the standard library. See docs/GAIT.en.md for attribution.
"""
from csv import reader
from hashlib import sha256
from pathlib import Path
from statistics import median
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import argparse
import json
import math

RATE = 120
MARKERS = {"RH": "RHT", "RF": "RFT", "LH": "LHT", "LF": "LFT"}
WORKBOOK = "f98f46f276ab7f73a41b61af655c3c0b9855dc70c19a5ad6ce7be747566f9f02"


def read_trial(source):
    if source.suffix.lower() == ".csv":
        with source.open(encoding="utf-8-sig", newline="") as f:
            header, *rows = reader(f)
    else:
        if sha256(source.read_bytes()).hexdigest() != WORKBOOK:
            raise ValueError("Expected the original TJP-603-447-s001.xlsx workbook (see gait notes)")
        with ZipFile(source) as book:
            strings = ["".join(e.itertext()) for e in ET.fromstring(
                book.read("xl/sharedStrings.xml")).findall("{*}si")]
            xml = ET.fromstring(book.read("xl/worksheets/sheet3.xml"))
            rows = []
            for row in xml.findall(".//{*}row"):
                cells = []
                for cell in row.findall("{*}c"):
                    value = cell.findtext("{*}v")
                    cells.append(strings[int(value)] if cell.get("t") == "s" else value)
                rows.append(cells)
            header = rows.pop(0)
    if len(rows) != 240 or len(header) != 85 or any(len(row) != len(header) for row in rows):
        raise ValueError("Expected CL12 with time and 28 three-axis markers")
    data = {name: list(map(float, column)) for name, column in zip(header, zip(*rows))}
    if any(not math.isfinite(v) for column in data.values() for v in column):
        raise ValueError("Non-finite marker position")
    if any(abs(t - i / RATE) > 1e-5 for i, t in enumerate(data["Time,s"])):
        raise ValueError("Expected uniform 120 Hz sampling")
    return data


def low_speed_onsets(x, threshold):
    """Slope of a centred 9-sample local fit, excluding partial windows."""
    indices = range(4, len(x) - 4)
    speed = [RATE * sum(j * x[i + j] for j in range(-4, 5)) / 60 for i in indices]
    events = []
    run = 0
    for i, v in zip(indices, speed):
        run = run + 1 if abs(v) < threshold else 0
        if run == 10 and i - 9 > indices.start:
            events.append(i - 9)
    return events


def summarize(data, threshold):
    contacts = {k: low_speed_onsets(data[m + ":X"], threshold) for k, m in MARKERS.items()}
    events = sorted((i, limb) for limb, positions in contacts.items() for i in positions)
    periods, offsets, phase, opposite = [], [], [], []
    for side in ("L", "R"):
        hind = contacts[side + "H"]
        other = "R" if side == "L" else "L"
        for start, end in zip(hind, hind[1:]):
            fore = [t for t in contacts[side + "F"] if start < t < end]
            across = [t for t in contacts[other + "H"] if start < t < end]
            if len(fore) != 1 or len(across) != 1:
                raise ValueError("Ambiguous event sequence. Inspect the threshold.")
            window = end - start
            periods.append(window)
            offsets.append(fore[0] - start)
            phase.append(100 * offsets[-1] / window)
            opposite.append(100 * (across[0] - start) / window)
    if not phase:
        raise ValueError("No complete hind-to-hind interval found")
    return {
        "toe_speed_cutoff_m_s": threshold,
        "order": [k for _, k in events],
        "overlapping_hind_cycles": len(periods),
        "median_cycle_ms": round(1000 * median(periods) / RATE, 2),
        "median_same_side_delay_ms": round(1000 * median(offsets) / RATE, 2),
        "median_same_side_delay_pct": round(median(phase), 2),
        "median_opposite_hind_delay_pct": round(median(opposite), 2),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Original workbook or the Markers3D_CL12 sheet as CSV")
    data = read_trial(parser.parse_args().source)
    print(json.dumps([summarize(data, limit) for limit in (.06, .10, .15, .20, .25)], indent=2))
