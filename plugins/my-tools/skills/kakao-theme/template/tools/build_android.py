#!/usr/bin/env python3
"""Creamyee 안드로이드 판의 리소스를 카카오 샘플 프로젝트(android/) 위에 만든다.

카카오 가이드는 샘플과 같은 폴더·파일명·크기로 교체하라고 한다. 그래서 샘플의 이미지를
지우지 않고 전부 같은 크기로 다시 그려 덮어쓴다. 9-patch 는 샘플 테두리(늘어나는 곳 표시)를
그대로 옮겨 붙인다. 색은 iOS 판(build.py)의 팔레트를 그대로 쓴다.

필요: PyMuPDF (fitz), Pillow
사용법: python3 tools/build_android.py   (그다음 android/ 에서 ./gradlew assembleDebug)
"""
import io
import re
import sys
from pathlib import Path

import fitz
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))  # python -I 로 돌려도 build.py 를 찾게 한다
import build as ios  # noqa: E402
from build import (CHAT_BG, INK, LIST_BG, POINT, PROFILE_BG, RECV, RECV_LINE, SEND,
                   PROFILE_FIGURE, round_rect)

ROOT = Path(__file__).resolve().parent.parent
MAIN = ROOT / 'android' / 'src' / 'main'
THEME = MAIN / 'theme'
RES = MAIN / 'res'
FONT = Path(__file__).resolve().parent / 'fonts' / 'NotoSans-Thin.ttf'

NAME = 'Creamyee'
INK2 = '#6E5F53'
INK3 = '#8C7E71'
PANEL = '#EFE5D7'
PANEL2 = '#E8DCCB'

# colors.xml — 샘플의 이름을 하나도 빼지 않고 값만 바꾼다 (theme-adv 셀렉터가 이름으로 참조한다)
COLORS = {
    'theme_header_color': INK,
    'theme_section_title_color': INK2,
    'theme_title_color': INK,
    'theme_title_pressed_color': INK2,
    'theme_paragraph_color': INK2,
    'theme_paragraph_pressed_color': INK3,
    'theme_description_color': INK2,
    'theme_description_pressed_color': INK3,
    'theme_feature_primary_color': INK2,
    'theme_feature_primary_pressed_color': INK3,
    'theme_feature_browse_tab_color': INK3,
    'theme_feature_browse_tab_focused_color': INK,
    'theme_background_color': LIST_BG,
    'theme_chatroom_background_color': CHAT_BG,
    'theme_passcode_background_color': CHAT_BG,
    'theme_header_cell_color': LIST_BG,
    'theme_body_cell_color': '#00FBF7F1',
    'theme_body_cell_pressed_color': '#F0E8DD',
    'theme_body_cell_border_color': '#263A2E26',
    'theme_body_secondary_cell_color': LIST_BG,
    'theme_maintab_cell_color': LIST_BG,
    'theme_tab_lightbannerbadge_background_color': INK,
    'theme_tab_bannerbadge_background_color': INK,
    'theme_direct_share_color': INK,
    'theme_direct_share_button_color': POINT,
    'theme_direct_share_background_color': RECV,
    'theme_notification_color': INK,
    'theme_notification_background_color': PANEL,
    'theme_notification_background_pressed_color': PANEL2,
    'theme_passcode_color': INK,
    'theme_passcode_keypad_color': INK,
    'theme_passcode_keypad_pressed_color': INK3,
    'theme_passcode_keypad_background_color': RECV,
    'theme_passcode_keypad_pressed_background_color': '#99E8DCCB',
    'theme_passcode_pattern_line_color': POINT,
    'theme_chatroom_bubble_me_color': '#3A2A1F',      # 보낸 말풍선 글자
    'theme_chatroom_bubble_you_color': INK,           # 받은 말풍선 글자
    'theme_chatroom_unread_count_color': POINT,       # 안 읽은 숫자 (채팅방 배경 대비 7.3:1)
    'theme_chatroom_input_bar_color': INK,
    'theme_chatroom_input_bar_background_color': RECV,
    'theme_chatroom_input_bar_menu_icon_color': INK2,
    'theme_chatroom_input_bar_menu_button_color': '#0D3A2E26',
    'theme_chatroom_input_bar_send_icon_color': '#FFF8EE',
    'theme_chatroom_input_bar_send_button_color': POINT,
    'theme_button_background_color': PANEL,
    'theme_button_pressed_background_color': PANEL2,
    'theme_button_selected_background_color': INK,
    'theme_navigationbar_background_color': LIST_BG,
    'theme_navigationrail_background_color': LIST_BG,
}

