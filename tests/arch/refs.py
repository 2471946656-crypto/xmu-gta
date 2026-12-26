import os,sys,re,glob,shlex,subprocess
from pathlib import Path
from urllib.parse import urljoin
from concurrent.futures import ThreadPoolExecutor as Exec
from PIL import Image,ImageDraw
path=Path('refs/arch')
links={}
for fp in path.glob('*.txt'):
 txt=fp.read_text()
 if not txt.startswith('[read '):continue
 url=re.findall('url="([^"]+)"',txt)[0]
 for i,src in enumerate(re.findall('src="([^"]+)"',txt)[:20]):
  if src.startswith('data:'):continue
  src=urljoin(url,src)
  if src.split('/')[2]!=url.split('/')[2] or not src.startswith('https://'):continue
  links[fp.stem+'-'+str(i)]=src
def download(pair):
 key,src=pair
 p=path/(key+'.jpg')
 if not p.exists():
  subprocess.run(['curl','--max-time','30','--retry','1','-fsSL',src,'-o',str(p)])
 try:
  i=Image.open(p)
  if min(i.size)<70:return
  return (key,i)
 except:return
with Exec(1) as ex:res=[i for i in ex.map(download,links.items()) if i]
if res:
 print(len(res))
 sheet=Image.new('RGB',(1080,((len(res)+3)//4)*170),'#25292d');d=ImageDraw.Draw(sheet)
 for j,(k,img) in enumerate(res):
  x=(j%4)*270;y=(j//4)*170;size=img.size;img.thumbnail((265,145));sheet.paste(img,(x,y));d.text((x,y+148),k+str(size),'white')
 sheet.save('refs/arch/proof.png')
