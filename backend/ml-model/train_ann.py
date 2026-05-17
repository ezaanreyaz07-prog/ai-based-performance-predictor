# ml-model/train_ann.py

import pandas as pd
import numpy as np
import os
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler, LabelEncoder
import tensorflow as tf
from tensorflow.keras.models import Sequential
from tensorflow.keras.layers import Dense, Dropout, BatchNormalization
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau
import pickle

print("🚀 Booting up the HIGH-ACCURACY EduPredict AI Training Sequence...")

# 1. LOAD & PREP DATA
df = pd.read_csv('data/students_160k.csv')

features = [
    'attendance_percentage', 'internal_mark_1', 'internal_mark_2', 
    'internal_mark_3', 'past_semester_cgpa', 'study_hours_per_week', 
    'num_backlogs', 'assignment_completion'
]

X = df[features]
y = df['final_grade']

# 2. ENCODE & SCALE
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

# 3. HIGH-ACCURACY NEURAL NETWORK ARCHITECTURE
# WHY: We use a wide-to-narrow architecture to distill 8 features into 5 grades smoothly.
model = Sequential([
    Dense(256, activation='relu', input_shape=(len(features),)),
    BatchNormalization(),
    Dropout(0.2), # Reduced dropout so the AI retains more knowledge

    Dense(128, activation='relu'),
    BatchNormalization(),
    Dropout(0.2),

    Dense(64, activation='relu'),
    BatchNormalization(),
    
    Dense(32, activation='relu'),
    
    Dense(5, activation='softmax')
])

# 4. COMPILE & TRAIN
optimizer = tf.keras.optimizers.Adam(learning_rate=0.001)
model.compile(optimizer=optimizer, loss='sparse_categorical_crossentropy', metrics=['accuracy'])

# Smart learning rate adjustment
early_stop = EarlyStopping(monitor='val_loss', patience=10, restore_best_weights=True)
reduce_lr = ReduceLROnPlateau(monitor='val_loss', factor=0.5, patience=3, min_lr=0.00001)

print("🧠 Commencing Deep Learning... Let's hit that 90%!")
history = model.fit(
    X_train_scaled, y_train,
    validation_split=0.2,
    epochs=50,          # 50 is plenty for this clean dataset
    batch_size=256,     # Process 256 students at a time (very fast)
    callbacks=[early_stop, reduce_lr],
    verbose=1
)

# 5. TEST & SAVE
loss, accuracy = model.evaluate(X_test_scaled, y_test, verbose=0)
print(f"\n🎯 Training Complete! Final AI Accuracy: {accuracy * 100:.2f}%")

model.save('models/ann_model.h5')
print("💾 Model saved securely to 'models/ann_model.h5'.")