#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
node render.mjs --readme
cd out

# A small upload copy for attaching to the README through GitHub's editor.
flags=(-v error -nostdin -y -i Branchet-tour.mp4 -vf 'fps=30,scale=1280:720:flags=lanczos' -c:v libx264 -preset fast -b:v 722k -passlogfile tour-pass)
ffmpeg "${flags[@]}" -pass 1 -an -f null /dev/null
ffmpeg "${flags[@]}" -pass 2 -c:a aac -b:a 96k -movflags +faststart Branchet-web.mp4
