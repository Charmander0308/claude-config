# 배치와 부품

## 슬라이드 정의
```js
DECK.slide({
  id: 'c1-intro', title: '한 문장 제목', chapter: CH, layout: 'split', theme: 'paper',
  steps: 0,                       // 강조 클릭이 필요할 때만 1
  notes: '발표 노트…\n[강조] 클릭 뒤 대사\n[출처] 문서 「제목」, YYYY-MM-DD 확인',
  setup(el) { /* el = 1920×1080 section. 부품을 만들어 this 에 보관 */ },
  render(t, S, ctx) { /* t: 들어온 뒤 초, S(1): 강조 클릭 뒤 초(아직이면 -1e9) */ },
});
```
- `this.id/title/steps/notes` 같은 정의 이름에는 값을 보관하지 못한다(엔진이 막는다). `this.hd`, `this.rows`처럼 다른 이름을 쓴다.
- 파일마다 `(function () { const { prog, ease, css, h } = DECK; const CH = '1장 …'; … })();`로 감싼다.
- 한 파일에 쓰는 지역 부품(인라인 명령 칩, 번호 원 등)은 파일 맨 위 「지역 부품」에 둔다.
- 슬라이드 위에 한 줄 주석으로 `// 번호. layout · 무엇을 어디에 두는지`를 적는다.

## 배치(layout) 이름
원본 덱 222장에서 쓴 배치와 장수. 새 배치를 만들기 전에 이 중에서 고른다.

| layout | 장수 | 모양 |
|---|---|---|
| split | 21 | 왼쪽 열 제목·문장, 오른쪽 카드·목록·그림 |
| scene | 21 | 일러스트가 화면 60% 이상, 남은 쪽에 짧은 문장(`K.scene`) |
| doc | 16 | 파일·문서 카드(`K.doc`) |
| compare | 15 | 두 열 비교(전/후, 채팅/터미널) |
| statement | 13 | 한 문장을 크게(96~200px) |
| terminal | 12 | 코드·터미널 카드(`K.code`) |
| table | 12 | 표(채운 행, 괘선 없음) |
| exercise | 12 | 실습 단계(mint, `K.practice` 표지) |
| photo-full | 10 | 전면 이미지 + 가림막 위 문장 |
| grid-cards | 9 | 카드 격자 |
| checklist | 8 | 체크 목록(`K.checks`) |
| flow / timeline | 7 / 6 | 왼→오 흐름, 시간 순서 |
| file-tree | 7 | 폴더·파일 구조 |
| chapter-cover | 7 | 장 표지(`K.chapter`, 홀수 sky·짝수 peach) |
| node-graph / diagram / cycle | 6 / 6 / 2 | 노드와 선(`K.node`, `K.link`, `K.path`) |
| layers / bars | 5 / 5 | 쌓인 층, 막대(`K.bar`) |
| gallery / screenshot | 3 / 2 | 캡처 여러 장, 앱 창(`K.window`) |
| title / question / quote / big-number / profile / chat | 1~2 | 표지, 질문, 인용, 큰 숫자(`K.bignum`), 발표자 소개, 대화창(`K.chat`) |
| film | 영상 | `K.film` (reference/voice-and-film.md) |

## 부품(`K.*`, js/kit.js)
모든 부품은 setup에서 DOM을 만들고 render에서 `(t, start)`로 등장 상태를 계산한다.

| 부품 | 용도 | 등장 호출 |
|---|---|---|
| `K.text(el, html, {x,y,w,size,weight,cls,color,align,lh,ls,style})` | 위치를 정한 글자 | `K.rise(el, t, start)` |
| `K.headline(el, html, {x,y,w,size,lh})` | 음절이 솟는 제목. 색 강조 `<b class="t-agent">` | `.render(t, start)` |
| `K.para(el, html, {x,y,w,cls})` | 본문 문단 | `.render(t, start)` |
| `K.rise / K.wipe / K.pop` | 올라오기 / 클립 와이프 / 튀는 등장 | 직접 호출 |
| `K.marker(inlineEl)` | 형광펜(강조 단계) | `.render(S(1), 0.05)` |
| `K.icon(name, {size,color})` | 선 아이콘 SVG 문자열 | — |
| `K.mark(kind)` | 글자 안 표식: human·agent·ok·warn | — |
| `K.svg / K.path / K.link` | 선·화살표(`arrow: true`), 노드 연결 곡선 | `.render(t, start)` |
| `K.node({kind,x,y,size,icon,label,sub,side})` | human 둥근 네모 / agent 원 / ghost 점선 / plain | `.render`, `.busy(t, on)` |
| `K.chat({x,y,w,h,title,…})` | 대화창, 말풍선 user·ai·note, 입력창 타자 | `.render` |
| `K.doc({lines})` | 문서 카드. `# 제목`, `- 목록`, 12줄 이하 | `.render` |
| `K.checks(el, items, {x,y,w,size,color,align})` | 체크 목록 | `.render(t, start, each)` |
| `K.chip(el, html, {dot})` / `K.card(el, {x,y,w,h,r,shadow,bg})` | 알약 / 채운 카드(그림자 0~3) | `K.rise` |
| `K.photo(el, src, {r,shadow,scrim,pos})` | 둥근 이미지, 가림막 | `.render(t, start, {dir,zoom,settle,drift})` |
| `K.window({src,dot})` | 앱 창 틀(주황 점 = 일하는 중) | `.render` |
| `K.scene({src,side,ratio,head,sub})` | 일러스트 장면 배치 | `.render(t, 0)` |
| `K.sticker` | 이미지 위 작은 표지, 한 화면에 하나 | — |
| `K.practice({no,label})` | 실습 표지(mint 바탕 왼쪽 위) | `.render` |
| `K.bignum({to,unit,size})` / `K.counter` | 큰 숫자 카운트업 | `.render(t, start)` |
| `K.focus({target})` / `K.dim(els, e)` | 강조 테두리 / 나머지 흐리게 | 강조 단계에서 |
| `K.bar({x,y,w,h,vertical})` | 막대 | `.render(t, start)` |
| `K.chapter({no,title,q,parts,cur,img})` | 장 표지 | `.render(t)` |
| `K.code({title,lines,light,h:'auto'})` | 터미널 카드. `$`·`❯` 줄 타자, `⏺`·`●` 에이전트 동작, `⎿` 흐린 줄, `✓`·`✗` | `.render(t, start)` |
| `K.keycap / K.keyplus` | 키보드 키 | — |
| `K.termChip / K.cmd` | 어두운 명령 칩 / 명령 한 줄(타자) | `K.rise` / `.render` |
| `K.pos(target, parent)` | 요소 위치 재기(라벨 붙일 때) | — |
| `K.film({…})` | 영상 슬라이드 | 엔진이 재생 |

아이콘 이름: check file folder terminal user search edit play lock shield clock list book chat arrow keyboard chart loop image team calc table globe code app.

## 코드 카드 줄 폭
JetBrains Mono 한 글자 폭은 약 0.6em. 한 줄에 `(w - 64) / (size × 0.6)`자(한글은 2자로 센다). 넘는 줄은 직접 끊고 다음 줄을 공백 6칸 들여 쓴다.
