FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        texlive-full \
    && rm -rf /var/lib/apt/lists/*

RUN useradd --system --uid 10001 --create-home texuser
WORKDIR /work
USER 10001:10001

ENTRYPOINT ["pdflatex"]
