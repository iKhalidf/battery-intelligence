"""Render the dataset overview and feature-set comparison from saved results."""

from pathlib import Path

import matplotlib
import pandas as pd

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.lines import Line2D


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "results" / "figures"
INK = "#182B3A"
BLUE = "#126280"
ORANGE = "#A64F21"
GRAY = "#9AAAB3"


def save_figure(figure, name):
    figure.savefig(OUTPUT / f"{name}.png", dpi=240, facecolor="white")
    figure.savefig(OUTPUT / f"{name}.pdf", facecolor="white")
    plt.close(figure)


def plot_trajectories():
    cycles = pd.read_csv(
        ROOT / "data" / "battery_soh_cycles.csv",
        usecols=["cell_id", "split", "cycle_number", "soh_percent"],
    )
    fig, ax = plt.subplots(figsize=(8.8, 4.5), layout="constrained")
    cohort_styles = [
        ("train", "Training", BLUE, 0.26),
        ("test", "Held-out", ORANGE, 0.56),
    ]
    legend = []
    for split, name, color, alpha in cohort_styles:
        cohort = cycles[cycles["split"].eq(split)]
        for _, cell in cohort.groupby("cell_id"):
            cell = cell.sort_values("cycle_number")
            ax.plot(cell["cycle_number"], cell["soh_percent"], color=color, alpha=alpha, linewidth=0.68)
        count = cohort["cell_id"].nunique()
        legend.append(Line2D([0], [0], color=color, linewidth=1.8, label=f"{name} · {count} cells"))

    ax.set(
        title="Observed state-of-health trajectories",
        xlabel="Cycle number",
        ylabel="Measured SOH (%)",
        xlim=(0, cycles["cycle_number"].max() * 1.02),
        ylim=(74, 101),
    )
    ax.legend(handles=legend, loc="upper right", frameon=False, fontsize=9)
    ax.grid(axis="y", color="#DDE5E9", linewidth=0.7)
    ax.set_axisbelow(True)
    save_figure(fig, "soh_trajectories")


def plot_feature_sets():
    scores = pd.read_csv(ROOT / "results" / "feature_comparison.csv").set_index("feature_set")
    order = ["Cycle number only", "All predictors", "Fold-selected predictors"]
    selected = scores.loc[order]
    labels = [
        f"{name} ({count} {'feature' if count == 1 else 'features'})"
        for name, count in zip(order, selected["features"], strict=True)
    ]

    fig, ax = plt.subplots(figsize=(8.8, 3.3), layout="constrained")
    bars = ax.barh(labels, selected["cv_battery_mae_pp"], color=[GRAY, BLUE, BLUE], height=0.54)
    ax.invert_yaxis()
    ax.bar_label(bars, fmt="%.3f", padding=7, fontsize=10, color=INK)
    ax.set(
        title="XGBoost error by feature set",
        xlabel="Mean per-battery MAE in grouped cross-validation (SOH percentage points)",
        xlim=(0, selected["cv_battery_mae_pp"].max() * 1.17),
    )
    ax.grid(axis="x", color="#DDE5E9", linewidth=0.7)
    ax.set_axisbelow(True)
    save_figure(fig, "xgboost_feature_set_comparison")


if __name__ == "__main__":
    plt.rcParams.update({
        "axes.spines.top": False,
        "axes.spines.right": False,
        "axes.edgecolor": "#8A9BA7",
        "axes.labelcolor": INK,
        "axes.titlecolor": INK,
        "axes.titlesize": 15,
        "axes.titleweight": "bold",
        "axes.titlelocation": "left",
        "font.family": "DejaVu Sans",
        "font.size": 10,
        "pdf.fonttype": 42,
        "text.color": INK,
        "xtick.color": INK,
        "ytick.color": INK,
    })
    OUTPUT.mkdir(parents=True, exist_ok=True)
    plot_trajectories()
    plot_feature_sets()
