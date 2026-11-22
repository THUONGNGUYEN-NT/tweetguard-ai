import os
import re
import time
import joblib
import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st
import streamlit.components.v1 as components
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

# ==============================================================================
# 1. CẤU HÌNH TRANG & EDITORIAL DESIGN SYSTEM (AIOLOR STUDIO DIRECTION)
# ==============================================================================
st.set_page_config(
    page_title="TweetGuard AI — Kiểm duyệt nội dung phản cảm",
    page_icon="🛡️",
    layout="wide",
    initial_sidebar_state="expanded",
)

CUSTOM_CSS = """
<style>
@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');

:root {
    --bg-ivory: #FCFBF9;
    --bg-warm: #F4F1EA;
    --ink: #161514;
    --ink-muted: #57534E;
    --coral: #FF6B4A;
    --burgundy: #6E1538;
    --teal: #0F8A72;
    --cyan: #2DD4BF;
    --border-soft: #E8E3DA;
}

html, body, [class*="css"] {
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    color: var(--ink);
    scroll-behavior: smooth;
}

@keyframes revealUp {
    from { opacity: 0; transform: translate3d(0, 22px, 0); }
    to   { opacity: 1; transform: translate3d(0, 0, 0); }
}

@media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
    }
}

/* ---------------- Nền Ivory / Off-White nghệ thuật ---------------- */
.stApp {
    background:
        radial-gradient(ellipse 45% 35% at 75% 18%, rgba(255, 107, 74, 0.06) 0%, transparent 70%),
        radial-gradient(ellipse 40% 40% at 88% 28%, rgba(45, 212, 191, 0.06) 0%, transparent 70%),
        linear-gradient(180deg, #FFFFFF 0%, #FCFBF9 48%, #F5F2EB 100%);
    color: var(--ink);
}

header[data-testid="stHeader"] { background: transparent; }
#MainMenu { visibility: hidden; }
footer { visibility: hidden; }
.block-container {
    padding-top: 1.1rem;
    padding-bottom: 3rem;
    max-width: 1360px;
}

/* ---------------- Sidebar Editorial ---------------- */
section[data-testid="stSidebar"] {
    background: #F6F3EC;
    border-right: 1px solid var(--border-soft);
}
section[data-testid="stSidebar"] * { color: var(--ink); }

.brand-mark {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0 1.2rem 0;
    border-bottom: 1px solid var(--border-soft);
    margin-bottom: 1.2rem;
}
.brand-name {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 1.35rem;
    font-weight: 700;
    letter-spacing: -0.03em;
    color: var(--ink);
}
.brand-tag {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.72rem;
    padding: 0.18rem 0.55rem;
    border-left: 2px solid var(--coral);
    border-right: 2px solid var(--coral);
    border-radius: 6px;
    color: var(--ink-muted);
}

/* ---------------- HERO CANVAS SHOWCASE (AIOLOR STYLE) ---------------- */
.hero-shell {
    position: relative;
    min-height: 440px;
    border-radius: 28px;
    background: #FFFFFF;
    border: 1px solid #EFEAE1;
    box-shadow: 0 32px 64px -36px rgba(22, 21, 20, 0.16);
    overflow: hidden;
    margin-bottom: 1.8rem;
    animation: revealUp 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.hero-canvas-Mount {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
    pointer-events: none;
}
.hero-editorial {
    position: relative;
    z-index: 2;
    max-width: 540px;
    padding: 2.9rem 3rem 2.6rem 3rem;
    pointer-events: none;
}
.editorial-bracket {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.8rem;
    color: var(--ink);
    padding: 0.28rem 0.85rem;
    border-left: 2px solid var(--coral);
    border-right: 2px solid var(--coral);
    border-radius: 9px;
    margin-bottom: 1.15rem;
    background: rgba(255, 255, 255, 0.78);
    backdrop-filter: blur(6px);
}
.hero-headline {
    font-family: 'Space Grotesk', 'Plus Jakarta Sans', sans-serif;
    font-size: 3.15rem;
    font-weight: 400;
    line-height: 1.07;
    letter-spacing: -0.035em;
    color: var(--ink);
    margin: 0 0 1.05rem 0;
}
.hero-lead {
    font-size: 0.96rem;
    line-height: 1.62;
    color: #3F3C38;
    max-width: 410px;
    margin: 0 0 1.65rem 0;
}
.hero-pills {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
    pointer-events: auto;
}
.pill-solid {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.83rem;
    padding: 0.68rem 1.25rem;
    border-radius: 8px;
    background: #191817;
    color: #7CE8C8;
    border: 1px solid #191817;
    transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.pill-solid:hover {
    transform: translateY(-3px);
    box-shadow: 0 14px 26px -12px rgba(25, 24, 23, 0.55);
    color: #FFFFFF;
}
.pill-ghost {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.83rem;
    padding: 0.68rem 1.25rem;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.88);
    color: var(--ink);
    border: 1px solid #262523;
    backdrop-filter: blur(6px);
    transition: all 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.pill-ghost:hover {
    transform: translateY(-3px);
    border-color: var(--teal);
    color: var(--teal);
    box-shadow: 0 14px 24px -14px rgba(15, 138, 114, 0.4);
}

/* ---------------- Tabs cân đối 50% - 50% ---------------- */
.stTabs [data-baseweb="tab-list"] {
    display: flex !important;
    width: 100% !important;
    gap: 0.65rem;
    background: #F2EFE9;
    padding: 0.44rem;
    border-radius: 16px;
    border: 1px solid var(--border-soft);
}
.stTabs [data-baseweb="tab"] {
    flex: 1 1 0% !important;
    justify-content: center !important;
    border-radius: 11px !important;
    padding: 0.7rem 1.2rem !important;
    font-family: 'Space Grotesk', sans-serif !important;
    font-size: 0.96rem !important;
    font-weight: 500 !important;
    color: var(--ink-muted) !important;
    transition: all 0.25s ease !important;
}
.stTabs [data-baseweb="tab"]:hover {
    color: var(--teal) !important;
}
.stTabs [aria-selected="true"] {
    background: #FFFFFF !important;
    color: var(--ink) !important;
    font-weight: 600 !important;
    box-shadow: 0 8px 20px -10px rgba(22, 21, 20, 0.16) !important;
}
.stTabs [data-baseweb="tab-highlight"] {
    background-color: var(--coral) !important;
}

/* ---------------- Nút bấm tương tác nổi khối + đổi màu chữ ---------------- */
.stButton > button {
    background: #FFFFFF !important;
    color: var(--ink) !important;
    border: 1px solid var(--border-soft) !important;
    border-radius: 14px !important;
    font-family: 'Plus Jakarta Sans', sans-serif !important;
    font-weight: 600 !important;
    padding: 0.65rem 0.95rem !important;
    box-shadow: 0 6px 16px -10px rgba(22, 21, 20, 0.12) !important;
    transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
.stButton > button:hover {
    color: var(--teal) !important;
    border-color: #A7F3D0 !important;
    transform: translateY(-5px) !important;
    box-shadow: 0 20px 32px -16px rgba(15, 138, 114, 0.32) !important;
}
.stButton > button[kind="primary"] {
    background: #191817 !important;
    color: #7CE8C8 !important;
    border: 1px solid #191817 !important;
    font-family: 'JetBrains Mono', monospace !important;
}
.stButton > button[kind="primary"]:hover {
    color: #FFFFFF !important;
    background: #0F8A72 !important;
    border-color: #0F8A72 !important;
    transform: translateY(-4px) !important;
    box-shadow: 0 18px 28px -12px rgba(15, 138, 114, 0.45) !important;
}
.stDownloadButton > button {
    background: #191817 !important;
    color: #7CE8C8 !important;
    border: 1px solid #191817 !important;
    border-radius: 10px !important;
    font-family: 'JetBrains Mono', monospace !important;
    transition: all 0.28s ease !important;
}
.stDownloadButton > button:hover {
    color: #FFFFFF !important;
    background: var(--teal) !important;
    border-color: var(--teal) !important;
    transform: translateY(-3px) !important;
}

/* ---------------- Ô nhập liệu ---------------- */
.stTextInput input {
    background: #FFFFFF !important;
    color: var(--ink) !important;
    border: 1.5px solid #DFD9CE !important;
    border-radius: 13px !important;
    padding: 0.65rem 0.9rem !important;
    transition: all 0.25s ease !important;
}
.stTextInput input:focus {
    border-color: var(--teal) !important;
    box-shadow: 0 0 0 3px rgba(15, 138, 114, 0.14) !important;
}

/* ---------------- Các khối Card Editorial dưới trang ---------------- */
.kpi-card, .verdict-card, .token-box,
.stPlotlyChart, [data-testid="stPlotlyChart"],
[data-testid="stDataFrame"], [data-testid="stFileUploader"] section {
    transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1),
                box-shadow 0.34s cubic-bezier(0.22, 1, 0.36, 1),
                border-color 0.3s ease,
                color 0.25s ease !important;
}

.kpi-card {
    background: #FFFFFF;
    border: 1px solid var(--border-soft);
    border-radius: 20px;
    padding: 1.35rem 1.4rem;
    box-shadow: 0 10px 24px -18px rgba(22, 21, 20, 0.18);
    animation: revealUp 0.5s ease forwards;
}
.kpi-card:hover {
    transform: translateY(-7px);
    border-color: #BFE9DC;
    box-shadow: 0 26px 44px -22px rgba(22, 21, 20, 0.26);
}
.kpi-bracket {
    display: inline-block;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.76rem;
    color: var(--ink-muted);
    padding: 0.18rem 0.68rem;
    border-left: 2px solid var(--coral);
    border-right: 2px solid var(--coral);
    border-radius: 7px;
    margin-bottom: 0.65rem;
    transition: color 0.25s ease, border-color 0.25s ease;
}
.kpi-card:hover .kpi-bracket {
    color: var(--teal);
    border-color: var(--teal);
}
.kpi-value {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 2.0rem;
    font-weight: 500;
    color: var(--ink);
    line-height: 1.1;
    transition: color 0.25s ease;
}
.kpi-card:hover .kpi-value { color: var(--teal); }
.kpi-delta {
    font-size: 0.82rem;
    margin-top: 0.4rem;
    color: var(--ink-muted);
    transition: color 0.25s ease;
}
.kpi-card:hover .kpi-delta { color: var(--teal); }

.verdict-card {
    border-radius: 22px;
    padding: 1.55rem 1.75rem;
    margin-bottom: 1.05rem;
    background: #FFFFFF;
    border: 1px solid var(--border-soft);
    box-shadow: 0 14px 30px -20px rgba(22, 21, 20, 0.2);
    animation: revealUp 0.45s ease forwards;
}
.verdict-card:hover {
    transform: translateY(-6px);
    box-shadow: 0 28px 46px -22px rgba(22, 21, 20, 0.28);
}
.verdict-offensive:hover { border-color: #FDA4AF; }
.verdict-safe:hover { border-color: #99F6E4; }
.verdict-badge {
    display: inline-block;
    font-family: 'JetBrains Mono', monospace;
    padding: 0.24rem 0.82rem;
    border-radius: 8px;
    font-size: 0.76rem;
    margin-bottom: 0.65rem;
    border-left: 2px solid var(--coral);
    border-right: 2px solid var(--coral);
}
.badge-offensive { color: #BE123C; border-color: #E11D48; }
.badge-safe { color: #0F766E; border-color: #0F8A72; }
.verdict-title {
    font-family: 'Space Grotesk', sans-serif;
    font-weight: 500;
    font-size: 1.95rem;
    margin: 0.1rem 0 0.45rem 0;
    color: var(--ink);
    transition: color 0.25s ease;
}
.verdict-offensive:hover .verdict-title { color: #BE123C; }
.verdict-safe:hover .verdict-title { color: #0F8A72; }
.verdict-desc {
    margin: 0;
    color: var(--ink-muted);
    font-size: 0.92rem;
    transition: color 0.25s ease;
}
.verdict-safe:hover .verdict-desc { color: #0F766E; }
.verdict-offensive:hover .verdict-desc { color: #9F1239; }

.token-box {
    background: #FFFFFF;
    border: 1px solid var(--border-soft);
    border-radius: 18px;
    padding: 1.05rem 1.25rem;
    line-height: 2.0;
    font-size: 0.94rem;
    color: var(--ink);
    box-shadow: 0 10px 24px -18px rgba(22, 21, 20, 0.16);
}
.token-box:hover {
    transform: translateY(-5px);
    border-color: #BFE9DC;
    box-shadow: 0 24px 38px -20px rgba(15, 138, 114, 0.28);
}
.clean-text {
    font-family: 'JetBrains Mono', monospace;
    color: #3F3C38;
    transition: color 0.25s ease;
}
.token-box:hover .clean-text { color: var(--teal); }
.tok {
    display: inline-block;
    padding: 0.15rem 0.58rem;
    margin: 0.14rem 0.16rem;
    border-radius: 8px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.83rem;
    transition: transform 0.22s ease, box-shadow 0.22s ease;
}
.tok:hover {
    transform: translateY(-3px) scale(1.05);
    box-shadow: 0 10px 16px -10px rgba(22, 21, 20, 0.35);
}
.tok-pos { background: #FFF1F2; color: #9F1239; border: 1px solid #FECDD3; }
.tok-neg { background: #ECFDF5; color: #0F766E; border: 1px solid #A7F3D0; }
.tok-neu { background: #F7F4EE; color: #44403C; border: 1px solid #E5DFD6; }

.stPlotlyChart, [data-testid="stPlotlyChart"] {
    background: #FFFFFF;
    border: 1px solid var(--border-soft);
    border-radius: 20px;
    padding: 6px;
    box-shadow: 0 10px 24px -18px rgba(22, 21, 20, 0.16);
}
.stPlotlyChart:hover, [data-testid="stPlotlyChart"]:hover,
[data-testid="stDataFrame"]:hover {
    transform: translateY(-6px);
    border-color: #BFE9DC;
    box-shadow: 0 26px 42px -22px rgba(22, 21, 20, 0.26);
}

.section-header {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 1.3rem;
    font-weight: 500;
    letter-spacing: -0.02em;
    color: var(--ink);
    margin: 0.9rem 0 0.85rem 0;
}
.sub-label {
    display: inline-block;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.78rem;
    color: var(--ink);
    padding: 0.15rem 0.65rem;
    border-left: 2px solid var(--coral);
    border-right: 2px solid var(--coral);
    border-radius: 7px;
    margin: 0.75rem 0 0.45rem 0;
}
</style>
"""
st.markdown(CUSTOM_CSS, unsafe_allow_html=True)

