#!/usr/bin/env python3
"""creamyee 테마의 이미지를 그리고 .ktheme 로 묶는다.

이미지는 전부 SVG 로 그려 PyMuPDF 로 @2x, @3x PNG 를 굽는다.
결과: theme/Images/*.png, site/download/creamyee.ktheme

필요: PyMuPDF (fitz)
사용법: python3 tools/build.py
"""
import re
import subprocess
import zipfile
from pathlib import Path

import fitz

ROOT = Path(__file__).resolve().parent.parent
THEME = ROOT / 'theme'
IMAGES = THEME / 'Images'
OUT = ROOT / 'site' / 'download' / 'creamyee.ktheme'

# 팔레트 — KakaoTalkTheme.css 와 같은 값
CHAT_BG = '#F6EFE4'
LIST_BG = '#FBF7F1'
RECV = '#FFFCF7'
RECV_SEL = '#F3EADF'
RECV_LINE = '#EADFCF'
SEND = '#E8D5BE'
SEND_SEL = '#DCC6AC'
POINT = '#7A3E12'
INK = '#3A2E26'
TAB_OFF = '#8C7E71'
PROFILE_BG = '#E8DCCB'

# 기본 프로필 사람 모양 (360 격자). 안드로이드 판도 같은 모양을 쓴다
PROFILE_FIGURE = ('<circle cx="180" cy="134" r="66"/>'
                  '<path d="M52 360V336C52 276 108 228 180 228S308 276 308 336V360Z"/>')

# 말풍선 (단위 pt). CSS 의 늘어나는 기준점과 맞물려 있다.
BODY = 33      # 말풍선 몸통 한 변. 위 16 + 기준점 1 + 아래 16
RADIUS = 16
TAIL = 8       # 첫 말풍선의 말꼬리 쪽 모서리
GUTTER = 4     # 기본 말꼬리 자리. 비워 둔다


def svg_doc(w, h, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
            f'viewBox="0 0 {w} {h}">{body}</svg>')


def render(svg, scale, path):
    doc = fitz.open(stream=svg.encode(), filetype='svg')
    pix = doc[0].get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=True)
    pix.save(path)


def save(name, w, h, body, scales=(2, 3)):
    svg = svg_doc(w, h, body)
    for s in scales:
        render(svg, s, IMAGES / f'{name}@{s}x.png')


def round_rect(x, y, w, h, tl, tr, br, bl):
    """모서리마다 반지름이 다른 사각형 path"""
    return (f'M{x + tl} {y}H{x + w - tr}A{tr} {tr} 0 0 1 {x + w} {y + tr}'
            f'V{y + h - br}A{br} {br} 0 0 1 {x + w - br} {y + h}'
            f'H{x + bl}A{bl} {bl} 0 0 1 {x} {y + h - bl}'
            f'V{y + tl}A{tl} {tl} 0 0 1 {x + tl} {y}Z')


def bubbles():
    w = BODY + GUTTER
    for first, num in ((True, '01'), (False, '02')):
        tail = TAIL if first else RADIUS
        r = RADIUS
        # 보낸 말풍선: 말꼬리는 오른쪽 위, 테두리 없음
        for sel, fill in (('', SEND), ('Selected', SEND_SEL)):
            d = round_rect(0, 0, BODY, BODY, r, tail, r, r)
            save(f'chatroomBubbleSend{num}{sel}', w, BODY, f'<path d="{d}" fill="{fill}"/>')
        # 받은 말풍선: 말꼬리는 왼쪽 위, 1pt 테두리 (바깥 면 위에 안쪽 면을 한 번 더 깐다)
        for sel, fill in (('', RECV), ('Selected', RECV_SEL)):
            outer = round_rect(GUTTER, 0, BODY, BODY, tail, r, r, r)
            inner = round_rect(GUTTER + 1, 1, BODY - 2, BODY - 2, tail - 1, r - 1, r - 1, r - 1)
            save(f'chatroomBubbleReceive{num}{sel}', w, BODY,
                 f'<path d="{outer}" fill="{RECV_LINE}"/><path d="{inner}" fill="{fill}"/>')


