FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --retries 10 --timeout 60 -r requirements.txt
COPY app.py .
RUN useradd --system --uid 10001 --home-dir /app flowganic && mkdir /data && chown flowganic:flowganic /data
USER flowganic
EXPOSE 8000
CMD ["python", "app.py"]

