from PIL import Image, ImageOps
import os, shutil
new=r'D:\DSH视频\zhichuan-studio\public\media'
os.makedirs(new, exist_ok=True)
def fit(src,dst,size=(1600,1000),center=(0.5,0.5)):
    im=Image.open(src).convert('RGB')
    if im.width < im.height and center == (0.5,0.5):
        center=(0.5,0.35)
    im=ImageOps.fit(im,size,method=Image.LANCZOS,centering=center)
    im.save(dst,'JPEG',quality=88,optimize=True)
    print(os.path.basename(dst), im.size, round(os.path.getsize(dst)/1024),'KB')
srcs={
 'atlas': (r'D:\DSH视频\zhichuan-studio\references\travel-home.png', r'D:\DSH视频\zhichuan-studio\references\travel-explore.png'),
 'wildfire': (r'D:\DSH视频\zhichuan-studio\references\wildfire-home.png', r'D:\DSH视频\zhichuan-studio\references\wildfire-explore.png'),
 'duiwang': (r'D:\DSH视频\对望三章\slides_jpg\slide-09.jpg', r'D:\DSH视频\对望三章\slides_jpg\slide-03.jpg'),
 'wang': (r'D:\DSH视频\00_总览拼版\preview_4times.png', r'D:\DSH视频\00_总览拼版\preview_4times.png'),
 'kaizhi': (r'D:\DSH视频\output\分镜一览_纯动画版.jpg', r'D:\DSH视频\output\分镜一览_纯动画版.jpg'),
 'stablegen': (r'D:\DSH视频\StableGen作品\02_渲染\苏晚_主视觉_v2.png', r'D:\DSH视频\StableGen作品\05_Godot演示\运行截图.png'),
 'whale': (r'C:\Users\MN\Documents\dsh-whale-girl-live2d\docs\screenshots\01-待机.jpg', r'C:\Users\MN\Documents\dsh-whale-girl-live2d\docs\share\分享图-1-主图.png'),
 'villa': (r'D:\DSH视频\zhichuan-studio\references\villa-browser.png', r'D:\DSH视频\zhichuan-studio\references\villa-browser.png'),
}
for k,(c,h) in srcs.items():
    fit(c, os.path.join(new, f'card-{k}.jpg'))
    fit(h, os.path.join(new, f'case-{k}.jpg'))
# videos
shutil.copyfile(r'D:\DSH视频\output\开智小曲_三笔税_纯动画版_横屏.mp4', os.path.join(new,'kaizhi.mp4'))
print('video kaizhi', round(os.path.getsize(os.path.join(new,'kaizhi.mp4'))/1024/1024,2),'MB')
