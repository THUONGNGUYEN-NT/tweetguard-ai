import os
import time
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split, StratifiedKFold
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

SEED = 42
CSV_PATH = r"c:\Users\admin\Desktop\KHDLUD\Twitter_Data.csv"
OUT_CSV = r"c:\Users\admin\Desktop\KHDLUD\experiments\cv5_results.csv"

df_raw = pd.read_csv(CSV_PATH)
df = df_raw[["clean_text", "category"]].dropna(subset=["clean_text", "category"]).copy()
df["clean_text"] = df["clean_text"].astype(str).str.strip()
df = df[df["clean_text"].str.len() > 0]
df = df.drop_duplicates(subset=["clean_text"], keep="first").reset_index(drop=True)
df["category"] = pd.to_numeric(df["category"], errors="coerce")
df = df.dropna(subset=["category"]).copy()
df["label"] = (df["category"] == -1).astype(int)
df = df.reset_index(drop=True)

X_train, _, y_train, _ = train_test_split(
    df["clean_text"].values, df["label"].values,
    test_size=0.20, stratify=df["label"].values, random_state=SEED
)

skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
rows = []
t_start = time.time()

for fold, (tr_idx, val_idx) in enumerate(skf.split(X_train, y_train), 1):
    t0 = time.time()
    vec = TfidfVectorizer(max_features=10000, ngram_range=(1, 2), min_df=3)
    X_tr_v = vec.fit_transform(X_train[tr_idx])
    X_va_v = vec.transform(X_train[val_idx])

    clf = LogisticRegression(C=5.0, class_weight="balanced", max_iter=1000, random_state=SEED)
    clf.fit(X_tr_v, y_train[tr_idx])
    pred = clf.predict(X_va_v)

    row = {
        "Fold": f"Fold {fold}",
        "Val_Size": len(val_idx),
        "Accuracy": round(accuracy_score(y_train[val_idx], pred) * 100, 2),
        "Precision": round(precision_score(y_train[val_idx], pred) * 100, 2),
        "Recall": round(recall_score(y_train[val_idx], pred) * 100, 2),
        "F1": round(f1_score(y_train[val_idx], pred) * 100, 2),
        "Macro_F1": round(f1_score(y_train[val_idx], pred, average="macro") * 100, 2),
        "Time_s": round(time.time() - t0, 2),
    }
    rows.append(row)
    print(row, flush=True)

cv_df = pd.DataFrame(rows)
summary = {
    "Fold": "Mean ± Std",
    "Val_Size": int(cv_df["Val_Size"].mean()),
    "Accuracy": f"{cv_df['Accuracy'].mean():.2f} ± {cv_df['Accuracy'].std(ddof=1):.2f}",
    "Precision": f"{cv_df['Precision'].mean():.2f} ± {cv_df['Precision'].std(ddof=1):.2f}",
    "Recall": f"{cv_df['Recall'].mean():.2f} ± {cv_df['Recall'].std(ddof=1):.2f}",
    "F1": f"{cv_df['F1'].mean():.2f} ± {cv_df['F1'].std(ddof=1):.2f}",
    "Macro_F1": f"{cv_df['Macro_F1'].mean():.2f} ± {cv_df['Macro_F1'].std(ddof=1):.2f}",
    "Time_s": round(time.time() - t_start, 2),
}
cv_out = pd.concat([cv_df, pd.DataFrame([summary])], ignore_index=True)
cv_out.to_csv(OUT_CSV, index=False)
print("\nSummary:", summary)
print("Saved:", OUT_CSV)
