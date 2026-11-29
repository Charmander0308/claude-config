#!/usr/bin/env python3
"""카카오톡 테마 홍보용 화면 이미지를 테마별로 만든다.

배포한 최종 파일(<테마>/site/download/*.ktheme, *.apk)을 풀어서 그 안의 말풍선·아이콘·배경·프로필 그림과
KakaoTalkTheme.css 의 색을 그대로 써서, 카카오톡과 비슷한 아이폰 화면(390x844pt, @3x)에 붙인 뒤 크롬으로 찍는다.
실제 카카오톡 캡처가 아니다. 테마가 못 바꾸는 부분(시간 색, 칩, 빨간 배지, 글꼴, 배치)은 추정이다.

결과: ~/Pictures/카카오톡테마_인스타/<번호_테마>/*.png
필요: Pillow, Google Chrome
사용법: python3 make_screens.py            (모든 테마)
       python3 make_screens.py Merryee    (이름을 주면 그 테마 폴더만 다시 만든다. 새 테마를 완성할 때)
"""
import html
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
CHARMANDER = HERE.parent
OUT = Path.home() / 'Pictures' / '카카오톡테마_인스타'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

# (폴더 이름, 테마 폴더, 내려받기 파일 이름, 다크 여부)
THEMES = [
    ('01_Creamyee', 'ddoryeot-kakao-theme', 'creamyee', False),
    ('02_Claudyee', 'claudeyee-kakao-theme', 'claudyee', False),
    ('03_Diaryee', 'diaryee-kakao-theme', 'diaryee', False),
    ('04_Honeyee', 'honeyee-kakao-theme', 'honeyee', False),
    ('05_ChatGPTyee(Light)', 'chatgptyee-kakao-theme/light', 'chatgptyee-light', False),
    ('06_ChatGPTyee(Dark)', 'chatgptyee-kakao-theme/dark', 'chatgptyee-dark', True),
    ('07_Merryee', 'merryee-kakao-theme', 'merryee', False),
]

# 테마로 못 바꾸는 색 (추정). 시간은 시안에서 쓴 회색, 다크는 시안의 추정값
TIME_LIGHT, TIME_DARK = '#63696F', '#9A9A9A'
CHIP_LIGHT = (('#191919', '#FFFFFF'), ('#F5F5F5', '#191919'))
CHIP_DARK = (('#ECECEC', '#0D0D0D'), ('#303030', '#ECECEC'))
BADGE = '#F04438'


def parse_css(text):
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    return {name: dict(re.findall(r'([-\w]+)\s*:\s*([^;]+?)\s*;', body))
            for name, body in re.findall(r'([A-Za-z-]+)\s*\{([^}]*)\}', text)}


def image_ref(value):
    """"'a.png' 16px 16px" -> ('a', 16, 16)"""
    m = re.match(r"'([^']+)\.png'(?:\s+(\d+)px\s+(\d+)px)?", value)
    return m.group(1), int(m.group(2) or 0), int(m.group(3) or 0)


def hex_alpha(color, alpha):
    c = color.lstrip('#')
    return f'rgba({int(c[0:2], 16)}, {int(c[2:4], 16)}, {int(c[4:6], 16)}, {float(alpha)})'


class Theme:
    def __init__(self, folder, src, file, dark):
        self.folder, self.dark = folder, dark
        self.root = CHARMANDER / src / 'site' / 'download'
        self.ktheme, self.apk = self.root / f'{file}.ktheme', self.root / f'{file}.apk'
        self.work = Path(tempfile.mkdtemp(prefix=f'kt-{file}-'))
        with zipfile.ZipFile(self.ktheme) as z:
            z.extractall(self.work / 'ios')
        with zipfile.ZipFile(self.apk) as z:
            for n in z.namelist():
                if n.endswith('/theme_splash_image.png') and '/drawable-xxhdpi' in n:
                    (self.work / 'splash.png').write_bytes(z.read(n))
        self.css = parse_css((self.work / 'ios' / 'KakaoTalkTheme.css').read_text(encoding='utf-8'))
        self.name = self.css['ManifestStyle']['-kakaotalk-theme-name'].strip("'")
        self.time = TIME_DARK if dark else TIME_LIGHT
        self.chips = CHIP_DARK if dark else CHIP_LIGHT

    def get(self, block, key, default=None):
        return self.css.get(block, {}).get(key, default)

    def img(self, name):
        """@3x 그림 경로 (없으면 원래 이름)"""
        for n in (f'{name}@3x.png', f'{name}.png'):
            p = self.work / 'ios' / 'Images' / n
            if p.exists():
                return p
        raise FileNotFoundError(name)

    def bg(self, block):
        """배경색 + 배경 그림 CSS (그림은 꽉 채우고 위 가운데 기준으로 자른다)"""
        color = self.get(block, 'background-color')
        css = f'background-color: {color};'
        ref = self.get(block, '-ios-background-image')
        if ref:
            css += f" background-image: url('{self.img(image_ref(ref)[0]).as_uri()}'); background-size: cover; background-position: center top;"
        return css


