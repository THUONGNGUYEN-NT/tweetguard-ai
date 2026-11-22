# TweetGuard AI — Gắn nhãn Tweet Phản Cảm (THU088)

Đồ án cuối kỳ môn **Khoa học dữ liệu ứng dụng (THU088)**: xây dựng hệ thống phân loại nhị phân phát hiện nội dung tweet mang sắc thái tiêu cực / phản cảm (`category = -1`) từ bộ dữ liệu Kaggle `Twitter_Data.csv` (162.980 dòng gốc → 160.843 tweet sạch sau khi xử lý thiếu và trùng lặp).

## Kết quả mô hình chính thức
- **Mô hình được chọn:** Logistic Regression (`C = 5,0`, `class_weight='balanced'`, TF-IDF 10.000 đặc trưng unigram + bigram)
- **Tập Test (32.169 mẫu):** Accuracy `93,22%` | Precision `80,84%` | Recall `90,39%` | F1-Score `85,35%` | Macro-F1 `90,47%`
- **Tốc độ suy luận (1.000 tweet):** `42,14 ms`

## Cấu trúc thư mục
- `KHDL_VER_3.ipynb`: Notebook thực nghiệm đầy đủ (EDA, SQL, K-Means, huấn luyện & so sánh 6 mô hình, kiểm định McNemar, phân tích lỗi, đối chiếu zero-shot RoBERTa).
- `tweet_app/server.py`: Backend Python (`ThreadingHTTPServer`) phục vụ API dự đoán đơn lẻ (`/api/predict`), hàng loạt (`/api/batch`), mẫu thực tế (`/api/sample-batch`) và giải thích trọng số từ khóa.
- `aurora_glass/`: Giao diện web (`index.html`, `styles.css`, `main.js`).
- `app_bundle/`: Mô hình đã huấn luyện (`.joblib`), bộ vector hóa TF-IDF và dữ liệu mẫu `sample_batch.csv`.
- `render.yaml` & `Dockerfile`: Cấu hình triển khai trực tuyến lên Render hoặc Hugging Face Spaces.

## Chạy ứng dụng trên máy cục bộ
```bash
pip install -r requirements-web.txt
python tweet_app/server.py
```
Mở trình duyệt tại `http://localhost:8502`.
