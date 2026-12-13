# Cycle data

[100,456 cycles](battery_soh_cycles.csv) · 124 cells · 13 predictors · [Audit](dataset_audit.json)

**SOH (%)** = 100 × discharge capacity (Ah) / 1.1 Ah. The reference is nominal capacity, so SOH can exceed 100%.

| Inputs | Measurements |
| --- | --- |
| Current cycle | Cycle count, resistance, charge time, mean, minimum, maximum and range of temperature |
| History | Prior median and change from that median for resistance, charge time and mean temperature |

Each median uses up to ten earlier cycles from the same cell and requires three valid readings. Missing measurements stay empty. Zero resistance and charge times outside (0, 60] minutes are missing.

The split reserves 25 cells for testing. Five grouped folds use the other 99. Cell ID, batch, split and capacity are excluded from model inputs.

[Cell protocols](cell_protocols.csv) records both C-rates and the switch state of charge. The study reports 72 policies. The 124 retained cells have 68 distinct parameter triples after merging identical settings across batches. We ignore the batch-three format suffix, read the final 5 in b2c12 as 5C and retain the original policy for each continued cell.

## Rebuild

```sh
python -m pip install -r requirements.txt
python prepare_dataset.py
python prepare_protocols.py
```

The script reads batch summaries using HTTP range requests, joins continued cells and removes incomplete or noisy records. It excludes 41 nonpositive capacities and four readings above 120% SOH.

## Source

Adapted from [Severson et al. (2019)](https://doi.org/10.1038/s41560-019-0356-8), Stanford–MIT–Toyota Research Institute. The derived table adds cycle features, history, SOH labels and cell splits.

[Original data](https://data.matr.io/1/) · [Authors’ loader](https://github.com/rdbraatz/data-driven-prediction-of-battery-cycle-life-before-capacity-degradation) · [BSEBench mirror](https://huggingface.co/datasets/bsebench-org/severson-2019-raw/tree/2798242b46a3100ac93f7e63b08c65a3d90d5848) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
