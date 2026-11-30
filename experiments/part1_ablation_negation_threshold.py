import os
import re
import time
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score

SEED = 42
CSV_PATH = r"c:\Users\admin\Desktop\KHDLUD\Twitter_Data.csv"
OUT_DIR = r"C:\Users\admin\.gemini\antigravity\brain\49b343a9-7c67-4dcf-88e7-4a7a3dc80c58\scratch"
os.makedirs(OUT_DIR, exist_ok=True)

# 1. Exact clean_tweet() from notebook
EMOTICON_MAP = {
    ":)": " happy ", ":-)": " happy ", ":d": " happy ", ":-d": " happy ",
    "<3": " love ", ":(": " sad ", ":-(": " sad ", ":'(": " crying ",
    ":/": " skeptical ", ":-/": " skeptical ",
}
SLANG_MAP = {
    "dont": "do not", "cant": "can not", "wont": "will not", "isnt": "is not",
    "arent": "are not", "wasnt": "was not", "didnt": "did not", "doesnt": "does not",
    "im": "i am", "ur": "your", "u": "you", "luv": "love", "thx": "thanks",
    "pls": "please", "idk": "i do not know", "tbh": "to be honest",
    "imo": "in my opinion", "omg": "oh my god",
}
EMO_RE = re.compile(
    r"(?<![a-z0-9])("
    + "|".join(re.escape(k) for k in sorted(EMOTICON_MAP, key=len, reverse=True))
    + r")(?![a-z0-9])"
)
CONTR = [
    (r"won't", "will not"), (r"can't", "can not"), (r"n't", " not"),
    (r"'m", " am"), (r"'re", " are"), (r"'ve", " have"),
    (r"'ll", " will"), (r"'d", " would"), (r"'s", " is"),
]

def clean_tweet(text: str) -> str:
    text = str(text).lower()
    text = re.sub(r"http\S+|www\.\S+|twitpic\S+", " ", text)
    text = re.sub(r"@\w+", " ", text)
    text = re.sub(r"\b(quot|amp|lt|gt)\b", " ", text)
    text = EMO_RE.sub(lambda m: EMOTICON_MAP[m.group(0)], text)
    text = text.replace("’", "'")
    for p, r in CONTR:
        text = re.sub(p, r, text)
    text = text.replace("#", " ")
    text = re.sub(r"[^a-z\s]", " ", text)
    words = [SLANG_MAP.get(w, w) for w in text.split()]
    text = re.sub(r"(.)\1{2,}", r"\1\1", " ".join(words))
    return re.sub(r"\s+", " ", text).strip()

NEGATORS = {"not", "no", "never", "neither", "nor", "without", "hardly", "barely"}
CLAUSE_BREAKS = {"but", "however", "yet", "although", "though", "and", "or", "because", "so"}

def apply_negation_tag(text: str, window: int = 3) -> str:
    tokens = clean_tweet(text).split()
    out = []
    neg_left = 0
    for tok in tokens:
        if tok in CLAUSE_BREAKS:
            neg_left = 0
            out.append(tok)
            continue
        if tok in NEGATORS:
            out.append(tok)
            neg_left = window
            continue
        if neg_left > 0:
            out.append(f"NOT_{tok}")
            neg_left -= 1
        else:
            out.append(tok)
    return " ".join(out)

# 2. Load & exact split
df_raw = pd.read_csv(CSV_PATH)
df = df_raw[["clean_text", "category"]].dropna(subset=["clean_text", "category"]).copy()
df["clean_text"] = df["clean_text"].astype(str).str.strip()
df = df[df["clean_text"].str.len() > 0]
df = df.drop_duplicates(subset=["clean_text"], keep="first").reset_index(drop=True)
df["category"] = pd.to_numeric(df["category"], errors="coerce")
df = df.dropna(subset=["category"]).copy()
df["label"] = (df["category"] == -1).astype(int)
df = df.reset_index(drop=True)

X_train, X_test, y_train, y_test = train_test_split(
    df["clean_text"], df["label"].values, test_size=0.20, stratify=df["label"].values, random_state=SEED
)
print(f"Dataset: {len(df):,} | Train: {len(X_train):,} | Test: {len(X_test):,}")