# ---------- 공통 조각 ----------

ICONS = {
    'back': '<path d="M15 5l-7 7 7 7"/>',
    'search': '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
    'menu': '<path d="M4.5 7h15M4.5 12h15M4.5 17h15"/>',
    'newchat': ('<path d="M12 4.5c-4.7 0-8.5 3-8.5 6.8 0 2.4 1.5 4.5 3.9 5.7l-.9 3.3 3.8-2.3c.6.1 1.1.1 1.7.1 '
                '4.7 0 8.5-3 8.5-6.8S16.7 4.5 12 4.5z"/><path d="M12 8.8v5M9.5 11.3h5"/>'),
    'gear': ('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 '
             '1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1'
             'a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1'
             'a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 '
             '1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4'
             'h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    'addfriend': ('<circle cx="10" cy="8.5" r="3.6"/><path d="M3.5 19.2c.7-3.4 3.3-5.4 6.5-5.4s5.8 2 6.5 5.4"/>'
                  '<path d="M19 8v6M16 11h6"/>'),
    'plus': '<path d="M12 5.5v13M5.5 12h13"/>',
    'smile': '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2c.9 1.2 2.1 1.8 3.5 1.8s2.6-.6 3.5-1.8M9.3 9.8v.4M14.7 9.8v.4"/>',
    'arrow': '<path d="M12 18.5V6M6.5 11.5L12 6l5.5 5.5"/>',
}


def icon(name, color, size=24, width=1.8):
    return (f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{color}" '
            f'stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">{ICONS[name]}</svg>')


def status_bar(color):
    # 아이폰 상태바 (9:41, 신호·와이파이·배터리) + 다이내믹 아일랜드
    return f'''
<div class="status" style="color: {color}">
  <span>9:41</span>
  <span class="sicons">
    <svg width="18" height="12" viewBox="0 0 18 12" fill="{color}"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
    <svg width="16" height="12" viewBox="0 0 16 12" fill="{color}"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.3-1.3C13.4 1.4 10.8.4 8 .4S2.6 1.4.7 3.3L2 4.6c1.6-1.5 3.7-2.4 6-2.4zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.3-1.3C11.5 4.6 9.8 4 8 4s-3.5.6-4.7 1.8L4.6 7.1c.9-.8 2.1-1.3 3.4-1.3zm0 3.6c-.5 0-1 .2-1.3.5L8 11.2l1.3-1.3c-.3-.3-.8-.5-1.3-.5z"/></svg>
    <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="{color}" stroke-opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2" fill="{color}"/><path d="M25 4.5v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2z" fill="{color}" fill-opacity=".45"/></svg>
  </span>
</div>
<div class="island"></div>'''


def profile_img(t, size):
    return (f'<img class="prof" src="{t.img("profileImg01").as_uri()}" '
            f'style="width: {size}px; height: {size}px; border-radius: {size * 0.4:.1f}px" alt="">')


def tab_bar(t, selected):
    tabs = ('Friends', 'Chats', 'Now', 'Shopping', 'More')
    style = t.bg('TabBarStyle-Main').replace('background-size: cover; background-position: center top;',
                                               'background-size: 470px 49px; background-position: center top; background-repeat: no-repeat;')
    icons = ''.join(
        f'<img src="{t.img(f"maintabIco{n}" + ("Selected" if n == selected else "")).as_uri()}" width="38" height="38" alt="">'
        for n in tabs)
    return f'<nav class="tabbar" style="{style}">{icons}</nav>'


