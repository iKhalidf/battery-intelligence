"""Recheck audit artifacts from saved predictions without fitting models."""
import json
from pathlib import Path

import numpy as np
import pandas as pd

from run_audit import DATASET, OUT, PARAMS, PATH, TARGET, VARIANTS, XGBOOST, bins

ROOT = Path(__file__).resolve().parent
PAPER = (ROOT / "paper/main.tex").read_text(encoding="utf-8")


def read(key):
    return pd.read_csv(OUT / (key + ".csv"))


def check_metrics(y, pred, ids, row):
    err = y - pred
    values = [err.abs().groupby(ids).mean().mean(), err.abs().mean(), (err**2).mean(),
              1 - (err**2).sum() / ((y - y.mean())**2).sum()]
    saved = [row.outer_battery_mae_pp, row.outer_cycle_mae_pp, row.outer_mse_pp_squared, row.outer_r2]
    np.testing.assert_allclose(values, saved, rtol=1e-6, atol=1e-7)


def main():
    cells = read("splits")
    policies = pd.read_csv(PATH)
    assert cells.cell_id.nunique() == len(cells) == 124
    assert policies[PARAMS].drop_duplicates().shape[0] == cells.protocol.nunique() == 68
    joined = cells.merge(policies, on=["cell_id", "protocol"], validate="1:1")
    assert len(joined) == 124 and joined.groupby(PARAMS).protocol_fold.nunique().max() == 1
    assert len(set(cells.protocol[cells.protocol_fold == 0])) == 14
    assert (cells.cell_fold.eq(0) & cells.protocol_fold.eq(0)).sum() == 2
    assert set(VARIANTS["pre_discharge"]) == {
        "cycle_number", "resistance_ohm", "charge_time_min", "temperature_prior10_median_c",
        "resistance_prior10_median_ohm", "resistance_vs_prior10_ohm",
        "charge_time_prior10_median_min", "charge_time_vs_prior10_min"}
    assert all("charge_time" not in x for x in VARIANTS["no_time"])
    assert VARIANTS["policy"] == ["c_rate_1", "switch_soc_pct", "c_rate_2"]
    d = pd.read_csv(DATASET)
    tables = []
    for name in ["cell", "protocol"]:
        ids = cells.cell_id[cells[name + "_fold"].eq(0)]
        assert len(ids) == 25
        pred = read(name + "_predictions")
        test = d[d.cell_id.isin(ids)].reset_index(drop=True)
        pd.testing.assert_frame_equal(test[["cell_id", "cycle_number", TARGET]],
                                      pred[["cell_id", "cycle_number", TARGET]])
        np.testing.assert_allclose(pred["median"], d.loc[~d.cell_id.isin(ids), TARGET].median())
        assert pred.groupby("protocol").policy.nunique().max() == 1
        metrics = read(name + "_metrics").set_index("variant")
        for variant, row in metrics.iterrows():
            check_metrics(pred[TARGET], pred[variant], pred.cell_id, row)
        tables.append(metrics)
        rebuilt = bins(pred)
        pd.testing.assert_frame_equal(rebuilt, read(name + "_bins"), rtol=1e-6, atol=1e-7)
        assert rebuilt.groupby(["axis", "model"]).cycles.sum().eq(len(test)).all()
    for key in VARIANTS:
        numbers = [f"{m.loc[key, col]:.3f}" for m in tables for col in ["cv_mae", "outer_battery_mae_pp"]]
        assert " & ".join(numbers) in PAPER, key
    search = json.loads((OUT / "protocol_search.json").read_text())
    assert sorted(map(len, search.values())) == [6, 6, 15, 40]
    for model, trials in search.items():
        score = min(x["cv_battery_mae_pp"] for x in trials)
        np.testing.assert_allclose(score, tables[1].loc["full" if model == XGBOOST else model, "cv_mae"])
    initial = d[d.cycle_number.between(2, 6)].groupby("cell_id")[TARGET].median()
    np.testing.assert_allclose(initial * .011, read("initial_capacity").set_index("cell_id").initial_ah)
    cal = read("normalization_predictions")
    assert cal.cycle_number.min() > 6 and len(cal) == 20492
    np.testing.assert_allclose(cal.relative, 100 * cal[TARGET] / cal.cell_id.map(initial))
    for model, group in read("normalization").groupby("model"):
        for row in group.itertuples():
            check_metrics(cal[row.target], cal[model + "_" + row.target], cal.cell_id, row)
        assert " & ".join(f"{v:.3f}" for v in group.outer_battery_mae_pp) in PAPER
    print("Verified protocol isolation, searches, holdout metrics, bootstrap intervals and calibration.")


if __name__ == "__main__":
    main()
