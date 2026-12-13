FROM python:3.12-slim
WORKDIR /app
COPY requirements-lock.txt ./
RUN pip install --no-cache-dir --only-binary=:all: -r requirements-lock.txt && useradd --create-home voltera
COPY backend/*.py ./backend/
COPY frontend/dist ./frontend/dist
COPY REVISION ./
RUN chown voltera:voltera backend
USER voltera
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/version',timeout=3)"
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","8000"]
