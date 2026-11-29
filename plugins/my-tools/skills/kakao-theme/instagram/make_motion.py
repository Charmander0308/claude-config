#!/usr/bin/env python3
"""인스타 캐러셀용 '일부만 움직이는' 카드 영상(MP4)을 만든다.

1080x1350(4:5) 카드에서 위쪽 테마 이름은 멈춰 있고, 아래 채팅방 화면에서만 말풍선이 하나씩 올라온다.
채팅방 화면은 make_screens.py 의 chat_screen 을 그대로 쓴다. 크롬 하나를 띄워 두고(DevTools 프로토콜)
장면마다 말풍선 상태만 바꿔 찍은 뒤 ffmpeg 로 잇는다.
첫 장면과 마지막 장면이 같아서(대화가 다 찬 상태) 인스타에서 반복 재생돼도 끊김이 안 보인다.

결과: ~/Pictures/카카오톡테마_인스타/<번호_테마>/05_채팅방_움직임.mp4 (+ 같은 이름 .png 첫 장면)
  주의: make_screens.py 를 다시 돌리면 테마 폴더를 지우고 새로 만들어서 이 파일도 지워진다. 그 뒤에 이걸 다시 돌린다.
필요: Pillow, websocket-client, Google Chrome, ffmpeg (PATH 에 없으면 FFMPEG 환경변수로 경로를 준다)
사용법: python3 make_motion.py Merryee
"""
import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

import websocket
from PIL import Image

import make_screens as ms

FPS, SECONDS = 30, 8.0
W, H = 360, 450  # CSS px, @3x = 1080x1350
SCALE = 0.72  # 채팅방 화면(390x844)을 줄이는 비율
SHOW = 470  # 채팅방 화면 아래쪽에서 보여 줄 높이 (pt)

# 시간표 (초): 다 찬 화면 → 사라짐 → 한 줄씩 올라옴 → 다 찬 화면 (처음과 같음)
HOLD, FADE, GAP, STEP, RISE = 1.2, 0.4, 0.2, 0.75, 0.4

# 채팅방 화면에 넣는 함수: setP([[높이 비율, 투명도], ...]) 로 줄마다 상태를 바꾼다 (p: 0 = 없음, 1 = 다 보임)
ROW_SCRIPT = '''<script>
const rows = [...document.querySelectorAll('main > div')];
const full = rows.map(r => r.offsetHeight);
rows.forEach(r => { r.style.overflow = 'hidden'; });
window.setP = P => rows.forEach((row, i) => {
  const [h, o] = P[i];
  row.style.maxHeight = (full[i] * h) + 'px';
  row.style.marginTop = (14 * h) + 'px';
  row.style.opacity = o;
  row.style.transform = `translateY(${(1 - o) * 10}px)`;
});
</script>'''

CARD = '''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
html, body {{ margin: 0; width: {W}px; height: {H}px; overflow: hidden; }}
body {{ font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif; -webkit-font-smoothing: antialiased;
       background: {bg}; color: {ink}; position: relative; }}
.kicker {{ position: absolute; left: 26px; top: 26px; font-size: 10.5px; font-weight: 600; letter-spacing: .14em; color: {accent}; }}
h1 {{ position: absolute; left: 26px; top: 40px; margin: 0; font-size: 30px; font-weight: 800; letter-spacing: -.02em; }}
.sub {{ position: absolute; right: 26px; top: 56px; font-size: 11px; opacity: .6; }}
.win {{ position: absolute; left: {left}px; top: {top}px; width: {ww}px; height: {wh}px; border-radius: 22px; overflow: hidden;
       box-shadow: 0 0 0 5px #1d1d1f, 0 14px 30px rgba(0, 0, 0, .18); }}
iframe {{ border: 0; width: 390px; height: 844px; transform-origin: 0 0;
          transform: translateY({shift}px) scale({scale}); }}
</style></head><body>
<div class="kicker">KAKAOTALK THEME</div>
<h1>{name}</h1>
<div class="sub">iPhone · Android</div>
<div class="win"><iframe src="{src}"></iframe></div>
</body></html>'''


def ease(x):
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


def row_states(t, n):
    """t 초에서 줄마다 (높이 비율, 투명도)"""
    if t < HOLD:
        return [(1, 1)] * n
    if t < HOLD + FADE:
        o = 1 - ease((t - HOLD) / FADE)
        return [(1, o)] * n
    start = HOLD + FADE + GAP
    out = []
    for i in range(n):
        p = ease((t - start - i * STEP) / RISE)
        out.append((min(1.0, p * 1.6), p))
    return out