# ==============================================================================
# 2. TIỀN XỬ LÝ VĂN BẢN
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
# 3. NẠP MÔ HÌNH & DỮ LIỆU MẪU
# ==============================================================================
APP_DIR = os.path.dirname(os.path.abspath(__file__))
CANDIDATE_BUNDLES = [
    os.path.join(APP_DIR, "app_bundle"),
    os.path.join(os.path.dirname(APP_DIR), "app_bundle"),
]
BUNDLE_DIR = next((p for p in CANDIDATE_BUNDLES if os.path.isdir(p)), CANDIDATE_BUNDLES[0])


@st.cache_resource
def load_models(bundle_dir: str):
    models = {"vader": SentimentIntensityAnalyzer(), "has_ml": False}
    lr_path = os.path.join(bundle_dir, "final_model_lr.joblib")
    vec_path = os.path.join(bundle_dir, "tfidf_vectorizer.joblib")
    rf_path = os.path.join(bundle_dir, "rf_model.joblib")
    vec_rf_path = os.path.join(bundle_dir, "tfidf_rf_vectorizer.joblib")

    if os.path.exists(lr_path) and os.path.exists(vec_path):
        models["lr"] = joblib.load(lr_path)
        models["tfidf"] = joblib.load(vec_path)
        models["has_ml"] = True
    if os.path.exists(rf_path) and os.path.exists(vec_rf_path):
        models["rf"] = joblib.load(rf_path)
        models["tfidf_rf"] = joblib.load(vec_rf_path)
    return models