# 탭 아이콘. 24 격자로 그려 38pt 캔버스 가운데 32pt 에 놓는다.
LINE = 'fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'
SOLID = 'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'
CHAT = ('M12 4.5c-4.7 0-8.5 3-8.5 6.8 0 2.4 1.5 4.5 3.9 5.7l-.9 3.3 3.8-2.3'
        'c.6.1 1.1.1 1.7.1 4.7 0 8.5-3 8.5-6.8S16.7 4.5 12 4.5z')
BAG = ('M6.4 8.2h11.2c.6 0 1 .5 1 1.1l-.8 9c-.1.7-.6 1.2-1.3 1.2H7.5'
       'c-.7 0-1.2-.5-1.3-1.2l-.8-9c0-.6.4-1.1 1-1.1z')
PHONE = ('M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 '
         '19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 '
         '.7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 '
         '12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z')
PIN = 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z'
BOOK_L = 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z'
BOOK_R = 'M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z'
# 원래 크기가 큰 아이콘은 가운데 기준으로 줄인다. 선 굵기는 줄인 만큼 되돌린다.
SHRINK = 'transform="translate(12 12) scale(.8) translate(-12 -12)"'
LINE_S = 'fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'
SOLID_S = 'stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'


def tab_icon_bodies():
    """탭 아이콘 {이름: (기본, 선택)} SVG 조각. 24 격자 기준. 안드로이드 판도 쓴다."""
    off, on = TAB_OFF, INK
    return {
        'Friends': (
            f'<g stroke="{off}" {LINE}><circle cx="12" cy="8.5" r="3.8"/>'
            f'<path d="M4.8 19.6c.9-3.6 3.8-5.6 7.2-5.6s6.3 2 7.2 5.6"/></g>',
            f'<g fill="{on}" stroke="{on}" {SOLID}><circle cx="12" cy="8.5" r="3.8"/>'
            f'<path d="M4.8 19.6c.9-3.6 3.8-5.6 7.2-5.6s6.3 2 7.2 5.6z"/></g>'),
        'Chats': (
            f'<path d="{CHAT}" stroke="{off}" {LINE}/>',
            f'<path d="{CHAT}" fill="{on}" stroke="{on}" {SOLID}/>'),
        'Now': (
            f'<g stroke="{off}" {LINE}><rect x="4" y="4" width="16" height="16" rx="7"/>'
            f'<path d="M10.4 9.2v5.6l4.6-2.8z"/></g>',
            f'<rect x="4" y="4" width="16" height="16" rx="7" fill="{on}" stroke="{on}" {SOLID}/>'
            f'<path d="M10.6 9.6v4.8l3.9-2.4z" fill="{LIST_BG}" stroke="{LIST_BG}" {SOLID}/>'),
        'Shopping': (
            f'<g stroke="{off}" {LINE}><path d="{BAG}"/><path d="M9 8.2V7.4a3 3 0 016 0v.8"/></g>',
            f'<path d="{BAG}" fill="{on}" stroke="{on}" {SOLID}/>'
            f'<path d="M9 8.2V7.4a3 3 0 016 0v.8" stroke="{on}" {LINE}/>'),
        'More': (
            ''.join(f'<circle cx="{x}" cy="12" r="1.7" fill="{off}"/>' for x in (6, 12, 18)),
            ''.join(f'<circle cx="{x}" cy="12" r="1.9" fill="{on}"/>' for x in (6, 12, 18))),
        'Call': (
            f'<path d="{PHONE}" stroke="{off}" {LINE_S} {SHRINK}/>',
            f'<path d="{PHONE}" fill="{on}" stroke="{on}" {SOLID_S} {SHRINK}/>'),
        'Local': (
            f'<g stroke="{off}" {LINE_S} {SHRINK}><path d="{PIN}"/><circle cx="12" cy="10" r="3"/></g>',
            f'<g {SHRINK}><path d="{PIN}" fill="{on}" stroke="{on}" {SOLID_S}/>'
            f'<circle cx="12" cy="10" r="3" fill="{LIST_BG}"/></g>'),
        'Piccoma': (
            f'<g stroke="{off}" {LINE_S} {SHRINK}><path d="{BOOK_L}"/><path d="{BOOK_R}"/></g>',
            f'<g fill="{on}" stroke="{on}" {SOLID_S} {SHRINK}><path d="{BOOK_L}"/><path d="{BOOK_R}"/></g>'),
    }


