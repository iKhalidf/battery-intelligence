"""Rebuild the paper figures from the project CSV files."""
from pathlib import Path

import matplotlib
import numpy as np
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D

ROOT = Path(__file__).resolve().parents[1]
RESULTS = ROOT / "results"
OUTPUT = ROOT / "paper" / "figures"
XGB = "Bayesian-tuned XGBoost"
RF = "Random Forest"
BLUE = "#006582"
RUST = "#BC501B"
INK = "#192D38"
GRID = "#D9E1E5"

plt.rcParams.update({
    "font.size": 7.6, "axes.labelsize": 8, "axes.titlesize": 8.6,
    "axes.titleweight": "bold", "axes.titlelocation": "left",
    "axes.spines.top": False, "axes.spines.right": False,
    "axes.edgecolor": "#91A3AA", "axes.linewidth": 0.55, "axes.axisbelow": True,
    "axes.labelcolor": INK, "text.color": INK, "xtick.color": INK, "ytick.color": INK,
    "grid.color": GRID, "grid.linewidth": 0.45, "xtick.major.size": 2.5,
    "ytick.major.size": 2.5, "legend.frameon": False, "legend.fontsize": 7.3,
    "pdf.fonttype": 42, "pdf.compression": 9,
})


def save(fig, name):
    fig.savefig(OUTPUT / f"{name}.pdf", bbox_inches="tight", pad_inches=0.02, dpi=350)
    plt.close(fig)


def degradation():
    cycles = pd.read_csv(ROOT / "data/battery_soh_cycles.csv")
    fig, ax = plt.subplots(figsize=(3.02, 1.62))
    for split, color, alpha in [("train", BLUE, 0.23), ("test", RUST, 0.63)]:
        for _, cell in cycles[cycles.split.eq(split)].groupby("cell_id"):
            ax.plot(cell.cycle_number, cell.soh_percent, color=color, lw=0.48, alpha=alpha)
    ax.set(xlabel="Cycle number", ylabel="Measured SOH (%)", xlim=(0, 2260), ylim=(74, 101))
    ax.set_xticks(np.arange(0, 2100, 500))
    ax.grid(axis="y")
    ax.legend(handles=[Line2D([], [], color=BLUE, label="Training (99)"),
                       Line2D([], [], color=RUST, label="Test (25)")],
              loc="upper center", bbox_to_anchor=(0.5, 1.23), ncols=2, handlelength=1.3, borderpad=0.06)
    save(fig, "degradation")