TAB_NAMES = {'friends': 'Friends', 'chats': 'Chats', 'now': 'Now', 'shopping': 'Shopping',
             'call': 'Call', 'more': 'More', 'piccoma': 'Piccoma', 'local': 'Local'}


def render_svg(svg, scale, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    ios.render(svg, scale, path)


def bake(body, w, h, vb=None):
    """SVG 조각을 정확히 w x h 픽셀 이미지로 굽는다. vb 를 주면 그 격자로 그린 것을 늘린다"""
    vw, vh = vb or (w, h)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
           f'viewBox="0 0 {vw} {vh}">{body}</svg>')
    pix = fitz.open(stream=svg.encode(), filetype='svg')[0].get_pixmap(alpha=True)
    im = Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGBA')
    assert im.size == (w, h), (im.size, w, h)
    return im


def size_of(path):
    with Image.open(path) as im:
        return im.size


def replace_png(path, make):
    """샘플 PNG 와 같은 크기로 make(w, h) 결과를 덮어쓴다"""
    w, h = size_of(path)
    im = make(w, h)
    assert im.size == (w, h), (path, im.size)
    im.save(path)


def solid(color):
    return lambda w, h: Image.new('RGBA', (w, h), color)


def svg_image(body_fn):
    """body_fn(w, h) 가 돌려준 SVG 조각을 w x h 로 굽는다"""
    return lambda w, h: bake(body_fn(w, h), w, h)


def nine_patch(path, body_fn):
    """샘플 9-patch 의 1px 테두리(늘어나는 곳·글자 영역 표시)를 그대로 두고 안쪽만 바꾼다"""
    sample = Image.open(path).convert('RGBA')
    w, h = sample.size
    inner = svg_image(body_fn)(w - 2, h - 2)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(inner, (1, 1))
    px, sp = out.load(), sample.load()
    for x in range(w):
        px[x, 0], px[x, h - 1] = sp[x, 0], sp[x, h - 1]
    for y in range(h):
        px[0, y], px[w - 1, y] = sp[0, y], sp[w - 1, y]
    out.save(path)


# 말풍선 (xxhdpi, 단위 px). 샘플 9-patch 의 늘어나는 기준과 맞물리게 잡았다.
# 안쪽 122x112 = 약 40.7x37.3dp. 모서리 54px(18dp) 라 한 줄짜리는 알약 모양이 된다.
B_W, B_H, B_GUT, B_R, B_TAIL, B_LINE = 122, 112, 12, 54, 24, 3


def bubble_me(first):
    tail = B_TAIL if first else B_R
    body = B_W - B_GUT
    return lambda w, h: f'<path d="{round_rect(0, 0, body, h, B_R, tail, B_R, B_R)}" fill="{SEND}"/>'


def bubble_you(first):
    tail = B_TAIL if first else B_R
    body = B_W - B_GUT
    def fn(w, h):
        o = round_rect(B_GUT, 0, body, h, tail, B_R, B_R, B_R)
        i = round_rect(B_GUT + B_LINE, B_LINE, body - 2 * B_LINE, h - 2 * B_LINE,
                       tail - B_LINE, B_R - B_LINE, B_R - B_LINE, B_R - B_LINE)
        return f'<path d="{o}" fill="{RECV_LINE}"/><path d="{i}" fill="{RECV}"/>'
    return fn