def tab_icon_svg(body):
    """24 격자 아이콘을 38pt 캔버스 가운데 32pt 에 놓은 SVG"""
    return svg_doc(38, 38, f'<g transform="translate(3 3) scale({32 / 24})">{body}</g>')


def tab_icons():
    for name, (normal, selected) in tab_icon_bodies().items():
        for suffix, body in (('', normal), ('Selected', selected)):
            svg = tab_icon_svg(body)
            for s in (2, 3):
                render(svg, s, IMAGES / f'maintabIco{name}{suffix}@{s}x.png')


def profile():
    # 프로필 기본 이미지. 카카오톡이 모양을 잘라 쓰므로 정사각형을 꽉 채운다.
    # 사람 모양은 일반 카카오톡 기본 프로필 크기에 맞춘다 (머리 폭 37%, 어깨 폭 71%)
    body = (f'<rect width="360" height="360" fill="{PROFILE_BG}"/>'
            f'<g fill="{RECV}">{PROFILE_FIGURE}</g>')
    render(svg_doc(360, 360, body), 1, IMAGES / 'profileImg01@3x.png')


def theme_icon_mark():
    """테마 아이콘의 말풍선 두 개와 점 (162 격자, 가운데 81,81). 안드로이드 앱 아이콘도 쓴다."""
    recv_o = round_rect(26, 38, 80, 36, 7, 18, 18, 18)
    recv_i = round_rect(28, 40, 76, 32, 5, 16, 16, 16)
    send = round_rect(56, 88, 80, 36, 18, 7, 18, 18)
    return (f'<path d="{recv_o}" fill="{RECV_LINE}"/><path d="{recv_i}" fill="{RECV}"/>'
            f'<path d="{send}" fill="{SEND}"/>'
            f'<circle cx="43" cy="112" r="6" fill="{POINT}"/>')


def theme_icon():
    # 테마 목록 아이콘 162x162. 모서리는 카카오톡이 깎으므로 꽉 채운다.
    body = f'<rect width="162" height="162" fill="{CHAT_BG}"/>' + theme_icon_mark()
    render(svg_doc(162, 162, body), 1, IMAGES / 'commonIcoTheme.png')


def chat_background():
    # 단색. 375x750pt 를 위 가운데 기준으로 잘라 쓴다 (공식 샘플과 같은 크기)
    save('chatroomBgImage', 375, 750, f'<rect width="375" height="750" fill="{CHAT_BG}"/>')


def package():
    css = (THEME / 'KakaoTalkTheme.css').read_text(encoding='utf-8')
    files = sorted(p for p in IMAGES.glob('*.png'))
    names = {p.name for p in files}
    # CSS 가 부르는 이미지가 전부 있는지 확인 (@2x 나 @3x 하나라도 있으면 된다)
    missing = [ref for ref in sorted(set(re.findall(r"'([^']+\.png)'", css)))
               if not any(f'{ref[:-4]}{s}.png' in names for s in ('', '@2x', '@3x'))]
    if missing:
        raise SystemExit(f'없는 이미지: {missing}')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.unlink(missing_ok=True)
    # zip 최상위에 KakaoTalkTheme.css 와 Images/ 가 바로 있어야 카카오톡이 읽는다.
    # -X: 맥 확장 속성 제외, -x: .DS_Store / __MACOSX 제외
    subprocess.run(['zip', '-q', '-r', '-X', str(OUT), 'KakaoTalkTheme.css', 'Images',
                    '-x', '*.DS_Store', '-x', '__MACOSX/*'], cwd=THEME, check=True)
    with zipfile.ZipFile(OUT) as zf:
        roots = {n.split('/')[0] for n in zf.namelist()}
    if roots != {'KakaoTalkTheme.css', 'Images'}:
        raise SystemExit(f'zip 최상위가 이상하다: {roots}')
    print(f'{OUT.relative_to(ROOT)}  ({OUT.stat().st_size:,} bytes, 이미지 {len(files)}개)')


def main():
    IMAGES.mkdir(parents=True, exist_ok=True)
    for p in IMAGES.glob('*.png'):
        p.unlink()
    bubbles()
    tab_icons()
    profile()
    theme_icon()
    chat_background()
    package()


if __name__ == '__main__':
    main()