@st.cache_data
def load_sample_batch(bundle_dir: str):
    p = os.path.join(bundle_dir, "sample_batch.csv")
    return pd.read_csv(p) if os.path.exists(p) else None


models = load_models(BUNDLE_DIR)
sample_batch_df = load_sample_batch(BUNDLE_DIR)


def predict_single(text: str, model_label: str, threshold: float):
    cleaned = clean_tweet(text)
    t0 = time.perf_counter()
    details = {"cleaned": cleaned, "tokens": []}

    if model_label == "Logistic Regression" and models["has_ml"]:
        vec = models["tfidf"].transform([cleaned])
        prob = float(models["lr"].predict_proba(vec)[0, 1])
        feature_names = models["tfidf"].get_feature_names_out()
        coefs = models["lr"].coef_.ravel()
        contribs = []
        for idx in vec.nonzero()[1]:
            contribs.append((feature_names[idx], float(vec[0, idx]) * float(coefs[idx])))
        contribs.sort(key=lambda x: abs(x[1]), reverse=True)
        details["tokens"] = contribs[:12]
    elif model_label == "Random Forest" and "rf" in models:
        vec = models["tfidf_rf"].transform([cleaned])
        prob = float(models["rf"].predict_proba(vec)[0, 1])
    else:
        comp = models["vader"].polarity_scores(cleaned or text)["compound"]
        prob = float(np.clip((1.0 - comp) / 2.0, 0.0, 1.0))

    elapsed_ms = (time.perf_counter() - t0) * 1000.0
    return prob, int(prob >= threshold), elapsed_ms, details


