import os
import re
import urllib.request
import joblib
import pandas as pd
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

OUT_DIR = r"C:\Users\admin\.gemini\antigravity\brain\49b343a9-7c67-4dcf-88e7-4a7a3dc80c58\scratch"
out_csv = os.path.join(OUT_DIR, "davidson_labeled_data.csv")
url = "https://raw.githubusercontent.com/t-davidson/hate-speech-and-offensive-language/master/data/labeled_data.csv"

if not os.path.exists(out_csv):
    urllib.request.urlretrieve(url, out_csv)

df = pd.read_csv(out_csv)
print("Davidson shape:", df.shape, "| class counts:", df["class"].value_counts().to_dict())
df["label"] = df["class"].isin([0, 1]).astype(int)
print("Binary distribution (0=neither, 1=hate/offensive):", df["label"].value_counts().to_dict())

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

df["cleaned"] = df["tweet"].apply(clean_tweet)

lr = joblib.load(r"c:\Users\admin\Desktop\KHDLUD\app_bundle\final_model_lr.joblib")
vec = joblib.load(r"c:\Users\admin\Desktop\KHDLUD\app_bundle\tfidf_vectorizer.joblib")
X_v = vec.transform(df["cleaned"])
pred_lr = lr.predict(X_v)

rf = joblib.load(r"c:\Users\admin\Desktop\KHDLUD\app_bundle\rf_model.joblib")
vec_rf = joblib.load(r"c:\Users\admin\Desktop\KHDLUD\app_bundle\tfidf_rf_vectorizer.joblib")
pred_rf = rf.predict(vec_rf.transform(df["cleaned"]))

vader = SentimentIntensityAnalyzer()
pred_vader = [1 if vader.polarity_scores(t)["compound"] <= -0.05 else 0 for t in df["cleaned"]]

rows = []
for name, pred in [
    ("Logistic Regression (C=5.0)", pred_lr),
    ("Random Forest", pred_rf),
    ("VADER", pred_vader),
]:
    row = {
        "Model": name,
        "Accuracy": round(accuracy_score(df["label"], pred) * 100, 2),
        "Precision": round(precision_score(df["label"], pred, zero_division=0) * 100, 2),
        "Recall": round(recall_score(df["label"], pred, zero_division=0) * 100, 2),
        "F1": round(f1_score(df["label"], pred, zero_division=0) * 100, 2),
        "Macro_F1": round(f1_score(df["label"], pred, average="macro", zero_division=0) * 100, 2),
    }
    rows.append(row)
    print(row)

# Also check Hate Speech subset specifically (class == 0) recall!
hate_mask = df["class"] == 0
print(f"Recall specifically on Hate Speech (class=0, n={hate_mask.sum()}):")
print("  LR:", round((pred_lr[hate_mask] == 1).mean() * 100, 2), "%")
print("  RF:", round((pred_rf[hate_mask] == 1).mean() * 100, 2), "%")
print("  VADER:", round((pd.Series(pred_vader)[hate_mask.values] == 1).mean() * 100, 2), "%")

pd.DataFrame(rows).to_csv(os.path.join(OUT_DIR, "cross_domain_results.csv"), index=False)
