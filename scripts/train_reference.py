"""Local noncommercial NORCE research demo. See docs/ALARMS.md."""
import os
os.environ["OMP_NUM_THREADS"]="2"
from pathlib import Path
import hashlib
import json
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor

root=Path(__file__).resolve().parents[1]
def read(n):
    path=root/'docs'/'upstream-audit'/f'test{n}_subset.csv'
    if path.open(encoding='utf8').readline().strip()!='PS-I-MON,H-P1,O-P1,T-ELY-CH1,CV-mean':
        raise ValueError('Unexpected feature order')
    raw=np.genfromtxt(path,delimiter=',',skip_header=1)
    mask=np.isfinite(raw).all(axis=1)&(raw[:,0]>1)&(raw[:,4]>1)
    rows=raw[mask]
    return rows,dict(raw=len(raw),kept=len(rows),sha256=hashlib.sha256(path.read_bytes()).hexdigest())

def main():
    train,meta=read(4)
    model=HistGradientBoostingRegressor(max_iter=100,random_state=42,early_stopping=False)
    model.fit(train[:,:4],train[:,4])
    result=dict(training=meta,temp95=float(np.percentile(train[:,3],95)),tests=[])
    for n in (2,3):
        rows,stats=read(n)
        predicted=model.predict(rows[:,:4])
        error=predicted-rows[:,4]
        stats.update(test=n,mae=float(np.mean(abs(error))),rmse=float(np.sqrt(np.mean(error**2))))
        print(n,stats)
        # Ordered samples, no assumption about original sampling interval.
        idx=np.linspace(0,len(rows)-1,240,dtype=int)
        stats['trace']=np.column_stack((rows,predicted))[idx].round(6).tolist()
        result['tests'].append(stats)
    print(meta,result['temp95'])
    (root/'backend'/'reference.local.json').write_text(json.dumps(result,allow_nan=False),encoding='utf8')

if __name__=='__main__':
    main()
