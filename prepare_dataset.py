"""Build a cycle-level SOH dataset using range reads from the three MATLAB batches."""

import argparse
import hashlib
import json
import random
from pathlib import Path

import fsspec
import h5py
import numpy as np
import pandas as pd


MIRROR = (
    "https://huggingface.co/datasets/bsebench-org/severson-2019-raw/resolve/"
    "2798242b46a3100ac93f7e63b08c65a3d90d5848"
)
BATCHES = (
    ("2017-05-12", 3_025_320_241, 46),
    ("2017-06-30", 2_007_331_155, 48),
    ("2018-04-12", 3_236_690_412, 46),
)
# Cell IDs, exclusions and continuations follow the authors' Load Data notebook.
EXCLUDED_CELLS = {
    "b1c8", "b1c10", "b1c12", "b1c13", "b1c22",
    "b3c2", "b3c23", "b3c32", "b3c37", "b3c42", "b3c43",
}
CONTINUATIONS = {
    "b1c0": "b2c7",
    "b1c1": "b2c8",
    "b1c2": "b2c9",
    "b1c3": "b2c15",
    "b1c4": "b2c16",
}
SUMMARY_FIELDS = {
    "cycle": "cycle_number",
    "QDischarge": "discharge_capacity_ah",
    "IR": "resistance_ohm",
    "Tavg": "temperature_mean_c",
    "Tmin": "temperature_min_c",
    "Tmax": "temperature_max_c",
    "chargetime": "charge_time_min",
}
HISTORY_SIGNALS = {
    "resistance_ohm": ("resistance_prior10_median_ohm", "resistance_vs_prior10_ohm"),
    "temperature_mean_c": ("temperature_prior10_median_c", "temperature_vs_prior10_c"),
    "charge_time_min": ("charge_time_prior10_median_min", "charge_time_vs_prior10_min"),
}
FEATURE_COLUMNS = [
    "cycle_number", "resistance_ohm", "temperature_mean_c", "temperature_min_c",
    "temperature_max_c", "temperature_range_c", "charge_time_min",
    *(column for pair in HISTORY_SIGNALS.values() for column in pair),
]
TARGET = "soh_percent"
NOMINAL_CAPACITY_AH = 1.1
MAX_SOH_PERCENT = 120
MAX_CHARGE_TIME_MIN = 60
HISTORY_CYCLES = 10
MIN_HISTORY = 3
SPLIT_SEED = 42
TEST_FRACTION = 0.20


def read_summaries():
    cells = {}
    sources = []
    http = fsspec.filesystem("http")
    for batch_index, (date, size, expected_cells) in enumerate(BATCHES, start=1):
        url = f"{MIRROR}/{date}_batchdata_updated_struct_errorcorrect.mat"
        with http.open(
            url, "rb", size=size, block_size=256 * 1024, cache_type="blockcache"
        ) as remote, h5py.File(remote, "r") as source:
            summaries = source["batch/summary"][:, 0]
            if len(summaries) != expected_cells:
                raise ValueError(f"Unexpected cell count in {date}: {len(summaries)}")
            for index, reference in enumerate(summaries):
                cell_id = f"b{batch_index}c{index}"
                if cell_id in EXCLUDED_CELLS:
                    continue
                summary = source[reference]
                cells[cell_id] = pd.DataFrame({
                    column: summary[field][...].ravel()
                    for field, column in SUMMARY_FIELDS.items()
                })
                logged_cycles = cells[cell_id]["cycle_number"]
                expected_cycles = np.arange(1, len(logged_cycles) + 1)
                if not np.array_equal(logged_cycles, expected_cycles):
                    raise ValueError(f"Unexpected cycle numbering for {cell_id}")
            bytes_requested = remote.cache.total_requested_bytes
        sources.append({
            "batch": date, "url": url, "file_bytes": size,
            "raw_cell_records": expected_cells, "range_bytes_requested": bytes_requested,
        })
        print(f"Read {date}: {bytes_requested / 1_000_000:.2f} MB requested", flush=True)

    for cell_id, continuation_id in CONTINUATIONS.items():
        first = cells[cell_id]
        continuation = cells.pop(continuation_id)
        continuation["cycle_number"] += first["cycle_number"].iloc[-1]
        cells[cell_id] = pd.concat([first, continuation], ignore_index=True)
    return cells, sources


