FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY . ./backend
RUN useradd --create-home appuser
USER appuser
EXPOSE 3000
CMD ["gunicorn", "backend.app:app", "-k", "uvicorn_worker.UvicornWorker", "--bind", "0.0.0.0:3000", "--workers", "2", "--access-logfile", "-", "--error-logfile", "-"]
