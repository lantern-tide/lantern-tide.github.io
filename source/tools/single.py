# single.py <built folder> <out.zip>: packs the whole game into one HTML file that opens with a double click.
import base64,re,sys,zipfile,pathlib
d=pathlib.Path(sys.argv[1]);r=lambda n:(d/n).read_text()
b=lambda n:base64.b64encode((d/n).read_bytes()).decode()
css=re.sub(r'url\(([\w-]+\.woff2)\)',lambda m:f'url(data:font/woff2;base64,{b(m[1])})',r('style.css'))
js=re.sub(r'</(script)',r'<\\/\1',r('game.js'),flags=re.I).replace('<!--','<\\!--')
h=re.sub(r'<meta property="og:image"[^>]*>\n','',r('index.html'))
def sub(p,s):
    global h
    h,n=re.subn(p,lambda m:s,h);assert n==1,(p,n)
sub(r'<link rel="stylesheet"[^>]*>','<style>'+css+'</style>')
sub(r'<link rel="icon"[^>]*>',f'<link rel="icon" href="data:image/svg+xml;base64,{b("icon.svg")}">')
sub(r'<script[^>]*src="game\.js[^>]*></script>','<script type="module">'+js+'</script>')
lic='\n\n'.join(r(f) for f in ['THREE-LICENSE.txt','young-serif-LICENSE.txt','atkinson-hyperlegible-LICENSE.txt']).replace('--','- -')
h+='\n<!--\n'+lic+'\n-->\n'
with zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED) as z:z.writestr('Lantern Tide - double-click to play.html',h)