def prepare_cells(cells):
    rows = []
    rng = random.Random(SPLIT_SEED)
    invalid_capacity_rows = 0
    high_soh_rows = 0
    for batch_index, (date, _, _) in enumerate(BATCHES, start=1):
        batch_cells = sorted(
            cell_id for cell_id in cells if cell_id.startswith(f"b{batch_index}c")
        )
        test_cells = set(rng.sample(batch_cells, round(len(batch_cells) * TEST_FRACTION)))
        for cell_id in batch_cells:
            frame = cells[cell_id].replace([np.inf, -np.inf], np.nan)
            frame["cycle_number"] = frame["cycle_number"].astype(int)
            resistance = frame["resistance_ohm"]
            frame["resistance_ohm"] = resistance.where(resistance.gt(0))
            charge_time = frame["charge_time_min"]
            frame["charge_time_min"] = charge_time.where(
                charge_time.gt(0) & charge_time.le(MAX_CHARGE_TIME_MIN)
            )
            temperature_columns = ["temperature_min_c", "temperature_mean_c", "temperature_max_c"]
            valid_temperature = (
                frame[temperature_columns].ne(0).all(axis=1)
                & frame["temperature_min_c"].le(frame["temperature_mean_c"])
                & frame["temperature_mean_c"].le(frame["temperature_max_c"])
            )
            frame.loc[~valid_temperature, temperature_columns] = np.nan
            frame["temperature_range_c"] = frame["temperature_max_c"] - frame["temperature_min_c"]

            # Compute history in raw cycle order before filtering labels. Only past sensors enter it.
            for signal, (median_column, delta_column) in HISTORY_SIGNALS.items():
                prior = frame[signal].shift(1).rolling(HISTORY_CYCLES, min_periods=MIN_HISTORY)
                frame[median_column] = prior.median()
                frame[delta_column] = frame[signal] - frame[median_column]

            capacity = frame["discharge_capacity_ah"]
            frame[TARGET] = 100 * capacity / NOMINAL_CAPACITY_AH
            valid_capacity = capacity.gt(0)
            within_upper_bound = frame[TARGET].le(MAX_SOH_PERCENT)
            invalid_capacity_rows += int((~valid_capacity).sum())
            high_soh_rows += int((valid_capacity & ~within_upper_bound).sum())
            frame = frame.loc[
                valid_capacity & within_upper_bound, [*FEATURE_COLUMNS, TARGET]
            ].copy()
            frame.insert(0, "split", "test" if cell_id in test_cells else "train")
            frame.insert(0, "origin_batch", date)
            frame.insert(0, "cell_id", cell_id)
            rows.append(frame)

    dataset = pd.concat(rows, ignore_index=True)
    if dataset.duplicated(["cell_id", "cycle_number"]).any():
        raise ValueError("Duplicate cell-cycle keys")
    splits_per_cell = dataset.groupby("cell_id")["split"].nunique()
    if len(splits_per_cell) != 124 or splits_per_cell.ne(1).any():
        raise ValueError("Unexpected cohort size or a cell appears in both splits")
    return dataset, {
        "nonpositive_or_missing_capacity": invalid_capacity_rows,
        "soh_above_limit": high_soh_rows,
    }


def write_dataset(output_dir):
    cells, sources = read_summaries()
    dataset, excluded_rows = prepare_cells(cells)
    output_dir.mkdir(parents=True, exist_ok=True)
    csv_path = output_dir / "battery_soh_cycles.csv"
    report_path = output_dir / "dataset_audit.json"
    csv_temp = csv_path.with_suffix(".csv.tmp")
    report_temp = report_path.with_suffix(".json.tmp")
    dataset.to_csv(csv_temp, index=False, float_format="%.10g", lineterminator="\n")
    report = {
        "sources": sources,
        "total_range_bytes_requested": sum(source["range_bytes_requested"] for source in sources),
        "csv_sha256": hashlib.sha256(csv_temp.read_bytes()).hexdigest(),
        "authors_excluded_cell_ids": sorted(EXCLUDED_CELLS),
        "continuation_cell_ids": CONTINUATIONS,
        "excluded_summary_rows": excluded_rows,
        "nominal_capacity_ah": NOMINAL_CAPACITY_AH,
        "max_soh_percent": MAX_SOH_PERCENT,
        "max_charge_time_min": MAX_CHARGE_TIME_MIN,
        "history_cycles": HISTORY_CYCLES,
        "min_history_measurements": MIN_HISTORY,
        "split_seed": SPLIT_SEED,
        "rows": len(dataset),
        "cells": int(dataset["cell_id"].nunique()),
        "splits": {
            split: {"rows": len(group), "cells": int(group["cell_id"].nunique())}
            for split, group in dataset.groupby("split")
        },
        "feature_columns": FEATURE_COLUMNS,
        "missing_feature_values": dataset[FEATURE_COLUMNS].isna().sum().to_dict(),
        "target_column": TARGET,
        "soh_percent_range": [float(dataset[TARGET].min()), float(dataset[TARGET].max())],
    }
    report_temp.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    csv_temp.replace(csv_path)
    report_temp.replace(report_path)
    print(f"Wrote {csv_path.name} with {len(dataset):,} cycles for {report['cells']} cells")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).parent / "data")
    write_dataset(parser.parse_args().output_dir)
