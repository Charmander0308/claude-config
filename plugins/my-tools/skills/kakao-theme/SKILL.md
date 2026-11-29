---
name: kakao-theme
description: 카카오톡 사용자 테마(아이폰 .ktheme + 안드로이드 APK)를 기획안 → 시안 → 제작 → Vercel 설치 페이지 → 인스타 홍보 이미지 순서로 만든다. "카톡 테마 만들어줘", "카카오톡 테마 시안", "테마 하나 더" 요청에 사용. 틀(template/)과 홍보 이미지 스크립트(instagram/)가 같이 들어 있다.
---

# 카카오톡 테마 제작

지금까지 이 흐름으로 만든 테마: Creamyee, Claudyee, Diaryee, Honeyee, ChatGPTyee(Light)/(Dark), Merryee (7개, 2026-11).

## 테마 규칙 (사용자가 정함)
- 이름은 그 테마의 키워드 + `yee`. 첫 글자는 대문자다(Cream → Creamyee, Claude → Claudyee: 끝 e는 뺀다). 최종 이름은 사용자가 정한다.
- 색은 가시성·가독성·눈 편함이 먼저다. 적록 색약도 구분할 수 있게, 색상 차이가 아니라 밝기 대비(WCAG)로 구분한다.
  - 안 읽은 숫자는 배경 대비 7:1 이상을 목표로 한다.
  - 시안을 낼 때 대비 숫자를 계산해서 함께 적는다.
  - "빨간 것/초록 것"처럼 색 이름에만 기대 설명하지 않는다.
- 배경은 단색이나 잔잔한 무늬로 한다. 사진은 쓰지 않는다(사진에 숫자·시간이 가려서 시작한 작업이다).
  - 무늬를 넣으면 `background-color`를 무늬의 평균색과 같게 둔다.
- 지금까지 드러난 취향
  - 색은 적게 쓰고, 말풍선 같은 도형은 둥글게 한다.
  - 기본 프로필은 카톡 기본과 비슷한 크기에, 테마를 상징하는 마크를 넣는다.
  - 안드로이드 실행화면은 단색 바탕에 `KakaoTalk` 글자만 아주 얇은 획으로 넣는다. 서체는 테마 분위기를 따른다(Noto Sans Thin, Source Serif 등).
  - "아기자기하게"를 요청하면 캐릭터·그림을 넣어도 된다. 단, 숫자·시간이 잘 보이는 것이 먼저다.
- 버전 칸과 작성자에는 `yeseonghan`을 넣는다(계정명 yesunghan과 철자가 다르다).
- 아이폰과 안드로이드를 둘 다 만든다. 안드로이드는 모든 기기에서 되게 한다.

## 진행 순서
1. **기획안 먼저** 말한다.
   - 목적(무엇이 불편한지), 색 수, 테마로 바꿀 수 있는 것과 없는 것을 적는다. 근거는 아래 "규격"이다.
   - 사용자가 바로 제작을 원하면 시안 단계를 줄여도 되는지 묻는다.
2. **시안은 Design 캔버스 아티팩트**로 낸다.
   - 채팅방·채팅 목록·색상표 보드와, 바뀐 부분을 비교하는 보드를 둔다.
   - 색 후보는 Tweaks(props)로 고르게 한다.
   - 시안을 직접 열어 확인하지 못하면 그렇다고 말한다.
3. **수정을 반복**한다. 피드백은 그대로 반영하고, 마지막 확인 요청이 오면 그 보드만 보여 준다.
4. **"제작해줘"를 받은 뒤** 빌드한다(아래 "제작").
5. **배포는 먼저 묻는다.**
   - 설치 페이지는 테마마다 Vercel 새 프로젝트(`<이름>-theme`)로 올린다.
   - 허락받은 뒤에는 같은 프로젝트에 재배포한다.
   - Android SDK 같은 큰 설치도 먼저 묻는다.
6. **보고**는 이 순서로 한다: 링크 → 설치 방법 → 확인한 것/못 한 것(실기기 미확인 등) → 맥에 새로 생긴 것.
7. **마무리: 인스타 홍보 이미지는 묻지 않고 만든다**(아래 "인스타 홍보 이미지").