def tab_icons():
    bodies = ios.tab_icon_bodies()
    for key, name in TAB_NAMES.items():
        normal, selected = bodies[name]
        for suffix, body in (('', normal), ('_focused', selected)):
            for folder, scale in (('drawable-xxhdpi', 3), ('drawable-sw600dp-xxxhdpi', 4)):
                path = THEME / folder / f'theme_maintab_ico_{key}{suffix}_image.png'
                assert size_of(path) == (38 * scale, 38 * scale), path
                render_svg(ios.tab_icon_svg(body), scale, path)


def passcode_bullet(checked):
    # 132px = 44dp 캔버스 가운데 지름 16dp 원. 빈 칸은 테두리, 찬 칸은 짙은 갈색
    def fn(w, h):
        r = w * 8 / 44
        if checked:
            return f'<circle cx="{w / 2}" cy="{h / 2}" r="{r}" fill="{INK}"/>'
        s = w * 1.6 / 44
        return (f'<circle cx="{w / 2}" cy="{h / 2}" r="{r - s / 2}" fill="none" '
                f'stroke="#CDBFAE" stroke-width="{s}"/>')
    return fn


def add_friend(pressed):
    # 126x102 = 42x34dp. 둥근 판 위에 사람+ 아이콘
    bg, fg = (PANEL2, INK2) if pressed else (PANEL, INK)
    def fn(w, h):
        k = h / 34
        icon = (f'<g transform="translate({w / 2 - 12 * k} {h / 2 - 12 * k}) scale({k})" '
                f'fill="{fg}" stroke="{fg}" stroke-width="1.2" stroke-linejoin="round">'
                f'<circle cx="10" cy="8.5" r="3.6"/>'
                f'<path d="M3.5 19.2c.7-3.4 3.3-5.4 6.5-5.4s5.8 2 6.5 5.4z"/>'
                f'<path d="M19 8v6M16 11h6" fill="none" stroke-width="2" stroke-linecap="round"/></g>')
        return f'<rect width="{w}" height="{h}" rx="{12 * k}" fill="{bg}"/>' + icon
    return fn


def profile(w, h):
    return (f'<rect width="{w}" height="{h}" fill="{PROFILE_BG}"/>'
            f'<g transform="scale({w / 360})" fill="{RECV}">{PROFILE_FIGURE}</g>')


def splash(w, h):
    # 단색 + 가운데 'KakaoTalk' 한 줄 (Noto Sans Thin). 시안: 360x640 에서 30px
    im = Image.new('RGBA', (w, h), CHAT_BG)
    font = ImageFont.truetype(str(FONT), round(min(w, h) * 30 / 360))
    ImageDraw.Draw(im).text((w / 2, h / 2), 'KakaoTalk', font=font, fill=INK, anchor='mm')
    return im


def app_icons():
    # 테마 앱 아이콘 (런처, 카카오톡 테마 목록). iOS 테마 아이콘과 같은 그림
    mark = ios.theme_icon_mark()
    def scaled(k):
        return f'<g transform="translate(81 81) scale({k}) translate(-81 -81)">{mark}</g>'
    shapes = {
        # 적응형 아이콘: 배경은 크림 단색, 앞면은 가운데 안전 영역(66/108) 안에 들어가게 줄인다
        'ic_launcher_background': f'<rect width="162" height="162" fill="{CHAT_BG}"/>',
        'ic_launcher_foreground': scaled(0.62),
        # 옛 런처용: 둥근 사각형 / 원
        'ic_launcher': f'<rect x="6" y="6" width="150" height="150" rx="34" fill="{CHAT_BG}"/>' + scaled(0.82),
        'ic_launcher_round': f'<circle cx="81" cy="81" r="75" fill="{CHAT_BG}"/>' + scaled(0.74),
    }
    for path in sorted(RES.glob('mipmap-*/*.png')):
        replace_png(path, lambda w, h, s=shapes[path.stem]: bake(s, w, h, (162, 162)))
    web = shapes['ic_launcher_background'] + scaled(0.82)
    replace_png(MAIN / 'ic_launcher-web.png', lambda w, h: bake(web, w, h, (162, 162)))


