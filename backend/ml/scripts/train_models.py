import pandas as pd
import numpy as np
import os
import joblib
import json
from datetime import datetime
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import mean_absolute_error, mean_squared_error, mean_absolute_percentage_error, r2_score
import lightgbm as lgb
from prophet import Prophet
from prophet.serialize import model_to_json, model_from_json

print("Starting Machine Learning Pipeline...")

# 1. Data Loading & Preprocessing
data_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dataset', 'kuliyapitiya_client_sales_data.csv')
if not os.path.exists(data_path):
    print(f"Error: Client dataset not found at {data_path}. Please place the client data CSV in the dataset folder.")
    exit(1)

df = pd.read_csv(data_path)
print(f"Dataset loaded with {len(df)} rows.")

# Preprocessing
df['Date'] = pd.to_datetime(df['Date'])
df.sort_values('Date', inplace=True)
df.ffill(inplace=True) # basic NA fill if any
df.drop_duplicates(inplace=True)

# Feature Engineering
df['Year'] = df['Date'].dt.year  # type: ignore
df['Month'] = df['Date'].dt.month  # type: ignore
df['DayOfWeek'] = df['Date'].dt.dayofweek  # type: ignore

# Label Encoding
categorical_cols = ['Client_Name', 'Product_ID', 'Product_Name', 'Season', 'Festival_Holiday']
encoders = {}
for col in categorical_cols:
    le = LabelEncoder()
    df[col + '_Encoded'] = le.fit_transform(df[col])  # type: ignore
    encoders[col] = le

# 2. Train-Test Split (80/20 Time-based)
split_index = int(len(df) * 0.8)
train_df = df.iloc[:split_index].copy()
test_df = df.iloc[split_index:].copy()

print(f"Train set size: {len(train_df)}, Test set size: {len(test_df)}")

# Features for Demand Prediction
features = ['Product_ID_Encoded', 'Client_Name_Encoded', 'Temperature_C', 'Rainfall_mm', 
            'Season_Encoded', 'Festival_Holiday_Encoded', 'Promotion', 'Year', 'Month', 'DayOfWeek']
target = 'Sales_Quantity'

X_train = train_df[features]
y_train = train_df[target]
X_test = test_df[features]
y_test = test_df[target]

# Feature Scaling
scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

# 3. Model Training & Evaluation function
def evaluate_model(name, y_true, y_pred):
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    mape = mean_absolute_percentage_error(y_true, y_pred)
    r2 = r2_score(y_true, y_pred)
    print(f"\n--- {name} Evaluation ---")
    print(f"MAE:  {mae:.2f}")
    print(f"RMSE: {rmse:.2f}")
    print(f"MAPE: {mape:.2f}")
    print(f"R2:   {r2:.2f}")

# A. LightGBM (Demand Prediction)
print("\nTraining LightGBM Model...")
lgb_model = lgb.LGBMRegressor(n_estimators=100, random_state=42)
lgb_model.fit(X_train_scaled, y_train)
lgb_preds = lgb_model.predict(X_test_scaled)
evaluate_model("LightGBM", y_test, lgb_preds)

# B. Prophet (Time Series Forecasting - Aggregate Sales)
print("\nTraining Prophet Model...")
# Aggregate sales by date for univariant time series
prophet_train = train_df.groupby('Date')[target].sum().reset_index()
prophet_train.columns = ['ds', 'y']
prophet_test = test_df.groupby('Date')[target].sum().reset_index()
prophet_test.columns = ['ds', 'y']

prophet_model = Prophet(daily_seasonality=True, yearly_seasonality=True)
prophet_model.fit(prophet_train)

future = pd.DataFrame({'ds': prophet_test['ds']})
forecast = prophet_model.predict(future)
prophet_preds = forecast['yhat'].values
evaluate_model("Prophet (Aggregate Daily Sales)", prophet_test['y'].values, prophet_preds)

# C. EWMA (Trend Smoothing - Baseline)
print("\nCalculating EWMA (Baseline)...")
# Calculate EWMA on the test set using a span of 7 days
ewma_preds = test_df[target].ewm(span=7).mean().values
evaluate_model("EWMA Baseline", y_test, ewma_preds)

# D. Supplier Ranking Algorithm (Heuristic based on data)
print("\nRunning Supplier Ranking Algorithm...")
# Group by product and calculate average lead time and inventory coverage
# Since we don't have explicit Supplier IDs, we'll simulate ranking based on Product categories
ranking_df = train_df.groupby('Product_Name').agg({
    'Supplier_Lead_Time_Days': 'mean',
    'Inventory_Level': 'mean',
    'Sales_Quantity': 'sum'
}).reset_index()

# Lower lead time is better, higher inventory/sales ratio is better (up to a point)
ranking_df['Lead_Time_Score'] = 1 / ranking_df['Supplier_Lead_Time_Days']
ranking_df['Fulfillment_Ratio'] = ranking_df['Inventory_Level'] / (ranking_df['Sales_Quantity']/len(train_df) + 1)
ranking_df['Overall_Score'] = (ranking_df['Lead_Time_Score'] * 0.6) + (ranking_df['Fulfillment_Ratio'] * 0.4)

ranking_df = ranking_df.sort_values('Overall_Score', ascending=False)
print("Top 5 Ranked Products/Supplier Categories:")
print(ranking_df[['Product_Name', 'Supplier_Lead_Time_Days', 'Overall_Score']].head(5))

# 4. Save Models
print("\nSaving Models to disk...")
models_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'ml_models')
os.makedirs(models_dir, exist_ok=True)

joblib.dump(lgb_model, os.path.join(models_dir, 'lightgbm_demand_model.pkl'))
joblib.dump(scaler, os.path.join(models_dir, 'feature_scaler.pkl'))
joblib.dump(encoders, os.path.join(models_dir, 'label_encoders.pkl'))

with open(os.path.join(models_dir, 'prophet_model.json'), 'w') as fout:
    json.dump(model_to_json(prophet_model), fout)

# Save metadata so Django can show when it was last trained
meta_info = {
    "trained_at": datetime.now().isoformat(),
    "best_model": "LightGBM",
    "version": "1.0"
}
with open(os.path.join(models_dir, 'model_info.json'), 'w') as fout:
    json.dump(meta_info, fout)

print("Pipeline execution complete! Models saved in 'models' directory.")
