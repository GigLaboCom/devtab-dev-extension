#!/usr/bin/env bash
# First cut of the promo video (docs: store/promo-assets.md in the docs repository): the composed store images of
# ./compose.mjs as stills with a slow push-in (zoompan), crossfades between them, the tile as the intro and the marquee
# as the outro, music faded in and out. 1920×1080, 30 fps, H.264 + AAC, ~36 s. Split: intro 3 s, terminal 10 s,
# projects 10 s, tools 10 s, outro 3 s (the owner's 30/30/30).
# The full cut (live captures of typing, cursor highlight, the skills' timing) is the next step of the plan.
# Usage: scripts/promo/video.sh <assets dir (…/en)> <music.mp3> <out.mp4>
set -euo pipefail
A="$1"; MUSIC="$2"; OUT="$3"
S="$A/store"
# name:seconds
SEGS=(
  "promo-tile-440x280.png:3"
  "01-terminal-1280x800.png:10"
  "02-projects-review-1280x800.png:5"
  "03-projects-blame-1280x800.png:5"
  "04-palette-1280x800.png:5"
  "05-tools-jwt-1280x800.png:5"
  "marquee-1400x560.png:4"
)
FPS=30; X=0.6
inputs=(); filters=""; i=0
for seg in "${SEGS[@]}"; do
  f="${seg%%:*}"; d="${seg##*:}"; n=$(( d * FPS ))
  inputs+=(-loop 1 -t "$d" -i "$S/$f")
  # Fit into 1920×1080 on the brand's dark, then a slow push-in toward the centre.
  zy="ih/2-(ih/zoom/2)"
  filters+="[$i:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0B0F15,"
  filters+="scale=3840:2160,zoompan=z='min(1+0.0009*on,1.12)':x='iw/2-(iw/zoom/2)':y='$zy':d=$n:s=1920x1080:fps=$FPS,setsar=1,format=yuv420p[v$i];"
  i=$((i+1))
done
# Crossfades.
prev="v0"; off=0; first="${SEGS[0]##*:}"; off=$(echo "$first - $X" | bc)
for ((k=1; k<i; k++)); do
  d="${SEGS[$k]##*:}"
  filters+="[$prev][v$k]xfade=transition=fade:duration=$X:offset=$off[x$k];"
  prev="x$k"; off=$(echo "$off + $d - $X" | bc)
done
total=$(echo "$off + $X" | bc)
filters+="[$i:a]atrim=0:$total,afade=t=in:d=1,afade=t=out:st=$(echo "$total - 2" | bc):d=2,loudnorm=I=-16:TP=-1.5[a]"
ffmpeg -v error -y "${inputs[@]}" -i "$MUSIC" -filter_complex "$filters" -map "[$prev]" -map "[a]" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart -t "$total" "$OUT"
echo "✓ $OUT (${total} s)"