def case_studies():
    data = pd.read_csv(RESULTS / "holdout_predictions.csv")
    errors = pd.read_csv(RESULTS / "holdout_battery_mae.csv", index_col="cell_id")[XGB].sort_values()
    fig, axes = plt.subplots(1, 2, figsize=(6.38, 1.75), sharey=True)
    fig.subplots_adjust(wspace=0.16)
    cases = [("Median error", errors.index[len(errors)//2]), ("Largest error", errors.index[-1])]
    for ax, (label, cell_id) in zip(axes, cases):
        cell = data[data.cell_id.eq(cell_id)]
        ax.plot(cell.cycle_number, cell[XGB], color=RUST, lw=0.8, label="XGBoost")
        ax.plot(cell.cycle_number, cell.soh_percent, color=BLUE, lw=1.2, label="Measured")
        ax.set(xlabel="Cycle number", ylim=(73.5, 101.5), xlim=(0, cell.cycle_number.max()+1))
        ax.set_title(f"{cell_id}   ·   {label} ({errors[cell_id]:.2f} points)")
        ax.grid(axis="y")
    axes[0].set_ylabel("SOH (%)")
    axes[0].legend(loc="lower left", borderpad=0.25)
    axes[1].set_xticks([0, 40, 80, 120, 160])
    save(fig, "case_studies")


def features():
    scores = pd.read_csv(RESULTS / "feature_comparison.csv").set_index("feature_set")
    values = scores.loc[["Cycle number only", "All predictors", "Fold-selected predictors"],
                        "cv_battery_mae_pp"]
    fig, ax = plt.subplots(figsize=(2.25, 0.95))
    bars = ax.barh(["Cycle only", "All 13", "Selected 7"], values, height=0.5,
                   color=["#8299A6", BLUE, BLUE])
    ax.bar_label(bars, fmt="%.3f", padding=3, fontsize=7.2)
    ax.invert_yaxis()
    ax.set(xlim=(0, 3.35), xlabel="Validation MAE (SOH points)", xticks=[0, 1, 2, 3])
    ax.grid(axis="x")
    save(fig, "feature_sets")


def attribution():
    values = pd.read_csv(RESULTS / "xgboost_shap_importance.csv").set_index("feature").iloc[:, 0]
    names = {
        "cycle_number": "Cycle number", "charge_time_min": "Charge time",
        "resistance_ohm": "Resistance", "temperature_min_c": "Min. temperature",
        "temperature_mean_c": "Mean temperature", "temperature_max_c": "Max. temperature",
        "temperature_range_c": "Temperature range",
        "charge_time_prior10_median_min": "Median charge time",
        "resistance_prior10_median_ohm": "Median resistance",
        "temperature_prior10_median_c": "Median temperature",
        "charge_time_vs_prior10_min": "Charge time change",
        "resistance_vs_prior10_ohm": "Resistance change",
        "temperature_vs_prior10_c": "Temperature change",
    }
    assert set(names) == set(values.index)
    values = values.rename(index=names).sort_values()
    fig, ax = plt.subplots(figsize=(2.1, 1.95))
    ax.barh(values.index, values, height=0.6, color=BLUE)
    ax.set(xlabel="Mean |SHAP| (SOH points)", xlim=(0, 2.0))
    ax.grid(axis="x")
    save(fig, "attribution")


def seed_comparison():
    scores = pd.read_csv(RESULTS / "seed_stability/seed_metrics.csv")
    paired = scores.pivot(index="seed", columns="model", values="outer_battery_mae_pp")
    fig, ax = plt.subplots(figsize=(2.94, 1.34))
    y = np.arange(len(paired))
    ax.hlines(y, paired[XGB], paired[RF], color="#91A3AA", lw=1.2)
    ax.scatter(paired[RF], y, facecolors="white", edgecolors=RUST, s=24, lw=1.1, label=RF, zorder=2)
    ax.scatter(paired[XGB], y, color=BLUE, marker="D", s=11, label="XGBoost", zorder=3)
    ax.set(yticks=y, yticklabels=paired.index, ylabel="Seed", xlim=(0.92,1.33),
           xlabel="Mean per-cell MAE (SOH points)", ylim=(4.5,-0.55))
    ax.grid(axis="x")
    ax.legend(ncols=2, loc="lower center", bbox_to_anchor=(0.5, 0.99), borderaxespad=0)
    save(fig, "seeds")


def peers():
    scores = pd.read_csv(RESULTS / "audit/peer_removal.csv").sort_values("remove_peers", ascending=False)
    fig, ax = plt.subplots(figsize=(3.02, 2.28))
    y = np.arange(len(scores))
    ax.hlines(y, scores.control, scores.remove_peers, color="#91A3AA", lw=1.15)
    ax.scatter(scores.control, y, s=18, facecolors="white", edgecolors=BLUE,
               lw=1.1, label="Remove other cells", zorder=2)
    ax.scatter(scores.remove_peers, y, s=10, color=RUST, marker="D",
               label="Remove peers", zorder=3)
    ax.set(yticks=y, yticklabels=scores.cell_id, ylim=(len(y)-0.45, -0.65),
           xlim=(0, 8.1), xlabel="Cell MAE (SOH points)")
    ax.grid(axis="x")
    ax.legend(ncols=2, loc="lower center", bbox_to_anchor=(.5, 1), handletextpad=.12,
              columnspacing=.65, borderaxespad=0)
    save(fig, "peers")


def bin_rows():
    df = pd.read_csv(RESULTS / "audit/cell_bins.csv")
    lines = []
    for axis, title in [("soh", "Measured SOH"), ("life", "Fraction of recorded life")]:
        rows = df[df.axis.eq(axis)]
        lines.append(r"\midrule")
        lines.append(r"\multicolumn{7}{@{}l}{\textit{" + title + r" (\%)}} \\")
        labels = rows.bin.unique()
        for label in labels[::-1] if axis == "soh" else labels:
            group = rows[rows.bin.eq(label)].set_index("model")
            row = group.loc["full"]
            name = label.replace("-", "--").replace("<=80", r"$\leq 80$").replace(">95", "$>95$")
            values = [name, str(row.cells), f"{row.cycles:,}", f"{row.label_sd:.2f}"]
            for model in ["full", "cycle", "median"]:
                x = group.loc[model]
                values.append(f"{x.mae:.2f} [{x.low:.2f}, {x.high:.2f}]")
            lines.append(" & ".join(values) + r" \\")
    lines = [r"\newcommand{\binrows}{%", *lines, "}"]
    (OUTPUT / "bins.tex").write_text("\n".join(lines) + "\n", encoding="ascii")


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    degradation()
    features()
    attribution()
    seed_comparison()
    case_studies()
    peers()
    bin_rows()
