"""Protocol isolation, feature availability, calibration and clustered error analysis."""
import hashlib
import json

import numpy as np
import optuna
import pandas as pd
import xgboost as xgb
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, ParameterGrid
from threadpoolctl import threadpool_limits

from prepare_protocols import PARAMS, PATH
from prepare_dataset import FEATURE_COLUMNS, TARGET, NOMINAL_CAPACITY_AH
from run_seed_stability import (
    DATASET, ORIGINAL_RESULTS, XGBOOST, GRIDS, make_fold, baseline_inputs,
    baseline_predict, evaluate, per_cell_mae, tune_xgboost, xgb_inputs, xgb_predict,
)

OUT = ORIGINAL_RESULTS / "audit"
CONFIG = json.loads((ORIGINAL_RESULTS / "run_details.json").read_text())
SEED, THREADS = CONFIG["seed"], CONFIG["threads_per_model"]
FULL = FEATURE_COLUMNS


def write(frame, name):
    frame.to_csv(OUT / (name + ".csv"), index=False, lineterminator="\n", float_format="%.10g")


def load():
    OUT.mkdir(exist_ok=True)
    assert hashlib.sha256(DATASET.read_bytes()).hexdigest() == CONFIG["data_sha256"]
    d = pd.read_csv(DATASET).merge(pd.read_csv(PATH), how="left", on="cell_id", validate="m:1")
    assert d.protocol.notna().all() and len(d) == 100456
    cells = d[["cell_id", "protocol", "split", "origin_batch"]].drop_duplicates().reset_index(drop=True)
    assert cells.cell_id.nunique() == len(cells) == 124
    # First draw of 20% of protocols with exactly 25 cells, using only group membership.
    draws = GroupShuffleSplit(n_splits=10000, test_size=.20, random_state=SEED)
    train, test = next((i, j) for i, j in draws.split(cells, groups=cells.protocol) if len(j) == 25)
    dev = cells.iloc[train]
    assert set(dev.protocol).isdisjoint(cells.iloc[test].protocol)
    cells["protocol_fold"] = 0
    for k, (fit, val) in enumerate(GroupKFold(5).split(dev, groups=dev.protocol), 1):
        assert set(dev.iloc[fit].protocol).isdisjoint(dev.iloc[val].protocol)
        cells.loc[dev.index[val], "protocol_fold"] = k
    assignment = {c: i for i, group in enumerate(CONFIG["validation_cells_by_fold"].values(), 1)
                  for c in group}
    cells["cell_fold"] = cells.cell_id.map(assignment).fillna(0).astype(int)
    assert cells.cell_fold.eq(0).equals(cells.split.eq("test"))
    assert cells.groupby("protocol").protocol_fold.nunique().max() == 1
    assert cells.protocol_fold.eq(0).sum() == 25
    write(cells, "splits")
    return d, cells


def partitions(cells, scheme):
    f = cells[scheme + "_fold"]
    return [(cells.cell_id[f.ne(i) & f.ne(0)], cells.cell_id[f.eq(i)]) for i in [1, 2, 3, 4, 5, 0]]


def tune(d, cells):
    folds = [make_fold(d, a, b, FULL, TARGET) for a, b in partitions(cells, "protocol")[:-1]]
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    searches = {XGBOOST: tune_xgboost(folds, SEED, THREADS, CONFIG["xgboost_trials"])}
    for name, grid in GRIDS.items():
        print("Searching", name, flush=True)
        searches[name] = []
        inputs = [baseline_inputs(f, name == "Ridge Regression") for f in folds]
        for params in ParameterGrid(grid):
            scores = [per_cell_mae(f, baseline_predict(name, f, xy, params, SEED, THREADS,
                                                      CONFIG["fixed_random_forest_settings"]))
                      for f, xy in zip(folds, inputs, strict=True)]
            searches[name].append(dict(parameters=params, cv_battery_mae_pp=pd.concat(scores).mean()))
    (OUT / "protocol_search.json").write_text(json.dumps(searches, indent=2) + "\n")
    return {name: min(runs, key=lambda x: x["cv_battery_mae_pp"]) for name, runs in searches.items()}


CYCLE = ["cycle_number"]
VARIANTS = {
    "full": FULL,
    "policy": PARAMS,
    "cycle": CYCLE,
    "cycle_policy": CYCLE + PARAMS,
    "no_time": [x for x in FULL if not x.startswith("charge_time")],
    "change_only_time": [x for x in FULL if x not in ("charge_time_min", "charge_time_prior10_median_min")],
    "pre_discharge": [x for x in FULL if not x.startswith("temperature") or x == "temperature_prior10_median_c"],
    "median": [],
}
assert len(VARIANTS["pre_discharge"]) == 8 and len(VARIANTS["no_time"]) == 10


def predict(fold, model, params):
    if model == "median":
        return np.full(len(fold.valid_y), np.median(fold.train_y))
    if model == XGBOOST:
        return xgb_predict(xgb_inputs(fold, THREADS), params, SEED, THREADS).astype(float)
    xy = baseline_inputs(fold, model == "Ridge Regression")
    return baseline_predict(model, fold, xy, params, SEED, THREADS, CONFIG["fixed_random_forest_settings"])


