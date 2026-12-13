"""Rebuild the storyboard evidence from the study artifacts. Run with Python 3."""
import json
from pathlib import Path
import hashlib
import pandas as pd
import numpy as np

here = Path(__file__).resolve().parents[1]
root = here.parent
paper = (root / 'paper/main.tex').read_text(encoding='utf-8')
def read(path):
    return json.loads((root / path).read_text(encoding='utf8'))
def table(path):
    return pd.read_csv(root / path)
def in_paper(*values):
    for value in values:
        assert str(value) in paper, value
csv = 'data/battery_soh_cycles.csv'
audit = read('data/dataset_audit.json')
run = read('results/run_details.json')
digest = hashlib.sha256((root / csv).read_bytes()).hexdigest()
assert digest == run['data_sha256'] == audit['csv_sha256']
df = table(csv)
out = {'paper':'paper/main.pdf', 'paperSource':'paper/main.tex', 'cycleCsvSha256':digest,
       'units':{'pp':'SOH percentage points','pp2':'squared SOH percentage points','R2':'dimensionless'}}
def evidence(key, slides, context, files, **values):
    out[key] = dict(slides=slides, context=context, sources=files, **values)

at400 = df[df.cycle_number == 400]
low, high = at400.soh_percent.min(), at400.soh_percent.max()
assert len(at400) == at400.cell_id.nunique() == 121
assert (round(low,1), round(high,1)) == (85.6,98.2)
in_paper('cycle 400','85.6','98.2','121 cells')
evidence('range',[2],'Measured endpoints across cells observed at cycle 400. Fill levels are illustrative.',
         ['paper §1',csv],cycle=400,cells=len(at400),minPercent=round(low,1),maxPercent=round(high,1),
         endpoints=at400.loc[[at400.soh_percent.idxmin(),at400.soh_percent.idxmax()],['cell_id','soh_percent']].to_dict('records'))
assert (len(df),df.cell_id.nunique()) == (100456,124)
in_paper('100,456','124 cells','72 fast-charging protocols')
policies = table('data/cell_protocols.csv')
assert set(policies.cell_id)==set(df.cell_id) and policies.protocol.nunique()==68
in_paper('68 distinct triples')
evidence('dataset',[3],'Distinct charging settings in retained cells, grouped by C-rates and switch state of charge.',
         ['paper §3.3',csv,'data/cell_protocols.csv'],cells=df.cell_id.nunique(),cycles=len(df),protocols=68)
features = audit['feature_columns']
assert features == run['features'] and len(features)==13 and sum('prior10' in v for v in features)==6
assert (audit['nominal_capacity_ah'],audit['history_cycles'],audit['min_history_measurements']) == (1.1,10,3)
in_paper('1.1','13-feature')
evidence('inputs',[4,5],'SOH (%) = discharge capacity / nominal capacity × 100. Direct capacities excluded. History uses prior observations only.',
         ['paper §3.1–3.2','data/dataset_audit.json','results/run_details.json'],nominalAh=1.1,percentFactor=100,
         currentFeatures=7,historicalFeatures=6,totalPredictors=len(features),priorCycles=10,minValidObservations=3,features=features)
dev, test = [df[df.split==s] for s in ['train','test']]
folds = list(run['validation_cells_by_fold'].values())
assert set(test.cell_id)==set(run['test_cells']) and not set(test.cell_id).intersection(dev.cell_id)
assert len(folds)==5 and sorted(sum(folds,[]))==sorted(dev.cell_id.unique())
assert [len(f) for f in folds]==[20,20,20,20,19]
assert run['xgboost_trials']==40
in_paper('40 trials')
assert (len(dev),len(test),dev.cell_id.nunique(),test.cell_id.nunique())==(79822,20634,99,25)
in_paper('79,822','20,634','99 cells','25 cells')
evidence('split',[6],'Cell-disjoint, grouped validation on development cells only. Each cell occurs once in the validation folds.',
         ['paper §3.3',csv,'results/run_details.json'],trainingCells=99,trainingCycles=len(dev),testCells=25,testCycles=len(test),folds=len(folds),foldSizes=[len(f) for f in folds],seed=run['seed'])
