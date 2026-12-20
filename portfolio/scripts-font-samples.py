from PIL import Image, ImageDraw, ImageFont
import os
fonts=[
 ('MiSans',r'C:\Windows\Fonts\MiSans-Regular.otf'),
 ('HYZhongHeiTi',r'C:\Windows\Fonts\HYZhongHeiTi-197.ttf'),
 ('FZSTK',r'C:\Windows\Fonts\FZSTK.TTF'),
 ('FZYTK',r'C:\Windows\Fonts\FZYTK.TTF'),
 ('NotoSansSC',r'C:\Windows\Fonts\NotoSansSC-VF.ttf'),
 ('NotoSerifSC',r'C:\Windows\Fonts\NotoSerifSC-VF.ttf'),
 ('STXingka',r'C:\Windows\Fonts\STXINGKA.TTF'),
 ('STKaiti',r'C:\Windows\Fonts\STKAITI.TTF'),
]
W=1400; H=140*len(fonts); im=Image.new('RGB',(W,H),(240,239,233)); d=ImageDraw.Draw(im)
for i,(name,path) in enumerate(fonts):
    try:
        f=ImageFont.truetype(path,72)
        d.text((20, i*140+10), '止川 ZHICHUAN 把想法做成会跑的产品', font=f, fill=(10,10,10))
        d.text((20, i*140+96), f'{name} — 0123456789 / Design × Code', font=ImageFont.truetype(r'C:\Windows\Fonts\MiSans-Regular.otf',22), fill=(90,90,85))
    except Exception as e:
        d.text((20, i*140+40), f'{name}: {e}', fill=(200,0,0))
im.save(r'D:\DSH视频\zhichuan-studio\references\font-samples.png')
print('saved')
