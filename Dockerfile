# Stage 1: Build React + Vite PWA frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /build/client
COPY client/package.json client/package-lock.json* ./
RUN npm ci || npm install
COPY client/ ./
RUN npm run build

# Stage 2: Python FastAPI runtime serving API + built PWA
FROM python:3.12-slim
WORKDIR /app

COPY server/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY server/main.py server/ai_healing.py server/supabase_store.py ./
COPY --from=frontend-builder /build/client/dist ./static

ENV PORT=8080
EXPOSE 8080

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}"]
