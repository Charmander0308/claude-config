/* 예시 슬라이드. 새 덱은 이 파일을 지우고 장·파트마다 slides/chNN_pN.js 를 만든다. */
(function () {
  const { prog, ease, css } = DECK;
  const CH = '1장 예시';
  const PARTS = ['예시', '두 번째 장', '세 번째 장'];

  // 1. title · 표지
  DECK.slide({
    id: 's-title', title: '발표 제목', chapter: CH, layout: 'title', theme: 'paper',
    notes: '발표를 시작합니다. 오늘 이야기할 내용을 한 문장으로 말합니다.',
    setup(el) {
      this.kick = K.text(el, '부제 또는 행사 이름', { x: 120, y: 250, cls: 'kick' });
      this.hd = K.headline(el, '한 줄로 말하는<br><b class="t-agent">발표 제목</b>', { x: 120, y: 320, w: 1500, size: 150, lh: 1.12 });
      this.cmd = K.cmd(el, 'claude', { x: 124, y: 760, size: 40, prefix: '$' });
    },
    render(t) {
      K.rise(this.kick, t, 0.05, { y: 20 });
      this.hd.render(t, 0.2);
      this.cmd.render(t, 1.4);
    },
  });

  // 2. chapter-cover · 장 표지(홀수 장 sky, 짝수 장 peach)
  DECK.slide({
    id: 's-cover', title: '1장 예시', chapter: CH, layout: 'chapter-cover', theme: 'sky',
    notes: '첫 번째 장입니다. 이 장에서 답할 질문을 먼저 말합니다.',
    setup(el) { this.ch = K.chapter(el, { no: '1장', title: '처음으로<br>일을 맡기다', q: '이 장에서 답할 질문을 한 문장으로 씁니다', parts: PARTS, cur: 0 }); },
    render(t) { this.ch.render(t); },
  });

  // 3. split · 왼쪽 제목, 오른쪽 체크 목록(강조 클릭: 한 항목에 형광펜, 나머지 흐리게)
  DECK.slide({
    id: 's-split', title: '기준을 먼저 정합니다', chapter: CH, layout: 'split', theme: 'paper', steps: 1,
    notes: '일을 맡기기 전에 기준을 정합니다. 세 가지를 확인합니다.\n[강조] 그중 가장 자주 빠지는 것은 결과 형식입니다.\n[출처] 출처 문서 「제목」, YYYY-MM-DD 확인',
    setup(el) {
      this.hd = K.headline(el, '<b class="t-human">기준</b>을<br>먼저 정합니다', { x: 120, y: 300, w: 760, size: 96 });
      this.sub = K.para(el, '사람이 정하고, 에이전트가 따릅니다', { x: 122, y: 600, w: 720 });
      this.card = K.card(el, { x: 960, y: 330, w: 840, h: 420, r: 40, shadow: 2 });
      this.ck = K.checks(el, ['목표를 한 문장으로', '결과 <b>형식</b>을 정해 두기', '끝났는지 확인할 방법'], { x: 1040, y: 420, w: 700, size: 44 });
      this.mk = K.marker(this.ck.rows[1].tx.querySelector('b'));
    },
    render(t, S) {
      this.hd.render(t, 0.1);
      this.sub.render(t, 0.6);
      K.rise(this.card, t, 0.3, { from: 0.96, blur: 0 });
      this.ck.render(t, 0.7);
      const e = prog(S(1), 0, 0.4);
      this.mk.render(S(1), 0.05);
      K.dim([this.ck.rows[0].r, this.ck.rows[2].r, this.sub.el], e);
    },
  });

  // 4. terminal · 실제 실행 화면을 옮긴 코드 카드
  DECK.slide({
    id: 's-terminal', title: '한 줄로 일을 맡깁니다', chapter: CH, layout: 'terminal', theme: 'white',
    notes: '터미널에서 한 줄로 요청합니다. 에이전트가 파일을 읽고 결과를 씁니다.',
    setup(el) {
      this.hd = K.headline(el, '한 줄로 일을 맡깁니다', { x: 120, y: 90, w: 1700, size: 80 });
      this.code = K.code(el, { x: 120, y: 260, w: 1680, h: 'auto', size: 32, title: '~/project', lines: [
        '❯ 메모 세 개를 요약해 줘',
        '⏺ Read(notes/memo1.md)',
        '  ⎿ 42줄 읽음',
        '⏺ Write(summary.md)',
        '✓ summary.md 를 만들었습니다',
      ] });
    },
    render(t) { this.hd.render(t, 0.1); this.code.render(t, 0.5); },
  });

  // 5. node-graph · 사람(둥근 네모)과 에이전트(원)
  DECK.slide({
    id: 's-nodes', title: '사람은 정하고, 에이전트는 실행합니다', chapter: CH, layout: 'node-graph', theme: 'paper',
    notes: '파란 둥근 네모는 사람이 정하는 것, 주황 원은 에이전트가 하는 것입니다. 발표 전체에서 같은 뜻으로만 씁니다.',
    setup(el) {
      this.hd = K.headline(el, '사람은 정하고, 에이전트는 실행합니다', { x: 120, y: 90, w: 1700, size: 80 });
      this.a = K.node(el, { kind: 'human', x: 560, y: 600, size: 180, icon: K.icon('user', { size: 80, color: '#fff' }), label: '사람', sub: '목표·기준·승인' });
      this.b = K.node(el, { kind: 'agent', x: 1360, y: 600, size: 180, icon: K.icon('terminal', { size: 80, color: '#fff' }), label: '에이전트', sub: '실행·조사·검토' });
      const sv = K.svg(el);
      this.ln = K.path(sv, 'M700,600 L1220,600', { stroke: 'var(--fg3)', width: 6, arrow: true });
    },
    render(t) {
      this.hd.render(t, 0.1);
      this.a.render(t, 0.5);
      this.ln.render(t, 0.9);
      this.b.render(t, 1.3);
      this.b.busy(t, t > 1.8);
    },
  });

  // 6. big-number · 큰 숫자
  DECK.slide({
    id: 's-number', title: '숫자 하나로 말합니다', chapter: CH, layout: 'big-number', theme: 'white',
    notes: '숫자 하나로 요점을 말합니다.',
    setup(el) {
      this.n = K.bignum(el, { x: 120, y: 260, to: 30, unit: '건', size: 320, color: 'var(--agent-text)' });
      this.t = K.para(el, '한 번에 읽은 설문 응답 수', { x: 128, y: 680, cls: 'lead', w: 1400 });
    },
    render(t) { this.n.render(t, 0.2); this.t.render(t, 0.9); },
  });
})();