PAGE = '''<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><style>
html, body {{ margin: 0; width: 390px; height: 844px; overflow: hidden; }}
body {{ font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif; -webkit-font-smoothing: antialiased; }}
* {{ box-sizing: border-box; }}
.screen {{ position: relative; width: 390px; height: 844px; overflow: hidden; }}
.status {{ position: absolute; top: 0; left: 0; right: 0; height: 54px; display: flex; align-items: center;
          justify-content: space-between; padding: 4px 28px 0 48px; font-size: 16.5px; font-weight: 600; z-index: 5; }}
.sicons {{ display: flex; gap: 6px; align-items: center; }}
.island {{ position: absolute; top: 11px; left: 133px; width: 124px; height: 36px; border-radius: 18px; background: #000; z-index: 6; }}
.home {{ position: absolute; bottom: 8px; left: 128px; width: 134px; height: 5px; border-radius: 3px; z-index: 6; }}
.prof {{ display: block; object-fit: cover; flex: none; }}
.tabbar {{ position: absolute; left: 0; right: 0; bottom: 0; height: 83px; display: flex; justify-content: space-around;
          align-items: flex-start; padding: 5px 8px 0; }}
.bubble {{ position: relative; display: inline-block; max-width: 248px; font-size: 15px; line-height: 20px;
          word-break: keep-all; overflow-wrap: anywhere; }}
.bubble > i {{ position: absolute; inset: 0; border-style: solid; border-width: 0; }}
.bubble > span {{ position: relative; }}
</style></head><body><div class="screen" style="{screen_style}">{body}
<div class="home" style="background: {home}"></div></div></body></html>'''


def page(t, screen_style, body, home):
    return PAGE.format(screen_style=screen_style, body=body, home=home)


# ---------- 채팅방 ----------

def bubble(t, kind, first, text):
    block = f'MessageCellStyle-{kind}'
    key = '-ios-background-image' if first else '-ios-group-background-image'
    name, sx, sy = image_ref(t.get(block, key))
    path = t.img(name)
    w, h = Image.open(path).size
    s = 3
    # iOS 의 늘어나는 기준점 (sx, sy) pt 만 늘리는 9-slice 를 border-image 로 똑같이 만든다
    top, left = sy * s, sx * s
    right, bottom = w - left - s, h - top - s
    top_, right_, bottom_, left_ = (v / s for v in (top, right, bottom, left))
    ins = [int(v) for v in re.findall(r'(\d+)px', t.get(block, '-ios-title-edgeinsets'))]  # top left bottom right
    color = t.get(block, '-ios-text-color')
    return (f'<div class="bubble" style="padding: {ins[0]}px {ins[3]}px {ins[2]}px {ins[1]}px; color: {color}">'
            f'<i style="border-image: url(\'{path.as_uri()}\') {top} {right} {bottom} {left} fill / '
            f'{top_}px {right_}px {bottom_}px {left_}px stretch"></i><span>{html.escape(text)}</span></div>')


def meta(t, kind, unread, time, align):
    color = t.get(f'MessageCellStyle-{kind}', '-ios-unread-text-color')
    parts = []
    if unread:
        parts.append(f'<span style="font-size: 11px; font-weight: 700; color: {color}; line-height: 13px">{unread}</span>')
    if time:
        parts.append(f'<span style="font-size: 10.5px; color: {t.time}; line-height: 13px">{time}</span>')
    return (f'<div style="display: flex; flex-direction: column; align-items: {align}; flex: none; '
            f'padding-bottom: 1px">{"".join(parts)}</div>')


CONVO = [
    ('recv', '준호', [('다들 이번 주말에 뭐 해?', '', '오후 7:38')]),
    ('send', '', [('아직 계획 없어', '', '오후 7:39')]),
    ('recv', '민지', [('그럼 토요일에 다 같이 놀자', '', ''), ('비 온다던데 일정 괜찮을까', '', '오후 7:41')]),
    ('recv', '준호', [('오후 2시 어때? 실내로 가도 되고', '', '오후 7:43')]),
    ('send', '', [('2시 좋아', '', ''), ('비 오면 서점 옆 카페 가자', '', '오후 7:44')]),
    ('recv', '서연', [('좋아! 우산도 챙기자', '', ''), ('나도 2시 콜', '1', '오후 7:45')]),
    ('send', '', [('ㅇㅋ 그럼 토요일에 보자', '3', ''), ('늦으면 미리 연락 주기', '3', '오후 7:46')]),
]


