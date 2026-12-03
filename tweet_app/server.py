import os
import re
import io
import csv
import json
import time
import mimetypes
import joblib

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/png", ".png")
import numpy as np
import pandas as pd
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

# ==============================================================================
# 1. TIỀN XỬ LÝ VĂN BẢN (ĐỒNG BỘ 100% VỚI NOTEBOOK KHDL_VER_3)
# ==============================================================================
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
    (r"'ll", " will"), (r"'d", " would"), (r"'s", ""),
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


# ==============================================================================
# 2. NẠP MÔ HÌNH TỪ APP_BUNDLE
# ==============================================================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)
WEB_DIR = os.path.join(ROOT_DIR, "aurora_glass")
BUNDLE_DIR = next(
    (p for p in [os.path.join(BASE_DIR, "app_bundle"), os.path.join(ROOT_DIR, "app_bundle")] if os.path.isdir(p)),
    os.path.join(BASE_DIR, "app_bundle"),
)

MODELS = {"vader": SentimentIntensityAnalyzer(), "has_ml": False}
lr_path = os.path.join(BUNDLE_DIR, "final_model_lr.joblib")
vec_path = os.path.join(BUNDLE_DIR, "tfidf_vectorizer.joblib")
rf_path = os.path.join(BUNDLE_DIR, "rf_model.joblib")
vec_rf_path = os.path.join(BUNDLE_DIR, "tfidf_rf_vectorizer.joblib")

if os.path.exists(lr_path) and os.path.exists(vec_path):
    MODELS["lr"] = joblib.load(lr_path)
    MODELS["tfidf"] = joblib.load(vec_path)
    MODELS["has_ml"] = True
if os.path.exists(rf_path) and os.path.exists(vec_rf_path):
    MODELS["rf"] = joblib.load(rf_path)
    MODELS["tfidf_rf"] = joblib.load(vec_rf_path)

SAMPLE_BATCH_PATH = os.path.join(BUNDLE_DIR, "sample_batch.csv")


def predict_one(text: str, model_name: str, threshold: float):
    cleaned = clean_tweet(text)
    t0 = time.perf_counter()
    tokens = []

    if model_name == "Logistic Regression" and MODELS["has_ml"]:
        vec = MODELS["tfidf"].transform([cleaned])
        prob = float(MODELS["lr"].predict_proba(vec)[0, 1])
        fnames = MODELS["tfidf"].get_feature_names_out()
        coefs = MODELS["lr"].coef_.ravel()
        for idx in vec.nonzero()[1]:
            tokens.append({"token": str(fnames[idx]), "weight": round(float(vec[0, idx]) * float(coefs[idx]), 4)})
        tokens.sort(key=lambda x: abs(x["weight"]), reverse=True)
        tokens = tokens[:12]
    elif model_name == "Random Forest" and "rf" in MODELS:
        vec = MODELS["tfidf_rf"].transform([cleaned])
        prob = float(MODELS["rf"].predict_proba(vec)[0, 1])
    else:
        comp = MODELS["vader"].polarity_scores(cleaned or text)["compound"]
        prob = float(np.clip((1.0 - comp) / 2.0, 0.0, 1.0))

    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    label = 1 if prob >= threshold else 0
    return {
        "text": text,
        "cleaned": cleaned,
        "prob": round(prob, 4),
        "label": label,
        "is_offensive": label == 1,
        "latency_ms": elapsed_ms,
        "tokens": tokens,
    }


def predict_batch(texts, model_name: str, threshold: float):
    results = []
    for t in texts:
        cleaned = clean_tweet(t)
        if model_name == "Logistic Regression" and MODELS["has_ml"]:
            vec = MODELS["tfidf"].transform([cleaned])
            prob = float(MODELS["lr"].predict_proba(vec)[0, 1])
        elif model_name == "Random Forest" and "rf" in MODELS:
            vec = MODELS["tfidf_rf"].transform([cleaned])
            prob = float(MODELS["rf"].predict_proba(vec)[0, 1])
        else:
            comp = MODELS["vader"].polarity_scores(cleaned or t)["compound"]
            prob = float(np.clip((1.0 - comp) / 2.0, 0.0, 1.0))
        lbl = 1 if prob >= threshold else 0
        results.append({
            "tweet": t,
            "prob": round(prob, 4),
            "label": lbl,
            "verdict": "Phản cảm" if lbl == 1 else "An toàn",
        })
    return results


# ==============================================================================
# 3. HTTP SERVER (PHỤC VỤ GIAO DIỆN AURORA GLASS + REST API MÔ HÌNH)
# ==============================================================================
class TweetGuardHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def log_message(self, format, *args):
        pass  # Giữ log gọn

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def _send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/models":
            avail = []
            if MODELS["has_ml"]:
                avail.append("Logistic Regression")
            if "rf" in MODELS:
                avail.append("Random Forest")
            avail.append("VADER")
            return self._send_json({"models": avail, "has_ml": MODELS["has_ml"]})

        if self.path == "/api/sample-batch":
            if os.path.exists(SAMPLE_BATCH_PATH):
                df = pd.read_csv(SAMPLE_BATCH_PATH)
                col = next((c for c in ["tweet", "clean_text", "text"] if c in df.columns), df.columns[0])
                return self._send_json({"tweets": df[col].astype(str).tolist()})
            return self._send_json({"tweets": []}, status=404)

        return super().do_GET()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length).decode("utf-8")
        data = json.loads(raw) if raw else {}

        if self.path == "/api/predict":
            text = str(data.get("text", ""))
            model_name = str(data.get("model", "Logistic Regression"))
            threshold = float(data.get("threshold", 0.50))
            return self._send_json(predict_one(text, model_name, threshold))

        if self.path == "/api/batch":
            texts = data.get("texts", [])
            model_name = str(data.get("model", "Logistic Regression"))
            threshold = float(data.get("threshold", 0.50))
            rows = predict_batch(texts, model_name, threshold)
            n_off = sum(r["label"] for r in rows)
            n_tot = len(rows)
            return self._send_json({
                "total": n_tot,
                "offensive": n_off,
                "safe": n_tot - n_off,
                "rate": round((n_off / n_tot * 100.0) if n_tot else 0.0, 1),
                "results": rows,
            })

        return self._send_json({"error": "Not found"}, status=404)


if __name__ == "__main__":
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", 8502))
    print(f"TweetGuard AI + Aurora Glass running at http://localhost:{port}")
    ThreadingHTTPServer((host, port), TweetGuardHandler).serve_forever()