def eval_metrics(y_true, y_pred, name, train_sec):
    return {
        "Config": name,
        "Accuracy": round(accuracy_score(y_true, y_pred) * 100, 2),
        "Precision": round(precision_score(y_true, y_pred, zero_division=0) * 100, 2),
        "Recall": round(recall_score(y_true, y_pred, zero_division=0) * 100, 2),
        "F1": round(f1_score(y_true, y_pred, zero_division=0) * 100, 2),
        "Macro_F1": round(f1_score(y_true, y_pred, average="macro", zero_division=0) * 100, 2),
        "Train_s": round(train_sec, 2),
    }

# 3. Ablation Study
ablation_rows = []

configs = [
    ("1. Unigram + C=1.0 (No class_weight)", (1, 1), 10000, False, None, 1.0, False),
    ("2. + Bigram (1,2)", (1, 2), 10000, False, None, 1.0, False),
    ("3. + class_weight='balanced'", (1, 2), 10000, False, "balanced", 1.0, False),
    ("4. + C=5.0 (Current Official)", (1, 2), 10000, False, "balanced", 5.0, False),
    ("5. + Negation Tag + Trigram + sublinear_tf", (1, 3), 15000, True, "balanced", 5.0, True),
]

models_saved = {}
for name, ngram, max_f, sublin, cw, C_val, use_neg in configs:
    t0 = time.time()
    X_tr_txt = X_train.apply(apply_negation_tag) if use_neg else X_train
    X_te_txt = X_test.apply(apply_negation_tag) if use_neg else X_test
    vec = TfidfVectorizer(max_features=max_f, ngram_range=ngram, min_df=3, sublinear_tf=sublin)
    X_tr_v = vec.fit_transform(X_tr_txt)
    X_te_v = vec.transform(X_te_txt)
    clf = LogisticRegression(C=C_val, class_weight=cw, max_iter=1000, random_state=SEED)
    clf.fit(X_tr_v, y_train)
    elapsed = time.time() - t0
    y_pred = clf.predict(X_te_v)
    row = eval_metrics(y_test, y_pred, name, elapsed)
    ablation_rows.append(row)
    models_saved[name] = (vec, clf, use_neg)
    print(row)

ablation_df = pd.DataFrame(ablation_rows)
ablation_df.to_csv(os.path.join(OUT_DIR, "ablation_results.csv"), index=False)

# 4. Threshold Tuning on a 10% Validation split of Train (avoiding Test leakage!)
X_tr_sub, X_val_sub, y_tr_sub, y_val_sub = train_test_split(
    X_train, y_train, test_size=0.10, stratify=y_train, random_state=SEED
)
vec_t = TfidfVectorizer(max_features=10000, ngram_range=(1, 2), min_df=3)
X_tr_sv = vec_t.fit_transform(X_tr_sub)
X_val_sv = vec_t.transform(X_val_sub)
clf_t = LogisticRegression(C=5.0, class_weight="balanced", max_iter=1000, random_state=SEED)
clf_t.fit(X_tr_sv, y_tr_sub)
val_probs = clf_t.predict_proba(X_val_sv)[:, 1]

thresh_rows = []
for th in [0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70, 0.75]:
    vp = (val_probs >= th).astype(int)
    thresh_rows.append({
        "Threshold": th,
        "Val_Accuracy": round(accuracy_score(y_val_sub, vp) * 100, 2),
        "Val_Precision": round(precision_score(y_val_sub, vp, zero_division=0) * 100, 2),
        "Val_Recall": round(recall_score(y_val_sub, vp, zero_division=0) * 100, 2),
        "Val_F1": round(f1_score(y_val_sub, vp, zero_division=0) * 100, 2),
    })

thresh_df = pd.DataFrame(thresh_rows)
thresh_df.to_csv(os.path.join(OUT_DIR, "threshold_results.csv"), index=False)
best_th = thresh_df.loc[thresh_df["Val_F1"].idxmax(), "Threshold"]
print(f"\nBest Val Threshold: {best_th}")
print(thresh_df.to_string(index=False))

# Evaluate best_th on Test using full Config 4 model
vec_4, clf_4, _ = models_saved["4. + C=5.0 (Current Official)"]
test_probs_4 = clf_4.predict_proba(vec_4.transform(X_test))[:, 1]
test_pred_best = (test_probs_4 >= best_th).astype(int)
print("Test at best Val threshold:", eval_metrics(y_test, test_pred_best, f"Config 4 @ th={best_th}", 0.0))