def write_colors():
    path = THEME / 'values' / 'colors.xml'
    text = path.read_text(encoding='utf-8')
    names = re.findall(r'<color name="([a-z0-9_]+)">', text)
    missing = set(names) - set(COLORS)
    extra = set(COLORS) - set(names)
    if missing or extra:
        raise SystemExit(f'colors.xml 이름이 맞지 않는다. 빠짐 {sorted(missing)} / 남음 {sorted(extra)}')
    text = re.sub(r'(<color name="([a-z0-9_]+)">)[^<]*(</color>)',
                  lambda m: f'{m.group(1)}{COLORS[m.group(2)]}{m.group(3)}', text)
    text = text.replace('<!-- 어피치 -->', f'<!-- {NAME} — 색은 iOS 판 KakaoTalkTheme.css 와 같다 -->')
    path.write_text(text, encoding='utf-8')


def write_strings():
    for folder in ('values', 'values-ko', 'values-ja'):
        path = THEME / folder / 'strings.xml'
        text = path.read_text(encoding='utf-8')
        text = re.sub(r'(<string name="(theme_title|app_name)">)[^<]*(</string>)',
                      rf'\g<1>{NAME}\g<3>', text)
        path.write_text(text, encoding='utf-8')


def write_app_colors():
    # 테마 앱 자신의 화면 (실행하면 스플래시 그림 위에 '테마 적용하기' 버튼)
    path = RES / 'values' / 'colors.xml'
    text = path.read_text(encoding='utf-8')
    text = re.sub(r'(<color name="statusBarColor">)[^<]*', rf'\g<1>{CHAT_BG}', text)
    text = re.sub(r'(<color name="actionButtonPressedColor">)[^<]*', rf'\g<1>{PANEL}', text)
    path.write_text(text, encoding='utf-8')


def main():
    for p in THEME.glob('drawable*/theme_chatroom_bubble_*_image.9.png'):
        first = '_01_' in p.name
        nine_patch(p, bubble_me(first) if '_me_' in p.name else bubble_you(first))
    for p in THEME.glob('drawable*/theme_maintab_cell_image.9.png'):
        nine_patch(p, lambda w, h: f'<rect width="{w}" height="{h}" fill="{LIST_BG}"/>')
    for p in THEME.glob('drawable*/theme_background_image.png'):
        replace_png(p, solid(LIST_BG))
    for p in THEME.glob('drawable*/theme_chatroom_background_image.png'):
        replace_png(p, solid(CHAT_BG))
    for p in THEME.glob('drawable*/theme_passcode_background_image.png'):
        replace_png(p, solid(CHAT_BG))
    for p in THEME.glob('drawable*/theme_passcode_0*_image.png'):
        replace_png(p, svg_image(passcode_bullet('_checked_' in p.name)))
    for p in THEME.glob('drawable*/theme_find_add_friend_button_*.png'):
        replace_png(p, svg_image(add_friend('_pressed_' in p.name)))
    for p in THEME.glob('drawable*/theme_profile_0*_image.png'):
        replace_png(p, svg_image(profile))
    for p in THEME.glob('drawable*/theme_splash_image.png'):
        replace_png(p, splash)
    tab_icons()
    app_icons()
    write_colors()
    write_strings()
    write_app_colors()
    print('안드로이드 리소스 완료:', sum(1 for _ in THEME.rglob('*.png')), '장 (theme/)')


if __name__ == '__main__':
    main()