def bins(pred):
    rng = np.random.default_rng(SEED)
    records = []
    # Last retained cycle and measured health are used only for retrospective stratification.
    life = pred.cycle_number / pred.groupby("cell_id").cycle_number.transform("max")
    strata = {
        "soh": pd.cut(pred[TARGET], [-np.inf, 80, 85, 90, 95, np.inf],
                      labels=["<=80", "80-85", "85-90", "90-95", ">95"]),
        "life": pd.cut(life, [0, .2, .4, .6, .8, 1], labels=["0-20", "20-40", "40-60", "60-80", "80-100"]),
    }
    for axis, groups in strata.items():
        assert not groups.isna().any()
        for label, rows in pred.groupby(groups, observed=True):
            errs = rows[["full", "cycle", "median", "pre_discharge"]].sub(rows[TARGET], axis=0).abs()
            cell = errs.groupby(rows.cell_id).mean()
            index = rng.integers(len(cell), size=(5000, len(cell)))
            # Each bootstrap draw includes complete cell clusters, paired across estimators.
            lo, hi = np.quantile(cell.to_numpy()[index].mean(axis=1), [.025, .975], axis=0)
            for j, model in enumerate(cell):
                records.append(dict(axis=axis, bin=label, cells=len(cell), cycles=len(rows),
                                    label_sd=rows[TARGET].std(), model=model, mae=cell[model].mean(),
                                    low=lo[j], high=hi[j], pooled_mae=errs[model].mean()))
    return pd.DataFrame(records)


def save_early_model(d, train_ids, test_ids, settings, expected, scheme):
    features = VARIANTS["pre_discharge"]
    params = settings[XGBOOST]["parameters"].copy()
    rounds = params.pop("n_estimators")
    train = d[d.cell_id.isin(train_ids)]
    test = d[d.cell_id.isin(test_ids)]
    inputs = xgb.QuantileDMatrix(train[features].astype("float32"), label=train[TARGET], nthread=THREADS)
    model = xgb.train(dict(params, objective="reg:squarederror", tree_method="hist",
                           seed=SEED, nthread=THREADS), inputs, num_boost_round=rounds)
    path = OUT / (scheme + "_pre_discharge.ubj")
    model.save_model(path)
    restored = xgb.Booster(model_file=path)
    np.testing.assert_allclose(restored.inplace_predict(test[features].astype("float32")), expected)


def compare(d, cells, scheme, settings):
    splits = partitions(cells, scheme)
    test = d[d.cell_id.isin(splits[-1][1])].copy()
    predictions = test[["cell_id", "protocol", "cycle_number", TARGET]].copy()
    train = d[d.cell_id.isin(splits[-1][0])]
    results = []
    for key, features in VARIANTS.items():
        print(scheme, key, flush=True)
        model = "median" if key == "median" else XGBOOST
        params = settings[XGBOOST]["parameters"]
        scores = []
        for a, b in splits:
            fold = make_fold(d, a, b, features, TARGET)
            pred = predict(fold, model, params)
            scores.append(per_cell_mae(fold, pred))
        assert np.array_equal(fold.valid_cells, predictions.cell_id)
        predictions[key] = pred
        cv = pd.concat(scores[:-1], verify_integrity=True)
        assert len(cv) == 99 and len(scores[-1]) == 25
        metrics = evaluate(fold, pred)
        metrics.pop("per_cell_mae_pp")
        results.append(dict(variant=key, inputs=len(features), cv_mae=cv.mean(), **metrics))
    assert np.isclose(results[0]["cv_mae"], settings[XGBOOST]["cv_battery_mae_pp"], atol=1e-5)
    for model in GRIDS:
        fold = make_fold(d, *splits[-1], FULL, TARGET)
        pred = predict(fold, model, settings[model]["parameters"])
        predictions[model] = pred
        metrics = evaluate(fold, pred)
        metrics.pop("per_cell_mae_pp")
        results.append(dict(variant=model, inputs=len(FULL), cv_mae=settings[model]["cv_battery_mae_pp"], **metrics))
    if scheme == "cell":
        archived = pd.read_csv(ORIGINAL_RESULTS / "holdout_predictions.csv")
        assert np.array_equal(archived[["cell_id", "cycle_number"]], predictions[["cell_id", "cycle_number"]])
        np.testing.assert_allclose(archived[XGBOOST], predictions.full, atol=1e-5)
    save_early_model(d, *splits[-1], settings, predictions.pre_discharge, scheme)
    write(pd.DataFrame(results), scheme + "_metrics")
    write(predictions, scheme + "_predictions")
    write(bins(predictions), scheme + "_bins")
    checks = []
    for col in ["charge_time_min", "charge_time_prior10_median_min"]:
        lo, hi = train[col].min(), train[col].max()
        obs = test[col].dropna()
        checks.append(dict(feature=col, train_min=lo, train_max=hi, test_min=obs.min(), test_max=obs.max(),
                           observed=len(obs), outside=(~obs.between(lo, hi)).sum()))
    write(pd.DataFrame(checks), scheme + "_support")


