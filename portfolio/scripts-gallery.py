from PIL import Image, ImageOps
import os
new=r'D:\DSH视频\zhichuan-studio\public\media'
pairs={
 'gallery-atlas': (r'D:\DSH视频\zhichuan-studio\references\travel-home.png',(0.5,0.4)),
 'gallery-wildfire': (r'D:\DSH视频\zhichuan-studio\references\wildfire-home.png',(0.5,0.45)),
 'gallery-duiwang': (r'D:\DSH视频\对望三章\slides_jpg\slide-09.jpg',(0.5,0.5)),
 'gallery-yilu': (r'C:\Users\MN\Documents\deepseek-harness\default-workspace\chat-companion-console\previews\02-memory.png',(0.5,0.5)),
 'gallery-typography': (r'C:\Users\MN\Documents\deepseek-harness\default-workspace\hw_font\shots\geo_final.png',(0.5,0.5)),
}
for k,(src,c) in pairs.items():
    im=Image.open(src).convert('RGB'); im=ImageOps.fit(im,(1600,1000),method=Image.LANCZOS,centering=c); im.save(os.path.join(new,f'{k}.jpg'),'JPEG',quality=88,optimize=True); print(k, round(os.path.getsize(os.path.join(new,f'{k}.jpg'))/1024),'KB')