def chat_screen(t):
    head = t.get('HeaderStyle-Main', '-ios-text-color')
    sub = t.get('MainViewStyle-Primary', '-ios-paragraph-text-color')
    rows = ''
    for side, who, msgs in CONVO:
        if side == 'recv':
            items = ''.join(
                f'<div style="display: flex; align-items: flex-end; gap: 5px">{bubble(t, "Receive", i == 0, text)}'
                f'{meta(t, "Receive", un, tm, "flex-start")}</div>'
                for i, (text, un, tm) in enumerate(msgs))
            rows += (f'<div style="display: flex; gap: 8px; align-items: flex-start; margin-top: 14px">{profile_img(t, 38)}'
                     f'<div style="display: flex; flex-direction: column; gap: 4px; min-width: 0">'
                     f'<span style="font-size: 12px; color: {sub}; margin-left: 4px">{who}</span>{items}</div></div>')
        else:
            items = ''.join(
                f'<div style="display: flex; justify-content: flex-end; align-items: flex-end; gap: 5px">'
                f'{meta(t, "Send", un, tm, "flex-end")}{bubble(t, "Send", i == 0, text)}</div>'
                for i, (text, un, tm) in enumerate(msgs))
            rows += f'<div style="display: flex; flex-direction: column; gap: 4px; margin-top: 14px">{items}</div>'

    bar = t.get('InputBarStyle-Chat', 'background-color')
    btn_fg = t.get('InputBarStyle-Chat', '-ios-button-normal-foreground-color')
    tint = hex_alpha(t.get('InputBarStyle-Chat', '-ios-button-normal-background-color'),
                     t.get('InputBarStyle-Chat', '-ios-button-normal-background-alpha'))
    send_bg = t.get('InputBarStyle-Chat', '-ios-send-normal-background-color')
    send_fg = t.get('InputBarStyle-Chat', '-ios-send-normal-foreground-color')
    date_bg = 'rgba(255, 255, 255, 0.08)' if t.dark else 'rgba(0, 0, 0, 0.06)'
    body = status_bar(head) + f'''
<header style="position: absolute; top: 54px; left: 0; right: 0; height: 46px; display: flex; align-items: center; padding: 0 8px; gap: 4px; color: {head}">
  <span style="width: 36px; display: flex; justify-content: center">{icon('back', head, 26, 2)}</span>
  <span style="flex: 1; font-size: 17px; font-weight: 600">주말 모임 <span style="font-weight: 500; opacity: .55">4</span></span>
  <span style="width: 40px; display: flex; justify-content: center">{icon('search', head, 24)}</span>
  <span style="width: 40px; display: flex; justify-content: center">{icon('menu', head, 24)}</span>
</header>
<main style="position: absolute; top: 104px; left: 0; right: 0; bottom: 92px; padding: 0 10px 0 10px; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden">
  <p style="align-self: center; margin: 0 0 2px; padding: 4px 13px; border-radius: 999px; background: {date_bg}; color: {sub}; font-size: 12px">2026년 11월 4일 수요일</p>
  {rows}
</main>
<footer style="position: absolute; left: 0; right: 0; bottom: 0; height: 88px; background: {bar}; display: flex; align-items: flex-start; gap: 8px; padding: 8px 10px 0">
  <span style="width: 38px; height: 38px; border-radius: 19px; background: {tint}; display: flex; align-items: center; justify-content: center; flex: none">{icon('plus', btn_fg, 20, 2)}</span>
  <span style="flex: 1; height: 38px; border-radius: 19px; background: {tint}; display: flex; align-items: center; padding: 0 4px 0 14px; gap: 6px">
    <span style="flex: 1; font-size: 15px; color: {btn_fg}">메시지 입력</span>
    {icon('smile', btn_fg, 22)}
    <span style="width: 30px; height: 30px; border-radius: 15px; background: {send_bg}; display: flex; align-items: center; justify-content: center">{icon('arrow', send_fg, 17, 2.6)}</span>
  </span>
</footer>'''
    return page(t, t.bg('BackgroundStyle-ChatRoom'), body, head)