def matched(d, cells):
    # Untuned library defaults (100 trees) avoid selecting on the excluded protocols.
    train, test = partitions(cells, "cell")[-1]
    shared = set(cells.protocol[cells.cell_id.isin(test)])
    kept = cells.cell_id[cells.cell_id.isin(train) & ~cells.protocol.isin(shared)]
    records = []
    for name, ids in [("original", train), ("purged", kept)]:
        fold = make_fold(d, ids, test, FULL, TARGET)
        score = per_cell_mae(fold, predict(fold, XGBOOST, {"n_estimators": 100}))
        records.append(score.rename(name))
    result = pd.concat(records, axis=1).rename_axis("cell_id").reset_index()
    result["seen_in_original"] = result.cell_id.map(cells.set_index("cell_id").protocol).isin(
        cells.protocol[cells.cell_id.isin(train)])
    write(result, "matched_holdout")
    # For each shared policy, match removals by batch and number of cells.
    rng = np.random.default_rng(SEED)
    training = cells[cells.cell_id.isin(train)]
    paired = []
    for policy, subset in cells[cells.cell_id.isin(test)].groupby("protocol"):
        peers = training[training.protocol.eq(policy)]
        if peers.empty:
            continue
        controls = []
        for batch, part in peers.groupby("origin_batch"):
            pool = training[training.origin_batch.eq(batch) & training.protocol.ne(policy)]
            controls.extend(rng.choice(pool.cell_id, len(part), replace=False))
        scores = {}
        for arm, removed in [("control", controls), ("remove_peers", peers.cell_id)]:
            fold = make_fold(d, train[~train.isin(removed)], subset.cell_id, FULL, TARGET)
            scores[arm] = per_cell_mae(fold, predict(fold, XGBOOST, {"n_estimators": 100}))
        paired.append(pd.DataFrame(scores).assign(protocol=policy, removed=len(peers),
                                                   controls=" ".join(controls)))
    write(pd.concat(paired).rename_axis("cell_id").reset_index(), "peer_removal")
    # Compare grouping on exactly the same 99 development cells, at matched fold sizes.
    dev = cells[cells.cell_id.isin(train)]
    grouped = GroupKFold(5).split(dev, groups=dev.protocol)
    group_pairs = [(dev.cell_id.iloc[i], dev.cell_id.iloc[j]) for i, j in grouped]
    pairs = {"cell": partitions(cells, "cell")[:-1], "protocol": group_pairs}
    scores, support = {}, []
    for name, parts in pairs.items():
        pieces = []
        for i, (a, b) in enumerate(parts, 1):
            fold = make_fold(d, a, b, FULL, TARGET)
            pred = predict(fold, XGBOOST, {"n_estimators": 100})
            pieces.append(per_cell_mae(fold, pred))
            for feature in ("charge_time_min", "charge_time_prior10_median_min"):
                ref = d.loc[d.cell_id.isin(a), feature]
                obs = d.loc[d.cell_id.isin(b), feature]
                outside = obs.notna() & ~obs.between(ref.min(), ref.max())
                errors = np.abs(pred - fold.valid_y)
                support.append(dict(scheme=name, fold=i, feature=feature, observed=obs.count(),
                                    outside=outside.sum(), outside_error=errors[outside].sum(),
                                    inside_error=errors[obs.notna() & ~outside].sum()))
        scores[name] = pd.concat(pieces, verify_integrity=True)
    write(pd.DataFrame(scores).rename_axis("cell_id").reset_index(), "matched_cv")
    write(pd.DataFrame(support), "matched_support")


def calibration(d, cells):
    early = d[d.cycle_number.between(2, 6)].groupby("cell_id")[TARGET]
    assert len(early) == 124 and early.size().eq(5).all()
    initial = early.median()
    write((initial * NOMINAL_CAPACITY_AH / 100).rename("initial_ah").reset_index(), "initial_capacity")
    later = d[d.cycle_number.gt(6)].copy()
    later["relative"] = 100 * later[TARGET] / later.cell_id.map(initial)
    a, b = partitions(cells, "cell")[-1]
    predictions = later[later.cell_id.isin(b)][["cell_id", "cycle_number", TARGET, "relative"]].copy()
    results = []
    for name, conf in CONFIG["selected_settings"].items():
        for target in [TARGET, "relative"]:
            print(name, target, flush=True)
            fold = make_fold(later, a, b, FULL, target)
            pred = predict(fold, name, conf["parameters"])
            metrics = evaluate(fold, pred)
            metrics.pop("per_cell_mae_pp")
            predictions[name + "_" + target] = pred
            results.append(dict(model=name, target=target, train=len(fold.train_y), test=len(fold.valid_y),
                                **metrics))
    write(pd.DataFrame(results), "normalization")
    write(predictions, "normalization_predictions")


def main():
    d, cells = load()
    with threadpool_limits(limits=THREADS):
        settings = tune(d, cells)
        compare(d, cells, "protocol", settings)
        compare(d, cells, "cell", CONFIG["selected_settings"])
        matched(d, cells)
        calibration(d, cells)


if __name__ == "__main__":
    main()
