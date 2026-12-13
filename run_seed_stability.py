"""Repeat the SOH model comparison with nested, battery-level holdout splits."""

import argparse
from concurrent.futures import ProcessPoolExecutor, as_completed
from dataclasses import dataclass
import hashlib
import json
from pathlib import Path

import matplotlib
import numpy as np
import optuna
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_squared_error, r2_score
from sklearn.model_selection import ParameterGrid, StratifiedKFold, StratifiedShuffleSplit
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeRegressor
from threadpoolctl import threadpool_limits
import xgboost as xgb

matplotlib.use("Agg")
import matplotlib.pyplot as plt


ROOT = Path(__file__).resolve().parent
DATASET = ROOT / "data" / "battery_soh_cycles.csv"
ORIGINAL_RESULTS = ROOT / "results"
OUTPUT = ORIGINAL_RESULTS / "seed_stability"
SEEDS = (101, 202, 303, 404, 505)
XGBOOST = "Bayesian-tuned XGBoost"
FOREST = "Random Forest"
GRIDS = {
    "Ridge Regression": {"alpha": [0.01, 0.1, 1, 10, 100, 1000]},
    "Decision Tree": {"max_depth": [3, 6, 10, 15, None], "min_samples_leaf": [5, 30, 100]},
    FOREST: {"max_depth": [8, 16, None], "min_samples_leaf": [5, 20]},
}


@dataclass
class Fold:
    train_x: np.ndarray
    train_y: np.ndarray
    valid_x: np.ndarray
    valid_y: np.ndarray
    valid_cells: np.ndarray


def make_fold(data, train_ids, valid_ids, features, target):
    train = data[data["cell_id"].isin(train_ids)]
    valid = data[data["cell_id"].isin(valid_ids)]
    return Fold(
        train[features].to_numpy(dtype=np.float32), train[target].to_numpy(),
        valid[features].to_numpy(dtype=np.float32), valid[target].to_numpy(),
        valid["cell_id"].to_numpy(),
    )


def per_cell_mae(fold, predicted):
    residual = np.abs(fold.valid_y - predicted)
    return pd.Series(residual).groupby(fold.valid_cells).mean()


def xgb_inputs(fold, threads):
    train = xgb.QuantileDMatrix(fold.train_x, label=fold.train_y, nthread=threads)
    return train, fold.valid_x


def xgb_predict(inputs, params, seed, threads):
    train, valid = inputs
    tree_params = {
        "objective": "reg:squarederror", "tree_method": "hist",
        "seed": seed, "nthread": threads,
        **{key: value for key, value in params.items() if key != "n_estimators"},
    }
    model = xgb.train(tree_params, train, num_boost_round=params["n_estimators"])
    return model.inplace_predict(valid)


def tune_xgboost(folds, seed, threads, n_trials):
    inputs = [xgb_inputs(fold, threads) for fold in folds]

    def objective(trial):
        params = {
            "n_estimators": trial.suggest_int("n_estimators", 150, 850, step=100),
            "max_depth": trial.suggest_int("max_depth", 2, 6),
            "learning_rate": trial.suggest_float("learning_rate", 0.015, 0.20, log=True),
            "min_child_weight": trial.suggest_float("min_child_weight", 1.0, 48.0, log=True),
            "subsample": trial.suggest_float("subsample", 0.65, 1.0),
            "colsample_bytree": trial.suggest_float("colsample_bytree", 0.65, 1.0),
            "reg_lambda": trial.suggest_float("reg_lambda", 0.1, 30.0, log=True),
        }
        scores = [
            per_cell_mae(fold, xgb_predict(pair, params, seed, threads))
            for fold, pair in zip(folds, inputs, strict=True)
        ]
        return float(pd.concat(scores).mean())

    study = optuna.create_study(sampler=optuna.samplers.TPESampler(seed=seed, n_startup_trials=10))
    study.optimize(objective, n_trials=n_trials)
    return [
        {"parameters": trial.params, "cv_battery_mae_pp": trial.value}
        for trial in study.trials
    ]


def baseline_inputs(fold, ridge):
    dtype = np.float64 if ridge else np.float32
    imputer = SimpleImputer(strategy="median")
    train = imputer.fit_transform(fold.train_x.astype(dtype, copy=False))
    valid = imputer.transform(fold.valid_x.astype(dtype, copy=False))
    if ridge:
        scaler = StandardScaler()
        return scaler.fit_transform(train), scaler.transform(valid)
    return train, valid