# ---------- 채팅 목록 ----------

ROOMS = [('주말 모임', '4', '늦으면 미리 연락 주기', '오후 7:46', ''), ('엄마', '', '저녁은 먹었니?', '오후 6:12', '2'),
         ('운동 메이트', '3', '내일 7시 헬스장 ㄱ?', '오후 5:30', '5'), ('서연', '', '사진 보내줄게', '오후 2:08', ''),
         ('나와의 채팅', '', '장보기: 우유, 계란, 두부', '어제', ''), ('택배 알림', '', '상품이 배송 완료되었습니다.', '11월 2일', '1'),
         ('준호', '', 'ㅋㅋㅋ 그거 봤어?', '10월 31일', ''), ('동네 빵집', '', '이번 주 신메뉴 안내드려요', '10월 29일', ''),
         ('독서 모임', '6', '다음 책은 투표로 정해요', '10월 27일', '')]


def list_screen(t):
    mv = 'MainViewStyle-Primary'
    ink, sub = t.get(mv, '-ios-text-color'), t.get(mv, '-ios-paragraph-text-color')
    head = t.get('HeaderStyle-Main', '-ios-text-color')
    (on_bg, on_fg), (off_bg, off_fg) = t.chips
    chips = ''.join(
        f'<span style="height: 32px; padding: 0 14px; border-radius: 16px; display: flex; align-items: center; font-size: 13.5px; '
        f'background: {on_bg if i == 0 else off_bg}; color: {on_fg if i == 0 else off_fg}; font-weight: {700 if i == 0 else 500}">{c}</span>'
        for i, c in enumerate(('전체', '안읽음', '채널', '오픈채팅')))
    rows = ''
    for name, cnt, last, time, badge in ROOMS:
        c = f' <span style="color: {sub}; font-weight: 500">{cnt}</span>' if cnt else ''
        b = (f'<span style="min-width: 20px; height: 20px; padding: 0 6px; border-radius: 10px; background: {BADGE}; color: #FFF; '
             f'font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center">{badge}</span>') if badge else ''
        rows += f'''
  <li style="display: flex; align-items: center; gap: 13px; height: 74px; padding: 0 18px">
    {profile_img(t, 48)}
    <div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px">
      <div style="display: flex; align-items: baseline; gap: 8px">
        <span style="flex: 1; min-width: 0; font-size: 15.5px; font-weight: 600; color: {ink}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{name}{c}</span>
        <span style="flex: none; font-size: 11.5px; color: {sub}">{time}</span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px">
        <span style="flex: 1; min-width: 0; font-size: 13.5px; color: {sub}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{last}</span>{b}
      </div>
    </div>
  </li>'''
    body = status_bar(head) + f'''
<header style="position: absolute; top: 54px; left: 0; right: 0; height: 50px; display: flex; align-items: center; padding: 0 10px 0 20px; gap: 6px">
  <span style="flex: 1; font-size: 22px; font-weight: 700; color: {head}">채팅</span>
  {icon('search', ink, 25)}<span style="width: 10px"></span>{icon('newchat', ink, 25)}<span style="width: 10px"></span>{icon('gear', ink, 24)}<span style="width: 6px"></span>
</header>
<nav style="position: absolute; top: 106px; left: 0; right: 0; display: flex; gap: 7px; padding: 0 18px">{chips}</nav>
<ul style="position: absolute; top: 150px; left: 0; right: 0; margin: 0; padding: 0; list-style: none">{rows}
</ul>''' + tab_bar(t, 'Chats')
    return page(t, t.bg(mv), body, head)


# ---------- 친구 목록 ----------

FRIENDS = [('민지', '주말엔 등산'), ('준호', ''), ('서연', '책 읽는 중'), ('엄마', '건강이 최고'), ('지민', '여행 가고 싶다'),
           ('하늘', ''), ('도윤', '오늘도 화이팅'), ('수아', '커피 한 잔')]


