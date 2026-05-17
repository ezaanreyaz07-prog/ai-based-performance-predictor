# ml-model/train_master.py

import numpy as np
import pandas as pd
import os
import pickle
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Dense, Dropout, BatchNormalization
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau

print("🚀 INITIATING MASTER PIPELINE: Data Generation + Model Training")

# ==========================================
# STEP 1: GENERATE ULTRA-CLEAN DATA IN MEMORY
# ==========================================
print("📊 Generating 160,000 clean student records in RAM...")
np.random.seed(42)
NUM_RECORDS = 160000

attendance = np.random.normal(75, 15, size=NUM_RECORDS).clip(40, 100)
internal_1 = ((attendance / 100) * 25 + np.random.normal(0, 4, size=NUM_RECORDS)).clip(0, 30)
internal_2 = (internal_1 + np.random.normal(0, 3, size=NUM_RECORDS)).clip(0, 30)
internal_3 = (internal_2 + np.random.normal(0, 4, size=NUM_RECORDS)).clip(0, 30)
past_cgpa = np.random.normal(7.0, 1.2, size=NUM_RECORDS).clip(4.0, 10.0)
study_hours = ((past_cgpa / 10) * 30 + np.random.normal(0, 5, size=NUM_RECORDS)).clip(2, 40).astype(int)
backlog_probs = np.clip((10 - past_cgpa) / 10, 0, 1)
num_backlogs = np.random.binomial(5, backlog_probs)
assignment_completion = (attendance + np.random.normal(0, 10, size=NUM_RECORDS)).clip(0, 100)

avg_marks_pct = ((internal_1 + internal_2 + internal_3) / 90)

weighted_score = (
    (attendance / 100) * 0.25 + 
    (avg_marks_pct) * 0.35 + 
    (past_cgpa / 10) * 0.20 + 
    (1 - (num_backlogs / 5)) * 0.10 + 
    (study_hours / 40) * 0.10
)

# THE FIX: Ultra-low noise (0.015 instead of 0.05) so the AI can actually find the pattern!
weighted_score += np.random.normal(0, 0.015, size=NUM_RECORDS)
weighted_score = np.clip(weighted_score, 0, 1)

final_grades = []
for score in weighted_score:
    if score >= 0.82: final_grades.append('A')
    elif score >= 0.68: final_grades.append('B')
    elif score >= 0.54: final_grades.append('C')
    elif score >= 0.40: final_grades.append('D')
    else: final_grades.append('F')

# Create the DataFrame
df = pd.DataFrame({
    'attendance_percentage': attendance, 'internal_mark_1': internal_1, 'internal_mark_2': internal_2,
    'internal_mark_3': internal_3, 'past_semester_cgpa': past_cgpa, 'study_hours_per_week': study_hours,
    'num_backlogs': num_backlogs, 'assignment_completion': assignment_completion, 'final_grade': final_grades
})

# Save a fresh copy just in case we need it later
os.makedirs('data', exist_ok=True)
df.to_csv('data/students_master_160k.csv', index=False)

# ==========================================
# STEP 2: PREP FOR NEURAL NETWORK
# ==========================================
print("⚙️ Preparing data for Deep Learning...")
X = df.drop('final_grade', axis=1)
y = df['final_grade']

encoder = LabelEncoder()
y_encoded = encoder.fit_transform(y)

os.makedirs('models', exist_ok=True)
with open('models/label_encoder.pkl', 'wb') as f:
    pickle.dump(encoder, f)

X_train, X_test, y_train, y_test = train_test_split(X, y_encoded, test_size=0.2, random_state=42, stratify=y_encoded)

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

with open('models/feature_scaler.pkl', 'wb') as f:
    pickle.dump(scaler, f)

#
# STEP 3: TRAIN THE AI
#
print(" Compiling Neural Network Architecture..")
model = Sequential([
    Dense(256, activation='relu', input_shape=(X.shape[1],)),
    BatchNormalization(),
    Dropout(0.2),

    Dense(128, activation='relu'),
    BatchNormalization(),
    Dropout(0.2),

    Dense(64, activation='relu'),
    BatchNormalization(),
    
    Dense(32, activation='relu'),
    Dense(5, activation='softmax')
])

optimizer = tf.keras.optimizers.Adam(learning_rate=0.001)
model.compile(optimizer=optimizer, loss='sparse_categorical_crossentropy', metrics=['accuracy'])

early_stop = EarlyStopping(monitor='val_loss', patience=10, restore_best_weights=True)
reduce_lr = ReduceLROnPlateau(monitor='val_loss', factor=0.5, patience=3, min_lr=0.00001)

print(" Igniting Training Sequence...")
model.fit(
    X_train_scaled, y_train,
    validation_split=0.2,
    epochs=40,
    batch_size=256,
    callbacks=[early_stop, reduce_lr],
    verbose=1
)

# ==========================================
# STEP 4: EVALUATE AND SAVE
# ==========================================
loss, accuracy = model.evaluate(X_test_scaled, y_test, verbose=0)
print(f"\n BOOM! Training Complete. Final AI Accuracy: {accuracy * 100:.2f}%")

model.save('models/ann_model.h5')
print(" Model and Scalers saved securely. Ready for FastAPI Backend!")