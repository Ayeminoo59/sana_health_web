FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY portable/package*.json portable/
RUN npm ci --prefix portable --no-fund --no-audit
COPY portable/ portable/
COPY sana/static/ sana/static/
RUN node portable/build.mjs

FROM python:3.12-slim-bookworm AS wheels
RUN apt-get update && apt-get install -y --no-install-recommends build-essential cmake ninja-build
ENV CMAKE_BUILD_PARALLEL_LEVEL=2 CMAKE_ARGS="-DGGML_NATIVE=OFF -DGGML_AVX512=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF -DLLAMA_BUILD_SERVER=OFF -DLLAMA_CURL=OFF"
RUN pip wheel --no-cache-dir --no-deps --no-binary=llama-cpp-python --wheel-dir=/wheels llama-cpp-python==0.3.18

FROM python:3.12-slim-bookworm
WORKDIR /app
ENV PYTHONUNBUFFERED=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 SANA_CLOUD_MODEL=/app/small.gguf
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libstdc++6 ca-certificates curl && rm -rf /var/lib/apt/lists/*
COPY assistant/requirements.txt requirements.txt
COPY --from=wheels /wheels /wheels
RUN pip install --no-cache-dir -r requirements.txt /wheels/*.whl && python -c "import llama_cpp"
RUN curl -fsSL --retry 3 'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/09816acd5d99df7be770d85ea30822623dab342c/SmolLM2-135M-Instruct-Q4_K_M.gguf' -o small.gguf \
    && echo '2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d  small.gguf' | sha256sum -c -
COPY --from=web /app/portable/dist portable/dist
COPY --from=web /app/portable/corpus.json portable/
COPY assistant/__init__.py assistant/api.py assistant/
USER 10001
RUN python -c "from assistant.api import health; assert health()['mode'] == 'cloud'"
CMD ["sh","-c","exec uvicorn assistant.api:app --host 0.0.0.0 --port ${PORT:-10000} --no-access-log --limit-concurrency 12"]