def friends_screen(t):
    mv = 'MainViewStyle-Primary'
    ink, desc = t.get(mv, '-ios-text-color'), t.get(mv, '-ios-description-text-color')
    head = t.get('HeaderStyle-Main', '-ios-text-color')
    sec = t.get('SectionTitleStyle-Main', '-ios-text-color')
    line = hex_alpha(t.get('SectionTitleStyle-Main', 'border-color'), t.get('SectionTitleStyle-Main', 'border-alpha'))
    rows = ''.join(f'''
  <li style="display: flex; align-items: center; gap: 13px; height: 64px; padding: 0 18px">
    {profile_img(t, 44)}
    <div style="display: flex; flex-direction: column; gap: 3px; min-width: 0">
      <span style="font-size: 15.5px; font-weight: 500; color: {ink}">{n}</span>
      {f'<span style="font-size: 12.5px; color: {desc}">{s}</span>' if s else ''}
    </div>
  </li>''' for n, s in FRIENDS)
    body = status_bar(head) + f'''
<header style="position: absolute; top: 54px; left: 0; right: 0; height: 50px; display: flex; align-items: center; padding: 0 10px 0 20px; gap: 6px">
  <span style="flex: 1; font-size: 22px; font-weight: 700; color: {head}">친구</span>
  {icon('search', ink, 25)}<span style="width: 10px"></span>{icon('addfriend', ink, 25)}<span style="width: 10px"></span>{icon('gear', ink, 24)}<span style="width: 6px"></span>
</header>
<div style="position: absolute; top: 112px; left: 0; right: 0; display: flex; align-items: center; gap: 15px; padding: 0 18px">
  {profile_img(t, 60)}
  <div style="display: flex; flex-direction: column; gap: 4px">
    <span style="font-size: 17px; font-weight: 600; color: {ink}">나</span>
    <span style="font-size: 13px; color: {desc}">오늘도 좋은 하루</span>
  </div>
</div>
<div style="position: absolute; top: 192px; left: 18px; right: 18px; border-top: 1px solid {line}"></div>
<p style="position: absolute; top: 202px; left: 18px; margin: 0; font-size: 12.5px; color: {sec}">친구 128</p>
<ul style="position: absolute; top: 226px; left: 0; right: 0; margin: 0; padding: 0; list-style: none">{rows}
</ul>''' + tab_bar(t, 'Friends')
    return page(t, t.bg(mv), body, head)


# ---------- 비밀번호 (그림을 넣은 테마만) ----------

def passcode_screen(t):
    title = t.get('LabelStyle-PasscodeTitle', '-ios-text-color')
    ps = 'PasscodeStyle'
    keypad_bg, keypad_fg = t.get(ps, '-ios-keypad-background-color'), t.get(ps, '-ios-keypad-text-normal-color')
    # 네 칸 중 두 칸을 입력한 모습
    bullet_keys = [f'-ios-bullet-{"selected-" if i < 2 else ""}{o}-image' for i, o in enumerate(('first', 'second', 'third', 'fourth'))]
    bullets = ''.join(f'<img src="{t.img(image_ref(t.get(ps, k))[0]).as_uri()}" width="44" height="44" alt="">' for k in bullet_keys)
    keys = ''.join(f'<span style="display: flex; align-items: center; justify-content: center; font-size: 28px; color: {keypad_fg}">{k}</span>'
                   for k in ('1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'))
    bg_color = t.get('BackgroundStyle-Passcode', 'background-color')
    ref = t.get('BackgroundStyle-Passcode', '-ios-background-image')
    art = (f'<img src="{t.img(image_ref(ref)[0]).as_uri()}" style="position: absolute; top: 96px; left: -5px; width: 400px; height: 400px" alt="">'
           if ref else '')
    body = status_bar(title) + art + f'''
<p style="position: absolute; top: 236px; left: 0; right: 0; margin: 0; text-align: center; font-size: 18px; font-weight: 600; color: {title}">암호를 입력해 주세요</p>
<div style="position: absolute; top: 290px; left: 0; right: 0; display: flex; justify-content: center; gap: 14px">{bullets}</div>
<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 330px; background: {keypad_bg}; display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 70px; padding: 14px 20px 36px">{keys}</div>'''
    return page(t, f'background-color: {bg_color};', body, title)


# ---------- 찍기 ----------

