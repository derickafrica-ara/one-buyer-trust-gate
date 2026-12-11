# Turns scene PNGs into zoomed clips with ffmpeg; the clips are joined with 0.6 s crossfades into docs/media/demo.mp4.
set -e
cd /tmp/vid; mkdir -p clips
FPS=30
while read n d z fx fy; do
  F=$((d*FPS))
  ZP="scale=3840:2160,zoompan=z='1+($z-1)*on/$F':x='max(0,min(iw-iw/zoom,$fx*2-iw/zoom/2))':y='max(0,min(ih-ih/zoom,$fy*2-ih/zoom/2))':d=$F:s=1920x1080:fps=$FPS"
  if [ -f scenes/${n}_cap.png ]; then
    ffmpeg -nostdin -y -loglevel error -loop 1 -i scenes/$n.png -loop 1 -i scenes/${n}_cap.png -filter_complex "[0:v]$ZP[b];[1:v]format=rgba,fade=t=in:st=0.4:d=0.5:alpha=1[c];[b][c]overlay=0:0:shortest=1,format=yuv420p" -frames:v $F -c:v libx264 -preset medium -crf 18 clips/$n.mp4
  else
    ffmpeg -nostdin -y -loglevel error -loop 1 -i scenes/$n.png -vf "$ZP,format=yuv420p" -frames:v $F -c:v libx264 -preset medium -crf 18 clips/$n.mp4
  fi
done <<LIST
01_title 5 1.04 960 540
02_problem 7 1.04 960 540
03_risk 6 1.05 700 500
04_happy 8 1.10 1250 330
05_collision 9 1.10 950 300
06_wrong 9 1.10 950 300
07_evals 8 1.04 960 500
08_arch 8 1.04 960 560
09_outcome 7 1.04 960 560
10_deploy 7 1.03 960 540
LIST