def baseline_predict(name, fold, inputs, params, seed, threads, forest_fixed):
    train, valid = inputs
    if name == "Ridge Regression":
        model = Ridge(solver="svd", **params)
    elif name == "Decision Tree":
        model = DecisionTreeRegressor(random_state=seed, **params)
    else:
        model = RandomForestRegressor(random_state=seed, n_jobs=threads, **forest_fixed, **params)
    return model.fit(train, fold.train_y).predict(valid)


def evaluate(fold, predicted):
    per_cell = per_cell_mae(fold, predicted)
    return {
        "outer_battery_mae_pp": float(per_cell.mean()),
        "outer_cycle_mae_pp": float(np.abs(fold.valid_y - predicted).mean()),
        "outer_mse_pp_squared": float(mean_squared_error(fold.valid_y, predicted)),
        "outer_r2": float(r2_score(fold.valid_y, predicted)),
        "per_cell_mae_pp": per_cell.to_dict(),
    }


def run_seed(seed, n_trials, threads, study_id):
    optuna.logging.set_verbosity(optuna.logging.WARNING)
    audit = json.loads((DATASET.parent / "dataset_audit.json").read_text(encoding="utf-8"))
    original = json.loads((ORIGINAL_RESULTS / "run_details.json").read_text(encoding="utf-8"))
    data = pd.read_csv(DATASET)
    data = data.loc[data["split"].eq("train")].reset_index(drop=True)
    cells = data[["cell_id", "origin_batch"]].drop_duplicates().reset_index(drop=True)
    assert cells["cell_id"].is_unique and len(cells) == 99
    features, target = audit["feature_columns"], audit["target_column"]
    forest_fixed = original["fixed_random_forest_settings"]

    outer_split = StratifiedShuffleSplit(n_splits=1, test_size=0.20, random_state=seed)
    fit_indices, test_indices = next(outer_split.split(cells["cell_id"], cells["origin_batch"]))
    fit_cells, test_cells = cells.iloc[fit_indices], cells.iloc[test_indices]
    fit_ids, test_ids = fit_cells["cell_id"], test_cells["cell_id"]
    assert set(fit_ids).isdisjoint(test_ids)
    assert set(test_ids).isdisjoint(original["test_cells"])
    outer = make_fold(data, fit_ids, test_ids, features, target)

    splitter = StratifiedKFold(n_splits=3, shuffle=True, random_state=seed)
    inner_folds, validation_ids = [], []
    for fit, valid in splitter.split(fit_cells["cell_id"], fit_cells["origin_batch"]):
        inner_train = fit_cells.iloc[fit]["cell_id"]
        inner_valid = fit_cells.iloc[valid]["cell_id"]
        inner_folds.append(make_fold(data, inner_train, inner_valid, features, target))
        validation_ids.append(sorted(inner_valid))
    assert sorted(sum(validation_ids, [])) == sorted(fit_ids)

    with threadpool_limits(limits=threads):
        searches = {XGBOOST: tune_xgboost(inner_folds, seed, threads, n_trials)}
        print(f"Seed {seed}: completed {n_trials} XGBoost trials", flush=True)
        for name, grid in GRIDS.items():
            inputs = [baseline_inputs(fold, name == "Ridge Regression") for fold in inner_folds]
            candidates = []
            for params in ParameterGrid(grid):
                scores = [
                    per_cell_mae(fold, baseline_predict(name, fold, pair, params, seed, threads, forest_fixed))
                    for fold, pair in zip(inner_folds, inputs, strict=True)
                ]
                candidates.append({"parameters": params, "cv_battery_mae_pp": float(pd.concat(scores).mean())})
            searches[name] = candidates

        metrics = {}
        for name, candidates in searches.items():
            best = min(candidates, key=lambda row: row["cv_battery_mae_pp"])
            params = best["parameters"]
            if name == XGBOOST:
                predicted = xgb_predict(xgb_inputs(outer, threads), params, seed, threads)
            else:
                inputs = baseline_inputs(outer, name == "Ridge Regression")
                predicted = baseline_predict(name, outer, inputs, params, seed, threads, forest_fixed)
            metrics[name] = {**best, **evaluate(outer, predicted)}

    record = {
        "study_id": study_id, "seed": seed, "outer_train_cells": sorted(fit_ids),
        "outer_test_cells": sorted(test_ids), "inner_validation_cells": validation_ids,
        "outer_test_rows": len(outer.valid_y), "metrics": metrics, "searches": searches,
    }
    target_file = OUTPUT / f"seed_{seed}.json"
    temporary = target_file.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(record, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    temporary.replace(target_file)
    winner = min(metrics, key=lambda name: metrics[name]["outer_battery_mae_pp"])
    print(f"Seed {seed}: {winner} lowest at {metrics[winner]['outer_battery_mae_pp']:.3f} pp", flush=True)
    return record


def summarize(records):
    columns = ["cv_battery_mae_pp", "outer_battery_mae_pp", "outer_cycle_mae_pp", "outer_mse_pp_squared", "outer_r2"]
    rows = [
        {"seed": record["seed"], "model": name, "test_cells": len(record["outer_test_cells"]),
         "test_rows": record["outer_test_rows"], **{column: metrics[column] for column in columns}}
        for record in sorted(records, key=lambda item: item["seed"])
        for name, metrics in record["metrics"].items()
    ]
    scores = pd.DataFrame(rows)
    paired = scores.pivot(index="seed", columns="model", values="outer_battery_mae_pp")
    wins = paired.idxmin(axis=1).value_counts()
    grouped = scores.groupby("model")
    summary = grouped.agg(
        mean_battery_mae_pp=("outer_battery_mae_pp", "mean"),
        sd_battery_mae_pp=("outer_battery_mae_pp", "std"),
        min_battery_mae_pp=("outer_battery_mae_pp", "min"),
        max_battery_mae_pp=("outer_battery_mae_pp", "max"),
        mean_outer_mse_pp_squared=("outer_mse_pp_squared", "mean"),
        mean_outer_r2=("outer_r2", "mean"),
    ).sort_values("mean_battery_mae_pp")
    summary["split_wins"] = wins.reindex(summary.index, fill_value=0)
    scores.to_csv(OUTPUT / "seed_metrics.csv", index=False)
    summary.to_csv(OUTPUT / "summary.csv")

    fig, (left, right) = plt.subplots(1, 2, figsize=(10, 4.2), layout="constrained")
    x = np.arange(len(paired))
    colors = {XGBOOST: "#005A77", FOREST: "#AF5525", "Decision Tree": "#527663", "Ridge Regression": "#7B6689"}
    for name in summary.index:
        left.plot(x, paired[name], marker="o", color=colors[name], label=name)
    left.set(ylabel="Mean per-battery MAE (SOH points)", title="Error by held-out split")
    left.legend(frameon=False, fontsize=8)
    gap = paired[FOREST] - paired[XGBOOST]
    right.axhline(0, color="#647480", linestyle="--", linewidth=1)
    right.plot(x, gap, marker="o", color=colors[XGBOOST])
    right.set(ylabel="Random Forest MAE − XGBoost MAE", title="Paired difference by split")
    for ax in (left, right):
        ax.set_xticks(x, labels=paired.index.astype(str))
        ax.set_xlabel("Split and model seed")
        ax.grid(axis="y", alpha=0.22)
        ax.set_axisbelow(True)
    fig.savefig(OUTPUT / "seed_stability.png", dpi=170)
    plt.close(fig)
    print(summary.round(4).to_string(), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seeds", type=int, nargs="+", default=SEEDS)
    parser.add_argument("--trials", type=int, default=20)
    parser.add_argument("--workers", type=int, default=3)
    parser.add_argument("--threads", type=int, default=2)
    args = parser.parse_args()
    if min(args.trials, args.workers, args.threads) < 1 or len(set(args.seeds)) != len(args.seeds):
        parser.error("Use positive run settings and distinct seeds.")

    audit = json.loads((DATASET.parent / "dataset_audit.json").read_text(encoding="utf-8"))
    data_hash = hashlib.sha256(DATASET.read_bytes()).hexdigest()
    if data_hash != audit["csv_sha256"]:
        raise ValueError("Dataset differs from the audited CSV.")
    digest = hashlib.sha256(Path(__file__).read_bytes())
    digest.update((ORIGINAL_RESULTS / "run_details.json").read_bytes())
    digest.update(f"{data_hash}:{args.trials}:{args.threads}:{xgb.__version__}".encode())
    study_id = digest.hexdigest()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    records, pending = [], []
    for seed in args.seeds:
        saved = OUTPUT / f"seed_{seed}.json"
        if saved.exists():
            record = json.loads(saved.read_text(encoding="utf-8"))
            if record.get("study_id") == study_id:
                records.append(record)
                continue
        pending.append(seed)
    print(f"Starting {len(pending)} seeds, reusing {len(records)} completed seeds", flush=True)
    if pending:
        with ProcessPoolExecutor(max_workers=min(args.workers, len(pending))) as pool:
            futures = {pool.submit(run_seed, seed, args.trials, args.threads, study_id): seed for seed in pending}
            for future in as_completed(futures):
                records.append(future.result())
    summarize(records)


if __name__ == "__main__":
    main()
