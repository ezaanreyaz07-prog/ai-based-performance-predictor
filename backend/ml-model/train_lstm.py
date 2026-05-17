# ml-model/train_lstm.py

import numpy as np
import json
import os
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import LSTM, Dense, Dropout

print("📈 Training LSTM Trend Analysis Model...")

# ==========================================
# 1. GENERATE SYNTHETIC SEQUENCE DATA
# ==========================================
# WHY: We don't have actual chronological sequence data in our CSV, so we generate 
# sequences of 4 timesteps (e.g., 4 semesters) to train the LSTM to recognize trends.
np.random.seed(42)
NUM_SEQUENCES = 10000
TIMESTEPS = 4
FEATURES = 3 # We only track [attendance, avg_mark, cgpa] over time

X = np.zeros((NUM_SEQUENCES, TIMESTEPS, FEATURES))
y = np.zeros((NUM_SEQUENCES,)) # 0: improving, 1: declining, 2: stable

for i in range(NUM_SEQUENCES):
    trend_type = np.random.choice([0, 1, 2], p=[0.4, 0.35, 0.25])
    y[i] = trend_type
    
    # Base starting stats
    att, mark, cgpa = np.random.uniform(50, 80), np.random.uniform(10, 20), np.random.uniform(5.0, 7.5)
    
    for t in range(TIMESTEPS):
        if trend_type == 0: # Improving (Stats go up)
            att += np.random.uniform(2, 5)
            mark += np.random.uniform(1, 3)
            cgpa += np.random.uniform(0.1, 0.4)
        elif trend_type == 1: # Declining (Stats go down)
            att -= np.random.uniform(2, 5)
            mark -= np.random.uniform(1, 3)
            cgpa -= np.random.uniform(0.1, 0.4)
        else: # Stable (Stats stay roughly the same with slight noise)
            att += np.random.uniform(-2, 2)
            mark += np.random.uniform(-1, 1)
            cgpa += np.random.uniform(-0.1, 0.1)
            
        X[i, t, :] = [np.clip(att, 0, 100), np.clip(mark, 0, 30), np.clip(cgpa, 0, 10)]

# ==========================================
# 2. BUILD AND TRAIN THE LSTM
# ==========================================
# WHAT: LSTMs are perfect for "time-series" or sequential data.
model = Sequential([
    LSTM(64, return_sequences=True, input_shape=(TIMESTEPS, FEATURES)),
    Dropout(0.3),
    LSTM(32, return_sequences=False),
    Dropout(0.2),
    Dense(16, activation='relu'),
    Dense(3, activation='softmax')
])

model.compile(optimizer='adam', loss='sparse_categorical_crossentropy', metrics=['accuracy'])

print("🧠 Compiling LSTM logic...")
model.fit(X, y, epochs=15, batch_size=64, validation_split=0.2, verbose=1)

# ==========================================
# 3. SAVE THE MODEL & LABELS
# ==========================================
os.makedirs('models', exist_ok=True)
model.save('models/lstm_model.h5')

trend_labels = {0: "improving", 1: "declining", 2: "stable"}
with open('models/trend_labels.json', 'w') as f:
    json.dump(trend_labels, f)

print("💾 LSTM Model saved securely to 'models/lstm_model.h5'")