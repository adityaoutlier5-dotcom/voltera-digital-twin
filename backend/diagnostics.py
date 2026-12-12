import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.linear_model import LinearRegression

class Diagnostics:
    def __init__(self):
        rng = np.random.default_rng(42)
        # Synthetic normalized sensor residuals, NOT industrial training data.
        training=rng.normal(0,1,(1200,3))
        self.detectors = [IsolationForest(n_estimators=100, contamination=.02, random_state=42).fit(training[:,i:i+1]) for i in range(3)]

    def evaluate(self, snapshot, history):
        residuals = np.array([[snapshot.get('voltage_residual_v',0)/.02,
            snapshot.get('temperature_residual_c',0)/.5, (snapshot.get('vibration_mm_s',1.2)-1.2)/.2]])
        # Per-channel detection prevents a severe single-axis excursion being
        # diluted by two residuals at their nominal centres.
        anomaly = any(model.predict(residuals[:,i:i+1])[0] == -1 for i,model in enumerate(self.detectors))
        forecasts=[]
        if len(history)>=10:
            rows=history[-120:]; times=np.array([x['timestamp'] for x in rows]); x=(times-times[-1]).reshape(-1,1)
            if np.ptp(times)>0:
                for key in ['hydrogen_kg_h','power_kw']:
                    y=np.array([r[key] for r in rows]); model=LinearRegression().fit(x,y)
                    forecasts.append({'metric':key,'value':max(0,float(model.predict([[60]])[0])), 'horizon_seconds':60,
                                      'fit_rmse':float(np.sqrt(np.mean((model.predict(x)-y)**2)))})
        return {'training':'Demonstration only: Isolation Forest trained on synthetic residuals; linear trends fitted to this simulated session.',
                'anomaly':anomaly,'anomaly_score':max(float(-model.score_samples(residuals[:,i:i+1])[0]) for i,model in enumerate(self.detectors)),
                'forecasts':forecasts,'rul':None,'maintenance':'Inspect the simulated compressor vibration scenario.' if anomaly else 'No anomaly in the demonstration residuals.',
                'limitation':'No validated remaining useful life or failure probability. Forecasts are local linear extrapolations, not calibrated predictions.'}
