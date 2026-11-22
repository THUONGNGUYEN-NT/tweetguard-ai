FROM python:3.11-slim

WORKDIR /app

COPY requirements-web.txt .
RUN pip install --no-cache-dir -r requirements-web.txt

COPY tweet_app/ ./tweet_app/
COPY aurora_glass/ ./aurora_glass/
COPY app_bundle/ ./app_bundle/

ENV PORT=7860
ENV HOST=0.0.0.0
EXPOSE 7860

CMD ["python", "-u", "tweet_app/server.py"]