## 제작
작업 폴더는 테마마다 하나다(맥에서는 `~/Documents/hys/charmander/<이름>-kakao-theme/`). git 저장소가 아니다.

1. 이 스킬의 `template/`(Creamyee 판)을 새 테마 폴더로 복사한다.
   - `tools/build.py`: iOS 이미지를 SVG로 그려 @2x·@3x PNG로 굽고 `.ktheme`로 묶는다.
   - `tools/build_android.py`: 같은 팔레트로 안드로이드 리소스를 만든다.
   - `theme/KakaoTalkTheme.css`: iOS 색 설정이다.
   - `site/index.html`: 설치 페이지다.
   - 이 틀만으로 Creamyee의 이미지 52개가 원본과 같게 나온다(2026-11-29 확인).
2. 공식 키트를 받아 `reference/`에 둔다. 카카오 저작물이라 이 레포에는 넣지 않는다.
   - 주소: https://t1.kakaocdn.net/kakaotalk_theme/kakaotalk_theme_user_guide.zip (iOS·Android 가이드 PDF + 어피치 샘플)
   - 새 테마 전에 새 판이 나왔는지 확인한다. 2026-11 기준은 26.9.0이다.
3. `android/`는 기존 테마 폴더에서 복사하지 않는다. `reference/`의 안드로이드 샘플 프로젝트를 새로 푼다.
   - 그다음 `build.gradle.kts`의 minSdk 26, versionName, applicationId(`com.kakao.talk.theme.<이름>`)를 바꾼다.
4. 새 테마에 맞춰 바꿀 곳
   - `build.py`: 위쪽 팔레트, 이름, `OUT` 파일명
   - `build_android.py`: `NAME`, `INK2`/`INK3`/`PANEL`, `COLORS` 안에 직접 적은 hex, 말풍선 `B_R`/`B_TAIL`, `FONT`
   - `KakaoTalkTheme.css`: 모든 hex(손으로 쓴 파일이다)
   - `site/index.html`: 색, 이름, 내려받기 파일명
   - 그림을 많이 넣는 테마는 그림 함수를 따로 파일로 뺀다(예: Merryee의 `merry_art.py`).
5. 빌드한다.
   - 필요한 것: PyMuPDF, Pillow, JDK 21, Android SDK platform 35·build-tools 35.0.0(맥: `~/Library/Android/sdk`)
   - `python3 tools/build.py`
   - `python3 tools/build_android.py`
   - `android/`에서 `./gradlew assembleDebug`(debug 서명 APK)
   - 결과물 `.ktheme`·`.apk`를 `site/download/`에 둔다.
6. 9-slice·9-patch 말풍선을 가상 화면에 늘여 붙여 눈으로 확인한다.

## 규격·함정 (공식 가이드 26.9.0과 샘플로 확인)
- **둘 다 못 바꾸는 것**
  - 채팅방 말풍선 옆 시간 색, 글꼴·글자 크기, 레이아웃
  - 소리·음악: 테마는 이미지와 색만 바꾼다. 안드로이드 테마 앱 자체 화면은 우리 코드라 음악을 틀 수 있지만 카톡 안에서는 안 나온다.
  - 아이폰 실행화면: 항목 자체가 없다.
  - 안드로이드 실행화면(`theme_splash_image`): OS 12 미만에서만 카톡에 보이고, 테마 앱 첫 화면에는 항상 쓰인다.
- **다크 모드 설정**: 없으면 라이트로 동작한다.
  - iOS: ManifestStyle에 `-kakaotalk-theme-style: 'dark';`
  - Android: AndroidManifest의 application 안에 `<meta-data android:name="com.kakao.talk.theme_style" android:value="dark" />`
  - 채팅방 시간 색까지 바뀌는지는 가이드에 없다.