def plotly_light_layout(fig, title="", height=360):
    fig.update_layout(
        template="plotly_white",
        title=dict(text=title, font=dict(size=15, color="#161514", family="Space Grotesk, sans-serif")),
        paper_bgcolor="#FFFFFF",
        plot_bgcolor="#FFFFFF",
        font=dict(family="Plus Jakarta Sans, sans-serif", color="#44403C"),
        height=height,
        margin=dict(l=20, r=20, t=48, b=25),
        xaxis=dict(gridcolor="#F3EFE9", zerolinecolor="#E5DFD6"),
        yaxis=dict(gridcolor="#F3EFE9", zerolinecolor="#E5DFD6"),
    )
    return fig


# ==============================================================================
# 4. SIDEBAR EDITORIAL
# ==============================================================================
with st.sidebar:
    st.markdown(
        """
        <div class="brand-mark">
            <span class="brand-name">TweetGuard</span>
            <span class="brand-tag">AI Studio</span>
        </div>
        """,
        unsafe_allow_html=True,
    )
    st.markdown("##### Cấu hình suy luận")
    avail_models = []
    if models["has_ml"]:
        avail_models.append("Logistic Regression")
    if "rf" in models:
        avail_models.append("Random Forest")
    avail_models.append("VADER")

    selected_model = st.selectbox("Mô hình phân loại", avail_models, index=0)
    threshold = st.slider(
        "Ngưỡng quyết định", 0.10, 0.90, 0.50, 0.05,
        help="Hạ ngưỡng để bắt gắt hơn, tăng ngưỡng để giảm báo động giả.",
    )

# ==============================================================================
# 5. HERO SECTION: 3D LIQUID GLASS CAPSULE ARTWORK (HTML5 CANVAS + PARALLAX)
# ==============================================================================
st.markdown(
    f'<div class="hero-shell" id="tg-hero-shell">'
    f'<div class="hero-canvas-Mount" id="tg-canvas-mount"></div>'
    f'<div class="hero-editorial">'
    f'<span class="editorial-bracket">TweetGuard AI</span>'
    f'<h1 class="hero-headline">Kiểm duyệt nội dung,<br>vận hành bởi AI</h1>'
    f'<p class="hero-lead">Kết hợp mô hình ngôn ngữ và giải thích trọng số từ khóa để nhận diện bình luận độc hại theo thời gian thực hoặc hàng loạt.</p>'
    f'<div class="hero-pills">'
    f'<span class="pill-solid">⚡ {selected_model}</span>'
    f'<span class="pill-ghost">🎯 Ngưỡng {threshold:.2f}</span>'
    f'</div></div></div>',
    unsafe_allow_html=True,
)

