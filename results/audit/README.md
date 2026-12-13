# SOH checks

[Cell holdout](cell_metrics.csv) · [Unseen protocols](protocol_metrics.csv) · [Capacity references](normalization.csv) · [SOH and life bins](cell_bins.csv)

In [splits](splits.csv), 0 denotes the test set and 1–5 denote validation folds. Both experiments use 99 training and 25 test cells. Two test cells overlap. The [protocol search](protocol_search.json) uses only its own training groups.

| XGBoost inputs | Cell test MAE | Protocol test MAE |
| --- | ---: | ---: |
| Cycle | 2.629 | 2.812 |
| Protocol | 3.717 | 3.474 |
| No charge time | 1.433 | 1.642 |
| Restore time change only | 1.128 | 1.324 |
| Full cycle | 1.131 | 1.197 |
| Charge completion | 1.120 | 1.194 |

MAE gives each cell equal weight. Intervals resample contributing cells 5,000 times within each bin. Label SD and pooled MAE weight cycles equally. The [second holdout](protocol_bins.csv) uses the same bin definitions. Recorded life ends at the last retained cycle.

[Matched CV](matched_cv.csv) uses the same 99 cells with fixed XGBoost defaults. [Peer removal](peer_removal.csv) compares removing protocol peers with removing other cells matched by batch and count. [Complete removal](matched_holdout.csv) excludes all shared settings simultaneously, leaving 61 training cells.

Both saved charge-completion models use nominal SOH. Each retains the training split indicated by its filename. Supply the eight named columns in the model’s feature order, with histories computed as in [preparation](../../prepare_dataset.py).

```python
import xgboost as xgb

model = xgb.Booster(model_file="results/audit/protocol_pre_discharge.ubj")
soh = model.inplace_predict(cycles[model.feature_names].astype("float32"))
```

From the project root, run `python run_audit.py` to refit or `python verify_audit.py` to check saved results.
