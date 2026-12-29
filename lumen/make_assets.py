import shutil
import base64, pathlib
d = pathlib.Path(__file__).parent
s = (d/'web/src.html').read_text().replace('__FONT__', base64.b64encode((d/'web/inter.woff2').read_bytes()).decode())
def sub(a, b):
    global s
    assert a in s, a
    s = s.replace(a, b)
# WebView meno recenti: niente :has e AbortSignal.timeout
sub('#tv:has(#cine.on) .note{opacity:0}', '')
sub('#tv:has(#sheet.on)>', '#tv.sheet>')
sub('#tv:has(#sheet.on) .page', '#tv.sheet .page')
sub("$('#sheet').classList.add('on');", "$('#sheet').classList.add('on'); tv.classList.add('sheet');")
sub("$('#sheet').classList.remove('on');", "$('#sheet').classList.remove('on'); tv.classList.remove('sheet');")
sub('signal:AbortSignal.timeout(12000)', 'signal:timeout(12000)')
sub('<script>', '<script>\nconst timeout = ms => { const c=new AbortController(); setTimeout(()=>c.abort(),ms); return c.signal; };')
sub('</style>', (d/'web/app.css').read_text() + '</style>')
sub('</script>\n</body>', '</script>\n<script src="qr.js"></script>\n<script src="app.js"></script>\n</body>')
sub('Le chiavi restano in questo browser.', 'Le chiavi restano su questa TV.')
sub('TMDB non risponde. Controlla la chiave e usa il file scaricato, non l’anteprima online', 'TMDB non risponde. Controlla la chiave')
sub('Nessun dato: apri il file scaricato e controlla la rete', 'Nessun dato: controlla la rete')
(d/'assets/index.html').write_text(s)
(d/'assets/phone.html').write_text((d/'web/phone.html').read_text().replace('__ICON__', base64.b64encode((d/'res/drawable-nodpi/icon.png').read_bytes()).decode()))
shutil.copytree(d/'web/marche', d/'assets/marche', dirs_exist_ok=True)
(d/'assets/qr.js').write_text((d/'web/qr.js').read_text())
(d/'assets/app.js').write_text((d/'web/app.js').read_text())
