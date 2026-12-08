# TripPilot API container (Render, or anywhere Docker runs). Listens on $PORT (default 7860).
# Keys come from the host's secret settings as environment variables; nothing secret is in the image.
FROM python:3.12-slim

RUN useradd -m -u 1000 user
WORKDIR /home/user/app

COPY --chown=user pyproject.toml ./
COPY --chown=user app ./app
RUN pip install --no-cache-dir .

USER user
ENV APP_ENV=production PYTHONUNBUFFERED=1
EXPOSE 7860
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-7860} --proxy-headers --forwarded-allow-ips '*'"]
