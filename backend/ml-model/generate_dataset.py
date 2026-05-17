# ml-model/generate_dataset.py

import numpy as np
import pandas as pd
import os

# WHY: We set a seed so that every time you run this script, it generates the exact same 30,000 students. 
# WHAT: Initializes the random number generator.
np.random.seed(42)

# WHY: We need a large enough dataset for the Deep Learning model (ANN) to learn complex patterns without overfitting.
# WHAT: Defines the total number of student records to generate.
NUM_RECORDS = 30000

print(f"Starting generation of {NUM_RECORDS} student records...")

# --- FEATURE GENERATION ---

# 1. Student IDs
# WHAT: Creates strings like 'STU00001', 'STU00002'
student_ids = [f"STU{i:05d}" for i in range(1, NUM_RECORDS + 1)]

# 2. Departments
# WHY: Different departments might have varying distributions, adding realistic noise.
departments = np.random.choice(
    ['Computer Science', 'Electronics', 'Mechanical', 'Civil', 'Chemical'],
    size=NUM_RECORDS,
    p=[0.35, 0.25, 0.20, 0.12, 0.08]
)

# 3. Semesters
# WHAT: Randomly assigns each student to a semester between 1 and 8.
semesters = np.random.randint(1, 9, size=NUM_RECORDS)

# 4. Attendance Percentage
# WHY: Attendance is heavily correlated with grades. We center it around 75% with some variance.
# WHAT: Generates normal distribution, clips it so nobody has over 100% or under 40% (usually detained).
attendance = np.random.normal(75, 15, size=NUM_RECORDS)
attendance = np.clip(attendance, 40, 100)

# 5. Internal Marks (Out of 30)
# WHY: Marks should logically correlate with attendance. Higher attendance generally means higher marks, but with random noise.
# WHAT: Generates Mark 1 based on attendance, Mark 2 based on Mark 1, etc., showing a realistic progression or decline.
internal_1 = (attendance / 100) * 25 + np.random.normal(0, 4, size=NUM_RECORDS)
internal_1 = np.clip(internal_1, 0, 30)

internal_2 = internal_1 + np.random.normal(0, 3, size=NUM_RECORDS)
internal_2 = np.clip(internal_2, 0, 30)

internal_3 = internal_2 + np.random.normal(0, 4, size=NUM_RECORDS)
internal_3 = np.clip(internal_3, 0, 30)

# 6. Past Semester CGPA
# WHAT: Generates CGPA around 7.0.
past_cgpa = np.random.normal(7.0, 1.2, size=NUM_RECORDS)
past_cgpa = np.clip(past_cgpa, 4.0, 10.0)

# 7. Study Hours Per Week
# WHY: AI will use this as a behavioral metric. Correlated with past CGPA.
study_hours = (past_cgpa / 10) * 30 + np.random.normal(0, 5, size=NUM_RECORDS)
study_hours = np.clip(study_hours, 2, 40).astype(int)

# 8. Number of Backlogs
# WHY: Students with lower CGPAs typically have more backlogs.
# WHAT: Inverse correlation logic to assign backlogs.
backlog_probs = np.clip((10 - past_cgpa) / 10, 0, 1)
num_backlogs = np.random.binomial(5, backlog_probs)

# 9. Assignment Completion Percentage
# WHAT: Correlated with attendance. If they show up, they usually submit work.
assignment_completion = attendance + np.random.normal(0, 10, size=NUM_RECORDS)
assignment_completion = np.clip(assignment_completion, 0, 100)


# --- GRADE DERIVATION LOGIC ---
# WHY: We need a mathematical way to assign the "True" final grade so the AI has a target to learn from.
# WHAT: Calculates a weighted score based on all the generated features.

avg_marks_pct = ((internal_1 + internal_2 + internal_3) / 90)

# The core formula weighting different aspects of student life
weighted_score = (
    (attendance / 100) * 0.25 + 
    (avg_marks_pct) * 0.35 + 
    (past_cgpa / 10) * 0.20 + 
    (1 - (num_backlogs / 5)) * 0.10 + 
    (study_hours / 40) * 0.10
)

# Add some randomness so the AI doesn't just memorize a perfect mathematical formula
weighted_score += np.random.normal(0, 0.015, size=NUM_RECORDS)
weighted_score = np.clip(weighted_score, 0, 1)

final_grades = []
risk_levels = []

# WHAT: Translates the numerical score into letter grades and risk categories.
for score in weighted_score:
    if score >= 0.82:
        final_grades.append('A')
        risk_levels.append('LOW')
    elif score >= 0.68:
        final_grades.append('B')
        risk_levels.append('LOW')
    elif score >= 0.54:
        final_grades.append('C')
        risk_levels.append('MEDIUM')
    elif score >= 0.40:
        final_grades.append('D')
        risk_levels.append('HIGH')
    else:
        final_grades.append('F')
        risk_levels.append('HIGH')


# --- DATAFRAME CREATION & SAVING ---
# WHAT: Compiles all arrays into a Pandas DataFrame.
df = pd.DataFrame({
    'student_id': student_ids,
    'department': departments,
    'semester': semesters,
    'attendance_percentage': np.round(attendance, 1),
    'internal_mark_1': np.round(internal_1, 1),
    'internal_mark_2': np.round(internal_2, 1),
    'internal_mark_3': np.round(internal_3, 1),
    'past_semester_cgpa': np.round(past_cgpa, 2),
    'study_hours_per_week': study_hours,
    'num_backlogs': num_backlogs,
    'assignment_completion': np.round(assignment_completion, 1),
    'final_grade': final_grades,
    'risk_level': risk_levels
})

# Create the data directory if it doesn't exist
os.makedirs('data', exist_ok=True)

# Save the full dataset
df.to_csv('data/students_30k.csv', index=False)

# Save a tiny sample for quick testing
df.head(100).to_csv('data/sample_100.csv', index=False)

print("\nDataset Generation Complete!")
print("-" * 30)
print("Class Distribution:")
print(df['final_grade'].value_counts(normalize=True) * 100)
print("-" * 30)
print("Files saved to: ml-model/data/")