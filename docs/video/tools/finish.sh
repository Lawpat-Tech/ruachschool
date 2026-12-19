#!/bin/bash
# Mux each scene recording with its Mgbeke voiceover and a role label -> ruach-school/docs/video/clips
set -e
S="${REC_DIR:-$(cd "$(dirname "$0")" && pwd)}"   # folder holding clips/sceneNN.mp4 from record.js
V="$(cd "$(dirname "$0")/../../voiceover" && pwd)"
OUT="$(cd "$(dirname "$0")/.." && pwd)/clips"; mkdir -p "$OUT"
FONT="/System/Library/Fonts/Supplemental/Arial Bold.ttf"
labels=("" "WELCOME" "JOINING RUACH" "STUDENT VIEW" "STUDENT VIEW · INVITE \& SPONSOR" "GROUP PASTOR VIEW · NO SMARTPHONE" "GROUP PASTOR \& ASSISTANTS VIEW" "SCHOOL OFFICE (ADMIN) VIEW" "VICE CHANCELLOR \& SUPER ADMIN VIEW" "RUACH SCHOOL")
for n in "$@"; do nn=$(printf %02d $n); L=${labels[$n]}
  ffmpeg -v error -y -i "$S/clips/scene$nn.mp4" -i "$V/scene$nn.mp3" -filter_complex \
   "[0:v]drawtext=fontfile='$FONT':text='$L':fontsize=30:fontcolor=white:box=1:boxcolor=0x3b0f8a@0.88:boxborderw=18:x=w-tw-60:y=h-th-60[v];[1:a]apad=pad_dur=0.8,afade=t=in:d=0.05[a]" \
   -map "[v]" -map "[a]" -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -shortest "$OUT/$nn-scene.mp4"
  echo "$nn $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$nn-scene.mp4")"
done