# Mount 60fps interactive 3D Liquid-Glass Canvas directly into #tg-canvas-mount
components.html(
    """
    <script>
    (function() {
      const parentDoc = window.parent.document;
      const mount = parentDoc.getElementById('tg-canvas-mount');
      const shell = parentDoc.getElementById('tg-hero-shell');
      if (!mount || !shell) return;

      let canvas = mount.querySelector('canvas');
      if (!canvas) {
        canvas = parentDoc.createElement('canvas');
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.display = 'block';
        mount.innerHTML = '';
        mount.appendChild(canvas);
      }

      const ctx = canvas.getContext('2d');
      let dpr = Math.min(window.parent.devicePixelRatio || 1, 2);
      let W = 1320, H = 440;

      function resize() {
        const rect = shell.getBoundingClientRect();
        W = Math.max(rect.width, 600);
        H = Math.max(rect.height, 420);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
      }
      resize();
      window.parent.addEventListener('resize', resize);

      // 14 organic 3D liquid-glass forms matching the exact Aiolor reference composition
      const capsules = [
        // 4 small coral-peach glass droplets on bottom-left
        { x: 0.025, y: 0.84, rx: 14, ry: 15, depth: 0.35, phase: 0.0, aura: ['#FF9A76', '#FF6B4A'], blobs: [
          { dx: -0.2, dy: -0.2, r: 1.3, c: '#FFF0E5' },
          { dx: 0.15, dy: 0.25, r: 1.2, c: '#FF6B4A' },
          { dx: 0.0,  dy: 0.45, r: 1.0, c: '#8C2D38' }
        ]},
        { x: 0.068, y: 0.84, rx: 19, ry: 21, depth: 0.45, phase: 0.6, aura: ['#FF8A65', '#E0533C'], blobs: [
          { dx: -0.25, dy: -0.25, r: 1.3, c: '#FFE4D6' },
          { dx: 0.15,  dy: 0.15,  r: 1.2, c: '#FF7855' },
          { dx: 0.2,   dy: 0.4,   r: 1.0, c: '#7A2332' }
        ]},
        { x: 0.118, y: 0.84, rx: 23, ry: 25, depth: 0.55, phase: 1.2, aura: ['#FF8A65', '#D9483B'], blobs: [
          { dx: -0.2, dy: -0.25, r: 1.3, c: '#FFE8D9' },
          { dx: 0.1,  dy: 0.15,  r: 1.25, c: '#FF6B4A' },
          { dx: -0.1, dy: 0.45,  r: 1.0, c: '#6E1E32' }
        ]},
        { x: 0.175, y: 0.84, rx: 31, ry: 31, depth: 0.65, phase: 1.8, aura: ['#FFA07A', '#E0533C'], blobs: [
          { dx: -0.22, dy: -0.2, r: 1.35, c: '#FFF3E8' },
          { dx: 0.15,  dy: 0.1,  r: 1.25, c: '#FF7E55' },
          { dx: 0.25,  dy: 0.35, r: 1.1,  c: '#9E3B33' }
        ]},

        // 10 elongated 3D liquid-glass soundwave capsules across the right
        { x: 0.242, y: 0.78, rx: 24, ry: 58, depth: 0.75, phase: 2.3, aura: ['#94A3B8', '#FF7855'], blobs: [
          { dx: -0.15, dy: -0.35, r: 1.3, c: '#CBD5E1' },
          { dx: 0.15,  dy: 0.0,   r: 1.2, c: '#6B4E57' },
          { dx: 0.0,   dy: 0.45,  r: 1.25, c: '#FF7855' }
        ]},
        { x: 0.312, y: 0.71, rx: 30, ry: 96, depth: 0.9, phase: 2.9, aura: ['#FF8566', '#FF6B4A'], blobs: [
          { dx: 0.0,   dy: -0.45, r: 1.2, c: '#FF8566' },
          { dx: -0.18, dy: -0.05, r: 1.3, c: '#64748B' },
          { dx: 0.22,  dy: 0.15,  r: 1.2, c: '#5B1933' },
          { dx: -0.05, dy: 0.48,  r: 1.2, c: '#FF6B4A' }
        ]},
        { x: 0.388, y: 0.69, rx: 31, ry: 102, depth: 0.85, phase: 3.4, aura: ['#9A5B73', '#6E1538'], blobs: [
          { dx: -0.2, dy: -0.35, r: 1.25, c: '#A37B8B' },
          { dx: 0.15, dy: 0.0,   r: 1.35, c: '#4A1228' },
          { dx: 0.0,  dy: 0.42,  r: 1.2,  c: '#8C1D40' }
        ]},
        // Valley capsule (shorter dip in the middle)
        { x: 0.458, y: 0.69, rx: 22, ry: 72, depth: 0.6, phase: 4.0, aura: ['#6E1538', '#2DD4BF'], blobs: [
          { dx: -0.25, dy: -0.1, r: 1.3, c: '#4A1228' },
          { dx: 0.35,  dy: 0.05, r: 1.15, c: '#2DD4BF' },
          { dx: 0.0,   dy: 0.4,  r: 1.2, c: '#7A1C3A' }
        ]},
        // Tall coral-sunset-teal capsule
        { x: 0.538, y: 0.60, rx: 41, ry: 148, depth: 1.15, phase: 4.5, aura: ['#FF8A65', '#FF6B4A'], blobs: [
          { dx: -0.2,  dy: -0.38, r: 1.3, c: '#FFA885' },
          { dx: 0.28,  dy: -0.08, r: 1.25, c: '#2A6F75' },
          { dx: -0.18, dy: 0.25,  r: 1.35, c: '#FF6B4A' },
          { dx: 0.2,   dy: 0.45,  r: 1.1, c: '#7A1C3A' }
        ]},
        // Tall electric-cyan & coral capsule
        { x: 0.635, y: 0.52, rx: 46, ry: 184, depth: 1.3, phase: 5.1, aura: ['#C4B5FD', '#5B1933'], blobs: [
          { dx: -0.22, dy: -0.32, r: 1.35, c: '#A5F3EB' },
          { dx: -0.1,  dy: -0.05, r: 1.3,  c: '#2DD4BF' },
          { dx: 0.22,  dy: 0.18,  r: 1.25, c: '#FF7855' },
          { dx: 0.1,   dy: 0.45,  r: 1.3,  c: '#4A1228' }
        ]},
        // Centerpiece tallest emerald-coral-burgundy capsule
        { x: 0.742, y: 0.48, rx: 52, ry: 204, depth: 1.45, phase: 5.7, aura: ['#34D399', '#FF6B4A'], blobs: [
          { dx: 0.0,   dy: -0.42, r: 1.25, c: '#10B981' },
          { dx: -0.22, dy: -0.08, r: 1.35, c: '#FF7855' },
          { dx: 0.22,  dy: 0.12,  r: 1.3,  c: '#2A9D8F' },
          { dx: 0.0,   dy: 0.45,  r: 1.3,  c: '#5B1631' }
        ]},
        // Tall burgundy-maroon & turquoise capsule
        { x: 0.848, y: 0.50, rx: 46, ry: 192, depth: 1.25, phase: 6.3, aura: ['#FF785A', '#2DD4BF'], blobs: [
          { dx: 0.0,   dy: -0.45, r: 1.15, c: '#FF785A' },
          { dx: 0.1,   dy: -0.12, r: 1.4,  c: '#6E1538' },
          { dx: -0.15, dy: 0.15,  r: 1.3,  c: '#4A1228' },
          { dx: 0.15,  dy: 0.44,  r: 1.25, c: '#2DD4BF' }
        ]},
        // Tall cyan-turquoise & deep plum capsule
        { x: 0.942, y: 0.55, rx: 45, ry: 170, depth: 1.1, phase: 6.9, aura: ['#67E8F9', '#831843'], blobs: [
          { dx: -0.25, dy: -0.2, r: 1.4, c: '#5EEAD4' },
          { dx: -0.1,  dy: 0.1,  r: 1.3, c: '#0D9488' },
          { dx: 0.28,  dy: 0.15, r: 1.35, c: '#5B1631' },
          { dx: 0.0,   dy: 0.46, r: 1.15, c: '#9F1239' }
        ]}
      ];

      let mouseX = 0, mouseY = 0, targetX = 0, targetY = 0;
      parentDoc.addEventListener('mousemove', (e) => {
        const rect = shell.getBoundingClientRect();
        targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      }, { passive: true });

      const reducedMotion = window.parent.matchMedia('(prefers-reduced-motion: reduce)').matches;

      function drawCapsule(c, t) {
        const scale = Math.min(W / 1280, 1.12);
        const breathe = reducedMotion ? 1 : (1 + Math.sin(t * 1.3 + c.phase) * 0.045);
        const floatY = reducedMotion ? 0 : (Math.cos(t * 1.1 + c.phase) * 6);
        const px = mouseX * 14 * c.depth;
        const py = mouseY * 9 * c.depth;

        const cx = c.x * W + px;
        const cy = c.y * H + floatY + py;
        const rx = c.rx * scale;
        const ry = c.ry * scale * breathe;

        ctx.save();

        // 1. Directional vertical motion-blur aura at top & bottom poles
        const auraGrad = ctx.createLinearGradient(cx, cy - ry * 1.28, cx, cy + ry * 1.28);
        auraGrad.addColorStop(0, 'rgba(255,255,255,0)');
        auraGrad.addColorStop(0.15, c.aura[0] + '55');
        auraGrad.addColorStop(0.5, c.aura[1] + '22');
        auraGrad.addColorStop(0.85, c.aura[1] + '55');
        auraGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 1.16, ry * 1.26, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2. Clip to main organic capsule body
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        // Base deep glass fill
        ctx.fillStyle = '#3B1528';
        ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

        // 3. Swirling internal liquid color blobs (organic diagonal blending, zero bullseye rings)
        c.blobs.forEach((b, idx) => {
          const shiftX = reducedMotion ? 0 : Math.sin(t * 1.4 + c.phase + idx * 1.7) * (rx * 0.16);
          const shiftY = reducedMotion ? 0 : Math.cos(t * 1.2 + c.phase + idx * 1.4) * (ry * 0.10);
          const bx = cx + b.dx * rx + shiftX;
          const by = cy + b.dy * ry + shiftY;
          const br = Math.max(rx, ry) * b.r;

          const g = ctx.createRadialGradient(bx, by, br * 0.04, bx, by, br);
          g.addColorStop(0, b.c);
          g.addColorStop(0.55, b.c + 'CC');
          g.addColorStop(1, b.c + '00');

          ctx.save();
          ctx.translate(bx, by);
          ctx.scale(rx / Math.max(rx, ry) * 1.35, 1.0);
          ctx.translate(-bx, -by);
          ctx.fillStyle = g;
          ctx.fillRect(cx - rx * 3, cy - ry * 2, rx * 6, ry * 4);
          ctx.restore();
        });

        // 4. 3D Specular Glass Highlight & Rim Lighting
        const specGrad = ctx.createLinearGradient(cx - rx, cy - ry * 0.6, cx + rx, cy + ry * 0.6);
        specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
        specGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
        specGrad.addColorStop(0.75, 'rgba(18, 12, 24, 0.22)');
        specGrad.addColorStop(1, 'rgba(255, 235, 220, 0.35)');
        ctx.fillStyle = specGrad;
        ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

        // Translucent inner glass rim
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.lineWidth = Math.max(1.5, rx * 0.06);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.91, ry * 0.94, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      }

      let start = performance.now();
      function animate(now) {
        const t = (now - start) * 0.001;
        mouseX += (targetX - mouseX) * 0.06;
        mouseY += (targetY - mouseY) * 0.06;

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, W, H);

        for (let i = 0; i < capsules.length; i++) {
          drawCapsule(capsules[i], t);
        }

        // Soft editorial readability fade on upper-left behind headline
        const fade = ctx.createRadialGradient(W * 0.18, H * 0.36, 20, W * 0.18, H * 0.36, W * 0.36);
        fade.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        fade.addColorStop(0.65, 'rgba(255, 255, 255, 0.55)');
        fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, W * 0.55, H * 0.78);

        ctx.restore();
        if (!reducedMotion) {
          window.parent.requestAnimationFrame(animate);
        }
      }
      window.parent.requestAnimationFrame(animate);
    })();
    </script>
    """,
    height=0,
)

