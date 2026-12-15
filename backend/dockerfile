FROM python:3.11-slim

LABEL maintainer="Amr Elkfrawy"

ENV PYTHONUNBUFFERED=1

COPY requirements.txt /tmp/requirements.txt
COPY requirements.dev.txt /tmp/requirements.dev.txt

WORKDIR /backend
EXPOSE 8000

ARG DEV=false

RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

RUN python -m venv /py && \
    /py/bin/pip install --upgrade pip && \
    /py/bin/pip install -r /tmp/requirements.txt && \
    if [ "$DEV" = "true" ]; then \
        /py/bin/pip install -r /tmp/requirements.dev.txt; \
    fi && \
    rm -rf /tmp/requirements.txt /tmp/requirements.dev.txt && \
    useradd -m django-user

COPY . /backend

RUN mkdir -p /backend/logs && \
    chown -R django-user:django-user /backend

ENV PATH="/py/bin:$PATH"

USER django-user