class Chrome:
    """헤드리스 크롬 하나를 띄워 DevTools 프로토콜로 조종한다"""

    def __init__(self, port=9339):
        self.prof = Path(tempfile.mkdtemp(prefix='chrome-'))
        self.proc = subprocess.Popen([ms.CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                                      f'--remote-debugging-port={port}', f'--user-data-dir={self.prof}',
                                      '--allow-file-access-from-files', 'about:blank'],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                pages = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json'))
                url = next(p['webSocketDebuggerUrl'] for p in pages if p['type'] == 'page')
                break
            except (OSError, StopIteration):
                time.sleep(0.1)
        else:
            raise SystemExit('크롬이 뜨지 않았습니다.')
        self.ws = websocket.create_connection(url, timeout=60, suppress_origin=True)
        self.n = 0

    def call(self, method, **params):
        self.n += 1
        self.ws.send(json.dumps({'id': self.n, 'method': method, 'params': params}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get('id') == self.n:
                if 'error' in msg:
                    raise RuntimeError(method, msg['error'])
                return msg['result']

    def js(self, expr):
        return self.call('Runtime.evaluate', expression=expr, returnByValue=True, awaitPromise=True)['result'].get('value')

    def close(self):
        self.ws.close()
        self.proc.terminate()
        self.proc.wait()
        shutil.rmtree(self.prof, ignore_errors=True)


def main():
    names = {a.lower() for a in sys.argv[1:]}
    rows = [r for r in ms.THEMES if r[0].split('_', 1)[1].lower() in names]
    if not names or len(rows) != len(names):
        raise SystemExit(f'테마 이름을 주세요: {[r[0].split("_", 1)[1] for r in ms.THEMES]}')
    ffmpeg = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ffmpeg:
        raise SystemExit('ffmpeg 가 없습니다. FFMPEG=<경로> 로 알려 주세요.')
    for row in rows:
        t = ms.Theme(*row)
        work = Path(tempfile.mkdtemp(prefix='motion-'))
        try:
            chat = ms.chat_screen(t)
            n = len(ms.CONVO)
            ww = round(390 * SCALE)
            wh = round(SHOW * SCALE)
            card = dict(W=W, H=H, bg=t.get('MainViewStyle-Primary', 'background-color'),
                        ink=t.get('HeaderStyle-Main', '-ios-text-color'),
                        accent=t.get('InputBarStyle-Chat', '-ios-send-normal-background-color'),
                        name=t.name, left=(W - ww) // 2, top=H - wh - 22, ww=ww, wh=wh,
                        shift=-(844 - SHOW) * SCALE, scale=SCALE)
            cp = work / 'chat.html'
            cp.write_text(chat.replace('</body>', ROW_SCRIPT + '</body>'), encoding='utf-8')
            hp = work / 'card.html'
            hp.write_text(CARD.format(src=cp.as_uri(), **card), encoding='utf-8')
            c = Chrome()
            try:
                c.call('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=3, mobile=False)
                c.call('Page.navigate', url=hp.as_uri())
                # 카드·채팅방·그림이 다 불러와지고 setP 가 생길 때까지 기다린다
                for _ in range(100):
                    if c.js("document.readyState === 'complete' && !!document.querySelector('iframe').contentWindow.setP "
                            "&& document.querySelector('iframe').contentDocument.readyState === 'complete'"):
                        break
                    time.sleep(0.1)
                else:
                    raise SystemExit('화면을 불러오지 못했습니다.')
                frames = round(FPS * SECONDS)
                for f in range(frames):
                    states = [[round(h, 4), round(o, 4)] for h, o in row_states(f / FPS, n)]
                    c.js(f"document.querySelector('iframe').contentWindow.setP({json.dumps(states)})")
                    png = base64.b64decode(c.call('Page.captureScreenshot', format='png')['data'])
                    (work / f'f{f:04d}.png').write_bytes(png)
            finally:
                c.close()
            with Image.open(work / 'f0000.png') as im:
                assert im.size == (W * 3, H * 3), im.size
            d = ms.OUT / t.folder
            d.mkdir(parents=True, exist_ok=True)
            mp4 = d / '05_채팅방_움직임.mp4'
            # libx264 + yuv420p: 인스타·아이폰이 그대로 재생하는 형식. faststart: 받으면서 바로 재생
            subprocess.run([ffmpeg, '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', str(work / 'f%04d.png'),
                            '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', str(mp4)],
                           check=True)
            shutil.copy(work / 'f0000.png', d / '05_채팅방_움직임.png')
            print(mp4, f'{frames}장면 {SECONDS:g}초')
        finally:
            shutil.rmtree(work, ignore_errors=True)
            shutil.rmtree(t.work, ignore_errors=True)


if __name__ == '__main__':
    sys.exit(main())
