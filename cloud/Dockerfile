FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY portable/package*.json portable/
RUN npm ci --prefix portable --no-fund --no-audit
COPY portable/ portable/
COPY sana/static/ sana/static/
RUN node portable/build.mjs

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 SANA_CLOUD_MODEL=/app/small.gguf
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libstdc++6 ca-certificates curl && rm -rf /var/lib/apt/lists/*
COPY assistant/requirements.txt requirements.txt
RUN pip install --no-cache-dir -r requirements.txt \
    'https://github.com/abetlen/llama-cpp-python/releases/download/v0.3.19/llama_cpp_python-0.3.19-cp312-cp312-linux_x86_64.whl#sha256=ca1b372a3f5b30dcd0a73179a33b0f675adbb805bc64f6f656f208a71ff631d4'
RUN curl -fsSL --retry 3 'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf' -o small.gguf \
    && echo '2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d  small.gguf' | sha256sum -c -
COPY --from=web /app/portable/dist portable/dist
COPY --from=web /app/portable/corpus.json portable/
COPY assistant/__init__.py assistant/api.py assistant/
USER 10001
CMD ["sh","-c","exec uvicorn assistant.api:app --host 0.0.0.0 --port ${PORT:-10000} --no-access-log --limit-concurrency 12"]
