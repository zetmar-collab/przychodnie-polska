from PIL import Image, ImageDraw
from pathlib import Path
root=Path(__file__).resolve().parent.parent/'public'
for size in (192,512):
    im=Image.new('RGB',(size,size),'#12645b')
    draw=ImageDraw.Draw(im)
    scale=size/512
    draw.polygon([(round(x*scale),round(y*scale)) for x,y in [(218,130),(294,130),(294,218),(382,218),(382,294),(294,294),(294,382),(218,382),(218,294),(130,294),(130,218),(218,218)]],fill='white')
    im.save(root/f'icon-{size}.png')
    if size==512:im.save(root/'icon-maskable.png')
