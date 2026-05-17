import shap
import numpy as np

_explainer = None
_model = None
_scaler = None

FEATURES_ORDER = [
    'attendance_percentage', 'internal_mark_1', 'internal_mark_2',
    'internal_mark_3', 'past_semester_cgpa', 'study_hours_per_week',
    'num_backlogs', 'assignment_completion'
]


def init_explainer(model, scaler):
    global _explainer, _model, _scaler
    _model = model
    _scaler = scaler
    np.random.seed(42)
    background_data = np.random.normal(
        loc=[75, 20, 22, 24, 7.0, 15, 1, 80],
        scale=[10, 5, 5, 5, 1.0, 5, 1, 10],
        size=(200, 8)
    )
    _explainer = shap.GradientExplainer(model, scaler.transform(background_data))
    print("✅ SHAP Explainer initialized.")


def explain_prediction(student_features_dict):
    if _explainer is None:
        return []

    feature_values = np.array([[student_features_dict[f] for f in FEATURES_ORDER]])
    student_scaled = _scaler.transform(feature_values)

    pred_probs = _model.predict(student_scaled, verbose=0)
    predicted_class = int(np.argmax(pred_probs))

    shap_values = _explainer.shap_values(student_scaled)
    student_shap = shap_values[predicted_class][0]

    impacts = [
        {
            "factor": feature_name,
            "impact": abs(float(student_shap[i])),
            "direction": "positive" if student_shap[i] > 0 else "negative",
        }
        for i, feature_name in enumerate(FEATURES_ORDER)
    ]
    impacts.sort(key=lambda x: x["impact"], reverse=True)
    return impacts[:5]


if __name__ == "__main__":
    import os, pickle, tensorflow as tf

    base = os.path.dirname(os.path.abspath(__file__))
    model = tf.keras.models.load_model(os.path.join(base, "models", "ann_model.h5"))
    with open(os.path.join(base, "models", "feature_scaler.pkl"), "rb") as f:
        scaler = pickle.load(f)

    init_explainer(model, scaler)
    result = explain_prediction({
        'attendance_percentage': 60, 'internal_mark_1': 15, 'internal_mark_2': 14,
        'internal_mark_3': 12, 'past_semester_cgpa': 6.5, 'study_hours_per_week': 8,
        'num_backlogs': 2, 'assignment_completion': 50
    })
    for r in result:
        print(f"{r['factor']}: {r['impact']:.4f} ({r['direction']})")
