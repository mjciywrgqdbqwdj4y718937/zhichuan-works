from PIL import Image, ImageOps
import os
new=r'D:\DSH视频\zhichuan-studio\public\media'
def fit(src,dst,center=(0.5,0.5)):
    im=Image.open(src).convert('RGB')
    im=ImageOps.fit(im,(1600,1000),method=Image.LANCZOS,centering=center)
    im.save(dst,'JPEG',quality=88,optimize=True)
    print(os.path.basename(dst), round(os.path.getsize(dst)/1024),'KB')
pairs={
 'heartlink': (r'D:\DSH视频\zhichuan-studio\references\heartlink-app.png', r'D:\DSH视频\zhichuan-studio\references\heartlink-app.png', (0.5,0.5)),
 'baichuan': (r'D:\DSH视频\zhichuan-studio\references\baichuan.png', r'D:\DSH视频\zhichuan-studio\references\baichuan.png', (0.5,0.35)),
 'jingyu': (r'D:\DSH视频\zhichuan-studio\references\jingyu-site.png', r'D:\DSH视频\zhichuan-studio\references\jingyu-site.png', (0.5,0.35)),
 'yilu': (r'C:\Users\MN\Documents\deepseek-harness\default-workspace\chat-companion-console\previews\01-overview.png', r'C:\Users\MN\Documents\deepseek-harness\default-workspace\chat-companion-console\previews\01-overview.png', (0.5,0.5)),
 'typography': (r'C:\Users\MN\Documents\deepseek-harness\default-workspace\coke_font\shots\p5_now.png', r'C:\Users\MN\Documents\deepseek-harness\default-workspace\coke_font\shots\p5_now.png', (0.5,0.38)),
}
for k,(c,h,center) in pairs.items():
    fit(c, os.path.join(new, f'card-{k}.jpg'), center)
    fit(h, os.path.join(new, f'case-{k}.jpg'), center)
# remove old unused
for k in ('stablegen','whale','villa'):
    for f in (f'card-{k}.jpg', f'case-{k}.jpg'):
        p=os.path.join(new,f)
        if os.path.exists(p): os.remove(p); print('removed',f)