# 5. Negation & mixed-sentiment probe cases
probe_cases = [
    ("The food wasn't bad, but I wouldn't call it delicious either.", 0, "Mixed / Contrastive"),
    ("not bad at all", 0, "Simple Negation"),
    ("modi does not hate you", 0, "Negated Negative Verb"),
    ("I don't think this movie is terrible, actually it is quite decent", 0, "Negated Adjective + Contrast"),
    ("@airline_support tbh ur service is pathetic and trash :( worst experience ever!! http://t.co/help", 1, "Clearly Offensive"),
]

vec_5, clf_5, _ = models_saved["5. + Negation Tag + Trigram + sublinear_tf"]
neg_rows = []
for text, expected, cat in probe_cases:
    c4_txt = clean_tweet(text)
    p4 = float(clf_4.predict_proba(vec_4.transform([c4_txt]))[0, 1])
    c5_txt = apply_negation_tag(text)
    p5 = float(clf_5.predict_proba(vec_5.transform([c5_txt]))[0, 1])
    neg_rows.append({
        "Text": text,
        "Category": cat,
        "Expected": expected,
        "Prob_Official_LR": round(p4 * 100, 2),
        "Pred_Official_LR": int(p4 >= 0.5),
        "Prob_NegTag_LR": round(p5 * 100, 2),
        "Pred_NegTag_LR": int(p5 >= 0.5),
    })

neg_df = pd.DataFrame(neg_rows)
neg_df.to_csv(os.path.join(OUT_DIR, "negation_cases.csv"), index=False)
print("\nNegation Probe Comparison:")
print(neg_df[["Category", "Expected", "Prob_Official_LR", "Pred_Official_LR", "Prob_NegTag_LR", "Pred_NegTag_LR"]].to_string(index=False))

# 6. Plot summary figure
fig, axes = plt.subplots(1, 2, figsize=(13, 5), dpi=220)
fig.patch.set_facecolor("#FFFFFF")

# Left: Ablation F1 & Recall
x = np.arange(len(ablation_df))
w = 0.35
axes[0].bar(x - w/2, ablation_df["F1"], w, label="F1-Score (%)", color="#4F46E5")
axes[0].bar(x + w/2, ablation_df["Recall"], w, label="Recall (%)", color="#0EA5E9")
axes[0].set_xticks(x)
axes[0].set_xticklabels(["1. Unigram", "2. +Bigram", "3. +Weight", "4. +C=5.0", "5. +NegTag"], rotation=15, fontsize=9)
axes[0].set_ylim(50, 100)
axes[0].set_title("Ablation Study: Đóng góp từng bước thiết kế", fontsize=11, fontweight="bold")
axes[0].grid(axis="y", linestyle="--", alpha=0.4)
axes[0].legend()
for idx, r in ablation_df.iterrows():
    axes[0].text(idx - w/2, r["F1"] + 0.8, f"{r['F1']}", ha="center", fontsize=8)
    axes[0].text(idx + w/2, r["Recall"] + 0.8, f"{r['Recall']}", ha="center", fontsize=8)

# Right: Threshold tuning
axes[1].plot(thresh_df["Threshold"], thresh_df["Val_Precision"], "o-", label="Precision (%)", color="#10B981", lw=2)
axes[1].plot(thresh_df["Threshold"], thresh_df["Val_Recall"], "s-", label="Recall (%)", color="#0EA5E9", lw=2)
axes[1].plot(thresh_df["Threshold"], thresh_df["Val_F1"], "^-", label="F1-Score (%)", color="#E11D48", lw=2.5)
axes[1].axvline(best_th, color="#64748B", linestyle="--", label=f"Best F1 Threshold = {best_th}")
axes[1].set_title("Threshold Tuning trên tập Validation (10% Train)", fontsize=11, fontweight="bold")
axes[1].set_xlabel("Ngưỡng quyết định (Threshold)")
axes[1].set_ylim(50, 100)
axes[1].grid(True, linestyle="--", alpha=0.4)
axes[1].legend(fontsize=8.5)

plt.tight_layout()
fig_path = os.path.join(OUT_DIR, "fig_part1_ablation_threshold.png")
plt.savefig(fig_path, dpi=220, bbox_inches="tight")
print("\nSaved figure:", fig_path)
