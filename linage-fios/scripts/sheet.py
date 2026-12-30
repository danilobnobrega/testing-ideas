from PIL import Image
import glob,sys
for m,w,h,c in(('desk',800,450,2),('mob',330,714,6)):
  f=sorted(glob.glob(f'shots/{m}-*.png'));s=Image.new('RGB',(w*c,h*-(-len(f)//c)))
  for i,x in enumerate(f): s.paste(Image.open(x).convert('RGB').resize((w,h),1),(i%c*w,i//c*h))
  s.save(f'shots/sheet-{m}.png')
