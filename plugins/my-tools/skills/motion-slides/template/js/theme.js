/* 이 덱의 바탕(theme) 이름과 색, 미리 불러올 서체. 콘셉트 「밝은 작업 장면」(deck/concept.md).
 * 여기 등록한 이름마다 css/theme.css 에 .theme-<이름> 글자색 묶음이 있다.
 * 비율 기준: paper 45% 안팎, white 15%, sky·peach 합쳐 20%, mint(실습 소개·단계) 10%, ink·black 합쳐 15% 이하. */
DECK.config({
  themes: {
    paper: '#F7F5F0',   // 기본
    white: '#FFFFFF',   // 실물을 크게 보이는 화면
    sky:   '#E4EDFF',   // 장 표지(홀수 장)·질문·장면
    peach: '#FFE9DD',   // 장 표지(짝수 장)·문제가 생긴 장면
    mint:  '#DDF4E8',   // 실습 소개·실습 단계 전용
    ink:   '#171B24',   // 터미널 전면·분위기 전환
    black: '#0E1117',   // 예비(영상 슬라이드는 다음 슬라이드의 바탕을 쓴다)
  },
  fonts: ['Pretendard', 'JetBrains Mono'],
});