# ==============================================================================
# 6. HAI TAB CHỨC NĂNG CÂN ĐỐI
# ==============================================================================
tab1, tab2 = st.tabs(["🔍 Kiểm duyệt thời gian thực", "📦 Kiểm duyệt hàng loạt"])

# ------------------------------------------------------------------------------
# TAB 1: KIỂM DUYỆT THỜI GIAN THỰC
# ------------------------------------------------------------------------------
with tab1:
    st.markdown('<div class="section-header">Nhập hoặc chọn nhanh mẫu Tweet để kiểm tra</div>', unsafe_allow_html=True)

    presets = {
        "😡 Phản cảm": "@airline_support tbh ur service is pathetic and trash :( worst experience ever!! http://t.co/help",
        "💖 Tích cực": "Just finished my applied data science project! Everything runs smoothly <3 :-)",
        "🎭 Châm biếm": "Oh great, another app crash right before my deadline. Brilliant job guys!",
        "📢 Trung lập": "Reminder: The final project submission deadline is Friday at 11:59 PM. Good luck everyone!",
    }
    if "tweet_input" not in st.session_state:
        st.session_state.tweet_input = presets["😡 Phản cảm"]

    p_cols = st.columns(len(presets))
    for idx, (label_btn, sample_txt) in enumerate(presets.items()):
        if p_cols[idx].button(label_btn, use_container_width=True):
            st.session_state.tweet_input = sample_txt

    tweet_col1, tweet_col2 = st.columns([5, 1.1])
    with tweet_col1:
        tweet_text = st.text_input(
            "Nội dung Tweet cần kiểm duyệt",
            key="tweet_input",
            placeholder="Nhập bình luận tiếng Anh cần kiểm tra...",
        )
    with tweet_col2:
        st.markdown('<div style="height:1.75rem;"></div>', unsafe_allow_html=True)
        st.button("Kiểm duyệt →", use_container_width=True, key="btn_analyze", type="primary")

    if tweet_text.strip():
        prob, pred_lbl, lat_ms, details = predict_single(tweet_text, selected_model, threshold)
        is_off = pred_lbl == 1

        col_res, col_gauge = st.columns([1.25, 1.0], gap="large")

        with col_res:
            if is_off:
                st.markdown(
                    f'<div class="verdict-card verdict-offensive">'
                    f'<span class="verdict-badge badge-offensive">Cảnh báo phản cảm</span>'
                    f'<div class="verdict-title">Xác suất độc hại {prob*100:.2f}%</div>'
                    f'<p class="verdict-desc">Vượt ngưỡng {threshold:.2f}. Đề xuất <b>gắn cờ hoặc ẩn bình luận</b> • {lat_ms:.2f} ms</p>'
                    f'</div>',
                    unsafe_allow_html=True,
                )
            else:
                st.markdown(
                    f'<div class="verdict-card verdict-safe">'
                    f'<span class="verdict-badge badge-safe">Nội dung an toàn</span>'
                    f'<div class="verdict-title">Xác suất độc hại {prob*100:.2f}%</div>'
                    f'<p class="verdict-desc">Dưới ngưỡng {threshold:.2f}. Phù hợp để <b>hiển thị công khai</b> • {lat_ms:.2f} ms</p>'
                    f'</div>',
                    unsafe_allow_html=True,
                )

            st.markdown('<div class="sub-label">Văn bản sau khi chuẩn hóa</div>', unsafe_allow_html=True)
            cleaned_display = details["cleaned"] or "Không có ký tự hợp lệ sau khi lọc"
            st.markdown(f'<div class="token-box"><span class="clean-text">{cleaned_display}</span></div>', unsafe_allow_html=True)

            if details["tokens"]:
                st.markdown('<div class="sub-label">Giải thích từ khóa tác động</div>', unsafe_allow_html=True)
                tok_html = []
                for tok, weight in details["tokens"]:
                    cls = "tok-pos" if weight > 0.02 else ("tok-neg" if weight < -0.02 else "tok-neu")
                    sign = "+" if weight > 0 else ""
                    tok_html.append(f'<span class="tok {cls}">{tok} <b>{sign}{weight:.3f}</b></span>')
                st.markdown(f'<div class="token-box">{"".join(tok_html)}</div>', unsafe_allow_html=True)

        with col_gauge:
            bar_color = "#E11D48" if is_off else "#0F8A72"
            fig_gauge = go.Figure(
                go.Indicator(
                    mode="gauge+number+delta",
                    value=round(prob * 100, 2),
                    number={"suffix": "%", "font": {"size": 42, "color": "#161514", "family": "Space Grotesk"}},
                    delta={"reference": threshold * 100, "increasing": {"color": "#E11D48"}, "decreasing": {"color": "#0F8A72"}},
                    title={"text": "Mức độ rủi ro phản cảm", "font": {"size": 15, "color": "#44403C", "family": "Space Grotesk"}},
                    gauge={
                        "axis": {"range": [0, 100], "tickwidth": 1, "tickcolor": "#A8A29E"},
                        "bar": {"color": bar_color, "thickness": 0.72},
                        "bgcolor": "#F7F4EE",
                        "borderwidth": 0,
                        "steps": [
                            {"range": [0, threshold * 100], "color": "rgba(15, 138, 114, 0.12)"},
                            {"range": [threshold * 100, 100], "color": "rgba(225, 29, 72, 0.12)"},
                        ],
                        "threshold": {"line": {"color": "#FF6B4A", "width": 3}, "thickness": 0.82, "value": threshold * 100},
                    },
                )
            )
            fig_gauge.update_layout(paper_bgcolor="#FFFFFF", height=290, margin=dict(l=25, r=25, t=45, b=10))
            st.plotly_chart(fig_gauge, use_container_width=True)

            if details["tokens"]:
                df_tok = pd.DataFrame(details["tokens"], columns=["Token", "Weight"]).sort_values("Weight")
                df_tok["Color"] = np.where(df_tok["Weight"] >= 0, "Tăng rủi ro", "Giảm rủi ro")
                fig_bar = px.bar(
                    df_tok, x="Weight", y="Token", color="Color", orientation="h",
                    color_discrete_map={"Tăng rủi ro": "#E11D48", "Giảm rủi ro": "#0F8A72"},
                )
                plotly_light_layout(fig_bar, "Trọng số đóng góp của các từ khóa", height=250)
                fig_bar.update_layout(showlegend=False, yaxis_title="", xaxis_title="Mức độ tác động")
                st.plotly_chart(fig_bar, use_container_width=True)