pred = table('results/holdout_predictions.csv')
metrics = table('results/holdout_metrics.csv')
xgb,rf = 'Bayesian-tuned XGBoost','Random Forest'
assert len(pred)==len(test) and set(pred.cell_id)==set(test.cell_id)
scores=[]
for row in metrics.itertuples():
    err = pred[row.model]-pred.soh_percent
    scores_raw = [err.abs().groupby(pred.cell_id).mean().mean(), (err**2).mean(), 1-(err**2).sum()/((pred.soh_percent-pred.soh_percent.mean())**2).sum()]
    np.testing.assert_allclose(scores_raw,[row.test_battery_mae_pp,row.test_mse_pp_squared,row.test_r2],atol=1e-5)
    mae,mse,r2 = ['%.3f'%s for s in scores_raw]
    in_paper(f'{mae} & {mse} & {r2}')
    scores.append(dict(model=row.model,mae_pp=mae,mse_pp2=mse,R2=r2))
assert len(scores)==4
evidence('models',[7,8,18],'Held-out test. MAE averages the per-cell errors equally. MSE and R² pool all test cycles.',
         ['paper §3 and §4.1','results/holdout_metrics.csv','results/holdout_predictions.csv','results/run_details.json'],modelCount=len(scores),xgboostTrials=run['xgboost_trials'],scores=scores)
bat = table('results/holdout_battery_mae.csv')
diff = (bat[rf]-bat[xgb]).to_numpy()
assert len(diff)==25
ci = np.quantile(np.random.default_rng(42).choice(diff,(5000,len(diff))).mean(axis=1),[.025,.975])
assert np.allclose(np.round([diff.mean(),*ci],3),[.037,-.063,.122])
in_paper('0.037','-0.063','0.122','5,000','95')
evidence('uncertainty',[9],'Random forest minus XGBoost MAE on the same held-out cells. Paired percentile bootstrap includes zero.',
         ['paper §4.1','results/holdout_battery_mae.csv'],difference_pp=round(diff.mean(),3),CI_percent=95,
         interval_pp=ci.round(3).tolist(),resamples=5000,pairedCells=len(diff),bootstrapSeed=42)
rep=table('results/seed_stability/seed_metrics.csv').pivot(index='seed',columns='model',values='outer_battery_mae_pp')
assert list(rep.index)==[101,202,303,404,505]
summary={}
for model in rep:
    mean,sd = ['%.3f'%s for s in (rep[model].mean(),rep[model].std())]
    in_paper(mean,sd)
    summary[model]=dict(mean_pp=mean,sampleSD_pp=sd)
in_paper('79 cells','20 for evaluation','three inner folds','20 trials')
evidence('repeats',[9],'Additional splits within the 99 development cells. Outer cell-weighted MAE, descriptive only.',
         ['paper §3 and §4.2','results/seed_stability/seed_metrics.csv'],splits=len(rep),fitCells=79,evaluationCells=20,innerFolds=3,xgboostTrials=20,
         bySeed_pp=rep.reset_index().to_dict('records'),summary=summary)
feat=table('results/feature_comparison.csv')
v=feat.cv_battery_mae_pp.to_numpy()
reduction=round(100*(1-v[1]/v[0]),1)
assert reduction==57.8 and list(feat.features)==[1,13,7]
assert len({tuple(sorted(f)) for f in run['fold_selected_features'].values()})==1
in_paper(reduction,*['%.3f'%n for n in v])
evidence('ablation',[10,18],'Grouped five-fold validation, fixed XGBoost configuration. Reduction compares all predictors with cycle number alone. Selected set evaluated only in validation.',
         ['paper §4.4','results/feature_comparison.csv','results/run_details.json'],reductionPercent=reduction,
         rows=[dict(features=int(row.features),name=row.feature_set,validationMAE_pp='%.3f'%row.cv_battery_mae_pp) for row in feat.itertuples()])
