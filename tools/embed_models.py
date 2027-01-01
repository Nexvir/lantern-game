# ساخت js/models-data.js از فایل‌های GLB (برای کار بازی با file:// بدون سرور)
# استفاده: python3 tools/embed_models.py <پوشه‌ی glb>
import base64, glob, os, sys
src_dir = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/build/cast3/glb'
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
items = []
for f in sorted(glob.glob(os.path.join(src_dir, '*.glb'))):
    name = os.path.basename(f)[:-4]
    items.append('"%s":"%s"' % (name, base64.b64encode(open(f, 'rb').read()).decode()))
head = '/* مدل‌های GLB به‌صورت base64. بازسازی: python3 tools/embed_models.py <پوشه‌ی glb> */\n'
open(os.path.join(root, 'js', 'models-data.js'), 'w').write(head + 'const MODEL_DATA={\n' + ',\n'.join(items) + '\n};\n')
print('ok', len(items), 'models')
