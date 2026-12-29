# Blender passes -> assets/deck/home-cards.webp. The shadow fades out inside the crop, so no edge shows.
#   blender -b --factory-startup -P deck.py -- cards.png  home 10 -5 1200 24 0
#   blender -b --factory-startup -P deck.py -- shadow.png home 10 -5 400 40 only
#   bash home-picture.sh cards.png shadow.png ../../assets/deck/home-cards.webp
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "[1]format=rgba,geq=r=38:g=26:b=16:a='st(0,clip(min(min(X-15,398-X),min(Y-29,378-Y))/60,0,1));clip((alpha(X,Y)-74)*0.72,0,120)*ld(0)*ld(0)*(3-2*ld(0))',gblur=sigma=5:planes=15,scale=1200:1200:flags=bicubic[s];[s][0]overlay=format=auto,format=rgba,crop=1154:1050:44:86" -c:v libwebp -quality 84 -compression_level 6 -frames:v 1 "$3"