shap=table('results/xgboost_shap_importance.csv')
assert set(shap.feature)==set(features)
in_paper('100 randomly sampled cycles','2,500',*['%.3f'%s for s in shap.mean_absolute_shap_pp[:4]])
evidence('importance',[11],'Mean absolute TreeSHAP attribution to XGBoost predictions, weighted equally by cell. Not causal. Change = current value minus prior median.',
         ['paper Fig. 5','results/xgboost_shap_importance.csv'],testCells=25,cyclesPerCell=100,sampledCycles=2500,values=shap.to_dict('records'))
curve=pred[pred.cell_id=='b2c1'].sort_values('cycle_number')
last=curve.iloc[-1]
m,p=last.soh_percent,last[xgb]
assert last.cycle_number==170 and (round(m,2),round(p,2),round(p-m,2))==(75.14,86.66,11.52)
in_paper('75.14','86.66','cycle 170')
evidence('failure',[12,18],'Held-out cell b2c1. Final error = XGBoost estimate minus measured SOH. Curve uses recorded cycle numbers.',
         ['paper §4.3','results/holdout_predictions.csv'],cell='b2c1',cycle=170,measuredPercent=round(m,2),estimatedPercent=round(p,2),
         overestimate_pp=round(p-m,2),curveColumns=['cycle','measuredPercent','estimatedPercent'],curve=curve[['cycle_number','soh_percent',xgb]].values.tolist())
audit_dir = 'results/audit/'
splits = table(audit_dir+'splits.csv')
held = splits.protocol_fold.eq(0)
assert held.sum()==25 and splits.loc[held,'protocol'].nunique()==14
assert splits.groupby('protocol').protocol_fold.nunique().max()==1
assert splits.loc[splits.cell_fold==0,'protocol'].isin(splits.loc[splits.cell_fold!=0,'protocol']).sum()==13
scores = {}
for scheme in ['cell','protocol']:
    frame = table(audit_dir+scheme+'_metrics.csv').set_index('variant')
    assert frame.loc['pre_discharge','inputs']==8
    scores[scheme] = {key:dict(cv=round(row.cv_mae,3),test=round(row.outer_battery_mae_pp,3))
                      for key,row in frame.iterrows() if key in ['full','policy','cycle','no_time','change_only_time','pre_discharge']}
    for row in scores[scheme].values():
        in_paper(*(f'{v:.3f}' for v in row.values()))
evidence('transfer',[14,15,16,18],'XGBoost per-cell MAE. Each split was tuned separately.',
         ['paper Table 2',audit_dir+'cell_metrics.csv',audit_dir+'protocol_metrics.csv',audit_dir+'splits.csv'],
         protocols=14,cells=25,inputs=8,**scores)
bins = table(audit_dir+'cell_bins.csv').query("model=='full'")
soh = bins.query("axis=='soh'").iloc[::-1]
life = bins.query("axis=='life'")
assert soh.cycles.sum()==life.cycles.sum()==20634
assert soh.iloc[-1].cells==9 and soh.iloc[-1].cycles==260
evidence('late',[13,18],'Equal-cell MAE with 95% cell-bootstrap intervals, original holdout.',
         ['paper Table 3',audit_dir+'cell_bins.csv'],
         rows=soh[['bin','cells','cycles','mae','low','high']].round(2).to_dict('records'),
         first=round(life.iloc[0].mae,2),last=round(life.iloc[-1].mae,2))
cal = table(audit_dir+'normalization.csv')
assert cal.test.eq(20492).all() and cal.train.eq(79261).all()
cal = cal.pivot(index='model',columns='target',values='outer_battery_mae_pp').round(3)
cal = cal.loc[[xgb,rf,'Decision Tree','Ridge Regression']].reset_index()
for row in cal.itertuples():
    in_paper(f'{row.soh_percent:.3f} & {row.relative:.3f}')
evidence('calibration',[17],'Both targets use the same cells and cycles after cycle 6.',
         ['paper Table 4',audit_dir+'normalization.csv'],rows=cal.to_dict('records'))
(here/'src/manifest.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print('Verified all storyboard claims and reconstructed test scores.')
