FROM python:3.11-slim
WORKDIR /app
# X 用の画像に使う日本語の字体
RUN apt-get update && apt-get install -y --no-install-recommends fonts-noto-cjk && rm -rf /var/lib/apt/lists/*
ENV POST_FONT=/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc POST_FONT_BOLD=/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY download.py build.py job.py post.py buffer_x.py ./
ENV PYTHONUNBUFFERED=1
CMD ["python", "job.py"]
