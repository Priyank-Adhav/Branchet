#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
out=../frontend/public/assets/showcase
mkdir -p "$out"

# Encode from the tour master to keep small text sharp through camera moves.
clip() {
  ffmpeg -nostdin -loglevel error -y -ss "$2" -i out/visual.mp4 -t "$3" -an \
    -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libx264 -pix_fmt yuv420p \
    -preset slow -crf 25 -maxrate 1500k -bufsize 2000k -movflags +faststart "$out/$1.mp4"
  ffmpeg -nostdin -loglevel error -y -ss "$4" -i "$out/$1.mp4" -frames:v 1 \
    -c:v libwebp -quality 88 "$out/$1.webp"
}

# Name, start, duration, poster offset in seconds
clip variants 20.33 12.67 4.5
clip history 33 11.67 5.9
clip assistant 61 11.67 8.7
clip sharing 79.33 5.34 2.4