def shoot(html_path, png_path):
    prof = Path(tempfile.mkdtemp(prefix='chrome-'))
    try:
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=3',
                        '--window-size=390,844', f'--user-data-dir={prof}', '--allow-file-access-from-files',
                        '--virtual-time-budget=3000', f'--screenshot={png_path}', html_path.as_uri()],
                       check=True, capture_output=True, timeout=120)
    finally:
        shutil.rmtree(prof, ignore_errors=True)
    with Image.open(png_path) as im:
        assert im.size == (1170, 2532), (png_path, im.size)


README = '''카카오톡 테마 홍보용 이미지 (yeseonghan)

테마마다 폴더 하나입니다.
  01_채팅방.png        아이폰 채팅방 화면 (1170x2532)
  02_채팅목록.png      아이폰 채팅 목록 + 아래 탭바
  03_친구목록.png      아이폰 친구 목록 + 기본 프로필
  04_비밀번호.png      아이폰 잠금 화면 (그림을 넣은 Honeyee · Merryee 만)
  안드로이드_실행화면.png   안드로이드 테마 앱의 실행화면 그림 원본 (1440x2560)
  기본프로필.png       기본 프로필 그림 원본 (360x360)
  테마아이콘.png       테마 목록 아이콘 원본 (162x162)

어떻게 만들었나
  - 배포한 최종 테마 파일(.ktheme / .apk) 안의 말풍선·탭 아이콘·배경·프로필 그림과 색 설정을 그대로 썼습니다.
  - 그것을 카카오톡과 비슷하게 짠 아이폰 화면에 붙여 찍은 것이라, 실제 카카오톡 캡처는 아닙니다.
  - 테마가 바꾸지 못하는 부분(채팅방 시간 글자색, 목록 위 칩, 빨간 숫자 배지, 글꼴, 화면 배치, 상단 아이콘 모양)은 비슷하게 그린 추정입니다.
  - ChatGPTyee(Dark)의 시간 글자색은 실제 폰에서 더 흐리게 나올 수 있습니다.
  - Claudyee·ChatGPTyee 의 기본 프로필에는 각 회사 로고 모양이 들어 있습니다. 게시물에 회사와 관계없는 개인 제작물이라고 적어 두기를 권합니다.
'''


def main():
    # 이름을 주면 그 테마만, 없으면 전부. 고른 테마의 폴더만 지우고 다시 만든다 (다른 테마 폴더는 그대로)
    names = {a.lower() for a in sys.argv[1:]}
    rows = [r for r in THEMES if not names or r[0].split('_', 1)[1].lower() in names]
    if names and len(rows) != len(names):
        raise SystemExit(f'모르는 테마 이름: {sorted(names)} (THEMES: {[r[0] for r in THEMES]})')
    jobs = []
    themes = [Theme(*row) for row in rows]
    for t in themes:
        d = OUT / t.folder
        if d.exists():
            shutil.rmtree(d)
        (d / '_html').mkdir(parents=True)
        screens = [('01_채팅방', chat_screen(t)), ('02_채팅목록', list_screen(t)), ('03_친구목록', friends_screen(t))]
        if t.get('BackgroundStyle-Passcode', '-ios-background-image') or t.get('PasscodeStyle', '-ios-bullet-first-image'):
            screens.append(('04_비밀번호', passcode_screen(t)))
        for name, text in screens:
            hp = d / '_html' / f'{name}.html'
            hp.write_text(text, encoding='utf-8')
            jobs.append((hp, d / f'{name}.png'))
        shutil.copy(t.work / 'splash.png', d / '안드로이드_실행화면.png')
        shutil.copy(t.img('profileImg01'), d / '기본프로필.png')
        shutil.copy(t.img('commonIcoTheme'), d / '테마아이콘.png')
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda j: shoot(*j), jobs))
    for t in themes:
        shutil.rmtree(OUT / t.folder / '_html')
        shutil.rmtree(t.work, ignore_errors=True)
    (OUT / '읽어주세요.txt').write_text(README, encoding='utf-8')
    for t in themes:
        print(OUT / t.folder, sorted(p.name for p in (OUT / t.folder).iterdir()))
    print(f'화면 {len(jobs)}장')


if __name__ == '__main__':
    sys.exit(main())
