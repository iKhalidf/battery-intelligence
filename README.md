[![Battery Intelligence — Lithium-ion state of health estimation](.github/cover.png)](https://battery-intelligence-mu.vercel.app/)

<p align="center">
  Course project for <strong>CEAI 321 · Introduction to Machine Learning</strong> · University of Jeddah · Fall 2026
</p>

<p align="center">
  <a href="paper/main.pdf">Paper</a> ·
  <a href="https://battery-intelligence-mu.vercel.app/">Slides</a> ·
  <a href="battery_soh_experiment.ipynb">Notebook</a> ·
  <a href="data/">Data</a> ·
  <a href="results/">Results</a> ·
  <a href="https://github.com/iKhalidf/battery-intelligence/releases/latest">Downloads</a>
</p>

**124 cells · 100,456 cycles · 13 predictors**

At cycle 400, battery health ranged from **85.6% to 98.2%**. Adding sensor readings and recent history cut XGBoost’s [validation error](results/feature_comparison.csv) by **57.8%** versus cycle count alone.

On 25 unseen cells, [mean absolute error](results/holdout_metrics.csv) was **1.131** SOH points for XGBoost and **1.168** for random forest. The [five additional splits](results/seed_stability/summary.csv) showed no consistent winner.

At charge completion, XGBoost averaged **1.120** points on the original holdout and **1.194** on [25 cells from 14 unseen protocols](results/audit/). Only nine original test cells reached 80% SOH or below.

<details>
<summary>Reproduce the study</summary>

Use Python 3.12. The [processed dataset](data/battery_soh_cycles.csv) is included.

```sh
python -m pip install -r requirements-modeling.txt
python presentation/tools/verify_data.py
```

Run [the notebook](battery_soh_experiment.ipynb) from the repository root, then rebuild the repeated splits and figures.

```sh
python run_seed_stability.py
python run_audit.py
python verify_audit.py
python make_report_figures.py
python paper/figures.py
```

[Data preparation](data/README.md) · [Model settings](results/run_details.json) · [LaTeX](paper/main.tex) · [Presentation](presentation/README.md)

</details>
