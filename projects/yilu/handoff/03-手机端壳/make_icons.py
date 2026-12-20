# -*- coding: utf-8 -*-
from PIL import Image
import os

src = r"C:\Users\MN\Documents\deepseek-harness\default-workspace\apk-build\logo-raw.png"
base = r"C:\Users\MN\Documents\deepseek-harness\default-workspace\apk-build\res"

sizes = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

img = Image.open(src).convert("RGBA")
print("source:", img.size)

for folder, px in sizes.items():
    out_dir = os.path.join(base, folder)
    os.makedirs(out_dir, exist_ok=True)
    im = img.resize((px, px), Image.LANCZOS)
    im.save(os.path.join(out_dir, 'ic_launcher.png'), 'PNG')
    print(folder, px, 'ok')

# 512 展示图 + ico
img.resize((512, 512), Image.LANCZOS).save(
    r"C:\Users\MN\Documents\deepseek-harness\default-workspace\apk-build\logo-512.png", "PNG")

# Windows ico（多尺寸）
ico_sizes = [(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)]
img.resize((256,256), Image.LANCZOS).save(
    r"C:\Users\MN\Documents\deepseek-harness\default-workspace\apk-build\app.ico",
    format='ICO', sizes=ico_sizes)
print("done")
