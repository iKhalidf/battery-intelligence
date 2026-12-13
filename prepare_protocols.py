"""Recover the three policy parameters from the pinned MATLAB batches."""
import re
from pathlib import Path

import fsspec
import h5py
import pandas as pd

from prepare_dataset import BATCHES, CONTINUATIONS, EXCLUDED_CELLS, MIRROR

PATH = Path(__file__).resolve().parent / "data" / "cell_protocols.csv"
PARAMS = ["c_rate_1", "switch_soc_pct", "c_rate_2"]


def read_policies():
    raw = {}
    http = fsspec.filesystem("http")
    for batch, (date, size, count) in enumerate(BATCHES, 1):
        url = f"{MIRROR}/{date}_batchdata_updated_struct_errorcorrect.mat"
        with http.open(url, "rb", size=size, block_size=262144, cache_type="blockcache") as stream:
            with h5py.File(stream, "r") as source:
                refs = source["batch/policy_readable"][:, 0]
                assert len(refs) == count
                for index, ref in enumerate(refs):
                    raw[f"b{batch}c{index}"] = "".join(chr(int(n)) for n in source[ref][:].ravel() if n)
    return raw


def normalize(raw):
    records = []
    for cell, label in raw.items():
        if cell in EXCLUDED_CELLS or cell in CONTINUATIONS.values():
            continue
        if cell in CONTINUATIONS:
            assert label.endswith(raw[CONTINUATIONS[cell]])
        # Batch 3 adds a format suffix. b2c12 omits the final unit after 5.
        match = re.fullmatch(r"([\d.]+)C\((\d+)%\)-([\d.]+)C?(?:-newstructure)?", label)
        if not match:
            raise ValueError((cell, label))
        first, switch, second = map(float, match.groups())
        assert (switch == 80) == (first == second)
        key = f"{first:g}C({switch:g}%)-{second:g}C"
        records.append([cell, label, key, first, int(switch), second])
    frame = pd.DataFrame(records, columns=["cell_id", "source_policy", "protocol", *PARAMS])
    assert frame.cell_id.nunique() == len(frame) == 124
    frame.sort_values("cell_id").to_csv(PATH, index=False, lineterminator="\n")
    print(len(frame), "cells,", frame.protocol.nunique(), "protocols")


if __name__ == "__main__":
    normalize(read_policies())