- **iOS**
  - zip 최상위에 `KakaoTalkTheme.css`와 `Images/`가 바로 있어야 한다. `zip -r -X`로 묶고 `.DS_Store`·`__MACOSX`는 뺀다.
  - 설치는 링크를 카카오톡 '나에게'로 보내 카톡 안에서 눌러야 한다. 사파리에서 누르면 파일만 저장된다.
  - 말풍선 이미지 뒤 두 값은 늘어나는 기준점 (x, y)이고 단위는 pt다.
  - iOS 26은 `InputBarStyle-Chat`의 `background-color`가 필수다.
  - 칩(#191919/#F5F5F5)과 빨간 배지는 고정이다.
  - `MainViewStyle-Primary`의 `-ios-text-color` 하나가 목록 이름·헤더 아이콘·통화 버튼 원·더보기 타일(6%)을 같이 정한다.
  - `commonIcoTheme`(162×162)는 모서리 없이 꽉 채운다.
  - 버전 칸에 텍스트를 넣어도 목록에 보인다.
- **Android**
  - 샘플 프로젝트를 빌드해 APK로 만든다.
  - `colors.xml` 이름은 하나도 빼면 안 된다. theme-adv 셀렉터가 이름으로 참조해서 빌드가 깨진다.
  - 이미지는 샘플과 같은 폴더·이름·크기로 덮어쓴다. 9-patch는 샘플의 1px 테두리를 복사한다.
  - 말풍선 안쪽 122×112px(xxhdpi), 모서리 54px이면 샘플의 늘어나는 선과 맞는다.
- **그림을 넣을 수 있는 칸**
  - iOS: chatroomBgImage, 말풍선 8장, mainBgImage, maintabBgImage(470×49pt, top-center-crop), 탭 아이콘, passcodeBgImage, passcodeImgCode01~04(+Selected), passcodeKeypadPressed, findBtnAddFriend, profileImg01, commonIcoTheme
  - Android: 목록·채팅방·비밀번호 배경, 말풍선 9-patch 4장, maintab_cell 9-patch, 탭 아이콘, 비밀번호 01~04(+checked), 친구 추가 버튼, 프로필, 실행화면
- **채팅방 배경 이미지**: 가로 1 : 세로 2로 작업한다(안드로이드 가이드 p16). 샘플 크기는 iOS 1125×2250(375×750pt), 안드로이드 1440×2880이다.
- **참고 저장소**: github.com/han-hyeonmin/kakaotalk-custom-theme 의 KEYMAP.md(기기 실측 키 매핑, 가이드와 6곳 어긋남). 그 저장소의 프로필 이미지는 출처 미상이라 쓰지 않는다.
- 회사 로고를 닮은 프로필(Claudyee, ChatGPTyee)은 홍보 글에 회사와 관계없는 개인 제작물이라고 적기를 권한다.

## 인스타 홍보 이미지
테마를 하나 완성할 때마다 마무리로 만든다. 스크립트는 이 스킬의 `instagram/`에 있다.

1. 스크립트를 테마 폴더들과 같은 부모 폴더 아래 `kakao-theme-instagram/`에 둔다.
   - 스크립트가 `<부모>/<테마 폴더>/site/download/*.ktheme·*.apk`를 읽기 때문이다.
   - 맥에는 이미 있다(`~/Documents/hys/charmander/kakao-theme-instagram/`). 없을 때만 복사한다.
2. `make_screens.py`의 `THEMES`에 한 줄을 추가한다. 번호는 이어서 붙인다(다음은 `08_`).
3. `python3 make_screens.py <테마>`를 실행한다.
   - 결과: `~/Pictures/카카오톡테마_인스타/<번호_테마>/`에 채팅방·채팅목록·친구목록(+비밀번호), 안드로이드 실행화면·기본 프로필·테마 아이콘 원본
   - 필요한 것: Pillow, Google Chrome
4. 움직이는 카드는 `python3 make_motion.py <테마>`로 만든다.
   - 결과: `05_채팅방_움직임.mp4`. 1080×1350, 8초, 말풍선만 하나씩 올라온다.
   - 필요한 것: websocket-client, ffmpeg. PATH에 없으면 `FFMPEG` 환경변수로 경로를 준다.
   - `make_screens.py`를 다시 돌리면 테마 폴더를 지우고 새로 만들어서 MP4도 지워진다. 그 뒤에 이 스크립트를 다시 돌린다.
5. 화면을 눈으로 확인하고, 보고에 저장 경로를 적는다.
   - 실제 카톡 캡처가 아니다. 시간 색·칩·배지·글꼴·배치는 추정이라고 같이 말한다.
