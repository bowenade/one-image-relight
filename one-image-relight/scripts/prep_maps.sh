#!/usr/bin/env bash
# Resize the base image and the 7 raw model outputs to one size, clean them up,
# and write them where the viewer expects them.
#
#   prep_maps.sh RAW_DIR MAPS_DIR [WIDTH]
#
# RAW_DIR  holds base.* albedo.* depth.* normal.* roughness.* metallic.* emission.* motion.*
#          (png / jpg / jpeg / webp, any size, any mix). Missing maps are skipped;
#          the viewer falls back to a neutral value for them.
# MAPS_DIR is the viewer's maps/ folder.
# WIDTH    output width in pixels, default 1920. Height follows the base image.
#
# Tunables (environment variables):
#   ALBEDO_MODE=mix|model|base   mix (default): keep the photo's fine detail and take only the
#                                large-scale brightness from the model's de-lit image.
#                                model: use the model's albedo as is. base: use the photo as is.
#   ALBEDO_SIGMA=18              blur radius of the mix, in pixels at WIDTH=1920
#   MTL_CUT=175                  metallic: pixels brighter than this become white, the rest black
#   EMI_CUT=140                  emission: pixels darker than this (0-255 luma) become black
#
# Needs ffmpeg and ffprobe.
set -euo pipefail
RAW=${1:?usage: prep_maps.sh RAW_DIR MAPS_DIR [WIDTH]}
OUT=${2:?usage: prep_maps.sh RAW_DIR MAPS_DIR [WIDTH]}
W=${3:-1920}
ALBEDO_MODE=${ALBEDO_MODE:-mix}
MTL_CUT=${MTL_CUT:-175}
EMI_CUT=${EMI_CUT:-140}

command -v ffmpeg >/dev/null || { echo "ffmpeg not found" >&2; exit 1; }
find_src() { for e in png jpg jpeg webp PNG JPG JPEG WEBP; do [ -f "$RAW/$1.$e" ] && { echo "$RAW/$1.$e"; return; }; done; return 0; }
FF=(ffmpeg -loglevel error -y)

BASE=$(find_src base)
[ -n "$BASE" ] || { echo "no base image in $RAW (expected base.png or base.jpg)" >&2; exit 1; }
IFS=x read -r BW BH < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0:s=x "$BASE")
H=$(( (W * BH / BW + 1) / 2 * 2 ))
SIG=$(awk -v w="$W" -v s="${ALBEDO_SIGMA:-18}" 'BEGIN{printf "%.1f", s*w/1920}')
SC="scale=${W}:${H}:flags=lanczos"
mkdir -p "$OUT"
echo "base ${BW}x${BH} -> ${W}x${H}"
"${FF[@]}" -i "$BASE" -vf "$SC" -q:v 2 "$OUT/base.jpg"

for n in albedo depth normal roughness metallic emission motion; do
  f=$(find_src "$n")
  if [ -z "$f" ]; then
    echo "skip $n (no file)"
    # a stale map from another scene would be worse than none
    rm -f "$OUT/$n.jpg" "$OUT/$n.png"
    continue
  fi
  case $n in
    albedo)
      case $ALBEDO_MODE in
        # The model's de-lit image usually comes back simplified, a bit like an illustration.
        # Keep only its low frequencies (where the baked light was removed) and take the
        # fine detail from the photo:  out = photo * blur(model) / blur(photo)
        mix)   "${FF[@]}" -i "$BASE" -i "$f" -filter_complex "[0]${SC},format=gbrp,split=2[b0][b1];[1]${SC},format=gbrp,gblur=sigma=${SIG}[vb];[b1]gblur=sigma=${SIG}[bb];[vb][bb]blend=all_expr='clip(128*A/max(B\,4)\,0\,255)'[r];[b0][r]blend=all_expr='clip(A*B/128\,0\,255)'" -q:v 2 "$OUT/albedo.jpg" ;;
        model) "${FF[@]}" -i "$f" -vf "$SC" -q:v 2 "$OUT/albedo.jpg" ;;
        base)  cp "$OUT/base.jpg" "$OUT/albedo.jpg" ;;
        *) echo "unknown ALBEDO_MODE $ALBEDO_MODE" >&2; exit 1 ;;
      esac ;;
    # depth and normal stay PNG: JPEG blocks show up as ripples in the lighting
    depth)    "${FF[@]}" -i "$f" -vf "${SC},format=gray" "$OUT/depth.png" ;;
    normal)   "${FF[@]}" -i "$f" -vf "$SC" "$OUT/normal.png" ;;
    # metallic is a two-tone mask; models sometimes leak a patch of the photo into it
    metallic) "${FF[@]}" -i "$f" -vf "${SC},format=gray,lut=y='if(gt(val,${MTL_CUT}),255,0)',gblur=sigma=0.7" -q:v 2 "$OUT/metallic.jpg" ;;
    # emission must be black wherever nothing emits, or the whole frame glows
    emission) "${FF[@]}" -i "$f" -filter_complex "[0]${SC},format=gbrp,split[a][b];[a]format=gray,lut=y='clip((val-${EMI_CUT})*4,0,255)',format=gbrp[m];[b][m]blend=all_mode=multiply" -q:v 2 "$OUT/emission.jpg" ;;
    *)        "${FF[@]}" -i "$f" -vf "${SC},format=gray" -q:v 2 "$OUT/$n.jpg" ;;
  esac
  echo "ok   $n"
done
[ -f "$OUT/albedo.jpg" ] || cp "$OUT/base.jpg" "$OUT/albedo.jpg"
[ -f "$OUT/config.json" ] || printf '{\n "title": "",\n "defaults": {}\n}\n' > "$OUT/config.json"
echo "maps written to $OUT"