# ------------------------------------------------------------------------------
# TAB 2: KIỂM DUYỆT HÀNG LOẠT
# ------------------------------------------------------------------------------
with tab2:
    st.markdown('<div class="section-header">Phân tích và lọc Tweet hàng loạt</div>', unsafe_allow_html=True)

    c_up1, c_up2 = st.columns([2, 1])
    with c_up1:
        uploaded = st.file_uploader("Tải lên tệp dữ liệu CSV hoặc TXT", type=["csv", "txt"])
    with c_up2:
        st.write("")
        st.write("")
        use_sample = st.button("🚀 Dùng 200 mẫu thực tế", use_container_width=True)

    batch_df = None
    if uploaded is not None:
        if uploaded.name.endswith(".txt"):
            lines = [ln.strip() for ln in uploaded.read().decode("utf-8", errors="ignore").splitlines() if ln.strip()]
            batch_df = pd.DataFrame({"tweet": lines})
        else:
            batch_df = pd.read_csv(uploaded)
    elif use_sample or (sample_batch_df is not None and st.session_state.get("auto_batch_loaded", False)):
        if sample_batch_df is not None:
            batch_df = sample_batch_df.copy()
            st.session_state.auto_batch_loaded = True
        else:
            st.info("Chưa có dữ liệu mẫu. Bạn có thể tải lên tệp CSV hoặc TXT bất kỳ.")

    if batch_df is not None and len(batch_df) > 0:
        text_col = next((c for c in ["tweet", "clean_text", "text"] if c in batch_df.columns), batch_df.columns[0])
        texts = batch_df[text_col].astype(str).tolist()

        probs, preds = [], []
        prog = st.progress(0, text="Đang phân tích hàng loạt...")
        for i, t in enumerate(texts):
            pr, lbl, _, _ = predict_single(t, selected_model, threshold)
            probs.append(round(pr, 4))
            preds.append(lbl)
            if i % max(1, len(texts) // 25) == 0 or i == len(texts) - 1:
                prog.progress((i + 1) / len(texts))
        prog.empty()

        res_df = batch_df.copy()
        res_df["Xác suất phản cảm"] = probs
        res_df["Dự đoán"] = np.where(np.array(preds) == 1, "Phản cảm", "An toàn")

        n_tot = len(res_df)
        n_off = int(sum(preds))
        n_safe = n_tot - n_off
        rate_off = n_off / n_tot * 100.0

        k1, k2, k3, k4 = st.columns(4)
        k1.markdown(f'<div class="kpi-card"><span class="kpi-bracket">Tổng số Tweet</span><div class="kpi-value">{n_tot:,}</div><div class="kpi-delta">Cột dữ liệu: {text_col}</div></div>', unsafe_allow_html=True)
        k2.markdown(f'<div class="kpi-card"><span class="kpi-bracket">Phản cảm</span><div class="kpi-value" style="color:#E11D48;">{n_off:,}</div><div class="kpi-delta">Cần kiểm duyệt</div></div>', unsafe_allow_html=True)
        k3.markdown(f'<div class="kpi-card"><span class="kpi-bracket">An toàn</span><div class="kpi-value" style="color:#0F8A72;">{n_safe:,}</div><div class="kpi-delta">Hợp lệ hiển thị</div></div>', unsafe_allow_html=True)
        k4.markdown(f'<div class="kpi-card"><span class="kpi-bracket">Tỷ lệ phản cảm</span><div class="kpi-value" style="color:#FF6B4A;">{rate_off:.1f}%</div><div class="kpi-delta">Ngưỡng {threshold:.2f}</div></div>', unsafe_allow_html=True)

        st.write("")
        ch_col, tbl_col = st.columns([1, 2])
        with ch_col:
            fig_donut = px.pie(
                names=["Phản cảm", "An toàn"], values=[n_off, n_safe], hole=0.62,
                color=["Phản cảm", "An toàn"],
                color_discrete_map={"Phản cảm": "#E11D48", "An toàn": "#0F8A72"},
            )
            plotly_light_layout(fig_donut, "Tỷ lệ phân loại lô dữ liệu", height=340)
            st.plotly_chart(fig_donut, use_container_width=True)

        with tbl_col:
            filter_opt = st.radio("Lọc kết quả hiển thị", ["Tất cả", "Chỉ phản cảm", "Chỉ an toàn"], horizontal=True)
            view_df = res_df.copy()
            if filter_opt == "Chỉ phản cảm":
                view_df = view_df[view_df["Dự đoán"] == "Phản cảm"]
            elif filter_opt == "Chỉ an toàn":
                view_df = view_df[view_df["Dự đoán"] == "An toàn"]

            st.dataframe(
                view_df.sort_values("Xác suất phản cảm", ascending=False),
                use_container_width=True,
                height=310,
                column_config={
                    "Xác suất phản cảm": st.column_config.ProgressColumn(
                        "Xác suất phản cảm", format="%.2f", min_value=0.0, max_value=1.0
                    )
                },
            )
            csv_bytes = res_df.to_csv(index=False).encode("utf-8-sig")
            st.download_button("⬇ Tải kết quả", data=csv_bytes, file_name="ket_qua_kiem_duyet.csv", mime="text/csv")
