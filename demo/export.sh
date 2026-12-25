#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/out"
mkdir -p clips
encode() {
  ffmpeg -nostdin -hide_banner -loglevel error -y "$@"
}
soundtrack() {
  encode -i "$1" -i "$2.wav" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -movflags +faststart "$3"
}
soundtrack visual.mp4 tour Branchet-tour.mp4
soundtrack Branchet.mp4 teaser Branchet-teaser.mp4

# Match the score's cue sheet. All edit boundaries fall on whole seconds.
cat > social.txt <<'LIST'
file visual.mp4
inpoint 0
outpoint 6
file visual.mp4
inpoint 20
outpoint 33
file visual.mp4
inpoint 37
outpoint 41
file visual.mp4
inpoint 55
outpoint 59
file visual.mp4
inpoint 65
outpoint 71
file visual.mp4
inpoint 80
outpoint 83
file visual.mp4
inpoint 86
outpoint 90
LIST
encode -f concat -segment_time_metadata 1 -i social.txt -i social.wav -vf 'select=concatdec_select,setpts=N/(60*TB)' \
  -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart Branchet-social.mp4

clip() {
  encode -ss "$2" -i visual.mp4 -t "$3" -an -vf 'fps=30,scale=1280:720:flags=lanczos' \
    -c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -movflags +faststart "clips/$1.mp4"
}
clip editing 12.33 7.34
clip variants 20.33 12.67
clip history 33 11.67
clip apply-change 45.33 7.34
clip library 53.33 7.67
clip assistant 61 11.67
clip checks 73.33 5.34
clip sharing 79.33 5.34
