/* 슬라이드 공용 부품. 모든 부품은 setup 에서 DOM 을 만들고, render(t, start) 로 등장 상태를 계산한다(시간의 순수 함수).
 *
 * 콘셉트 「밝은 작업 장면」(deck/concept.md). 테두리 상자·가는 괘선 대신 채운 면, 둥근 모서리, 부드러운 그림자로 구조를 만든다.
 * 이 파일은 아트 디렉터가 설계 단계에서 고치고 늘린다. 제작 단계에 들어가면 동결하고, 장 담당은 고치지 않는다.
 *
 * 색의 뜻(값은 css/theme.css 에서 정한다. 발표 전체에서 같은 뜻으로만 쓴다)
 *   --human  사람이 정하는 것(목표·기준·판단·승인), 사람 표식은 둥근 네모
 *   --agent  AI 에이전트가 하는 것(실행·조사·작성·검토), 에이전트 표식은 원. 창 제목줄의 주황 점 = 에이전트가 일하는 중
 *   --ok 통과(체크와 함께), --warn 실패·차단(가위표와 함께)
 *
 * 좌표는 1920×1080 기준 px. 글자 안전 영역 x 80~1840, y 60~1020(본문은 x 120~1800 을 기본으로).
 *
 * 출발값에서 더한 부품: K.icon, K.mark, K.window, K.scene, K.sticker, K.practice, K.bignum, K.focus, K.dim
 * 출발값에서 모양을 바꾼 부품: K.marker(둥근 형광펜), K.node, K.chat, K.doc, K.checks, K.photo(둥근 와이프·가림막·이동),
 *   K.chapter(오른쪽 이미지 판), K.code(> ● ✓ ✗ 줄, 밝은 판)
 */
(function () {
  const { ease, prog, clamp, lerp, split, stagger, css, h, s, count, spring } = DECK;
  const K = (window.K = {});

  // ───── 기본 배치 ─────
  K.text = (parent, html, o = {}) => {
    const el = h('div', 'a ' + (o.cls || ''), parent, html);
    css(el, {
      left: (o.x ?? 120) + 'px', top: (o.y ?? 120) + 'px',
      ...(o.w ? { width: o.w + 'px' } : {}),
      ...(o.size ? { fontSize: o.size + 'px' } : {}),
      ...(o.weight ? { fontWeight: o.weight } : {}),
      ...(o.color ? { color: o.color } : {}),
      ...(o.align ? { textAlign: o.align } : {}),
      ...(o.lh ? { lineHeight: o.lh } : {}),
      ...(o.ls != null ? { letterSpacing: o.ls + 'em' } : {}),
      ...(o.style || {}),
    });
    return el;
  };

  // 요소 하나가 아래에서 올라오며 선명해진다. from: 시작 크기(카드는 0.96 안팎)
  K.rise = (el, t, start, o = {}) => {
    const p = prog(t, start, o.dur ?? 0.6, o.ease ?? ease.snap);
    const bl = o.blur ?? 6;
    css(el, {
      opacity: (o.fade === false ? 1 : clamp(p * 1.4)).toFixed(3),
      transform: `translate(${((1 - p) * (o.x ?? 0)).toFixed(1)}px, ${((1 - p) * (o.y ?? 36)).toFixed(1)}px) scale(${lerp(o.from ?? 1, 1, p).toFixed(4)})`,
      filter: p < 0.98 && bl ? `blur(${((1 - p) * bl).toFixed(1)}px)` : 'none',
    });
    return p;
  };
  // 클립 와이프로 드러남. dir: 'left'(왼→오) | 'right'(오→왼) | 'up'(아래→위) | 'down'(위→아래). r: 둥근 모서리 px(둥근 판이 드러날 때)
  K.wipe = (el, t, start, o = {}) => {
    const p = prog(t, start, o.dur ?? 0.7, o.ease ?? ease.swift);
    const r = ((1 - p) * 100).toFixed(2) + '%';
    const d = o.dir || 'left';
    const rr = o.r ? ` round ${o.r}px` : '';
    const ins = d === 'left' ? `inset(0 ${r} 0 0${rr})` : d === 'right' ? `inset(0 0 0 ${r}${rr})` : d === 'up' ? `inset(${r} 0 0 0${rr})` : `inset(0 0 ${r} 0${rr})`;
    css(el, { clipPath: p >= 1 ? 'none' : ins, opacity: p > 0 ? 1 : 0 });
    return p;
  };
  // 목표 크기를 조금 넘었다가 돌아오는 등장(칩·아이콘·노드). base: 크기 앞에 붙일 변환(예: 'rotate(-3deg)')
  K.pop = (el, t, start, o = {}) => {
    const sp = t < start ? 0 : spring(t, start, o.f ?? 2.6, o.z ?? 0.5);
    css(el, { opacity: clamp((t - start) / 0.12).toFixed(3), transform: `${o.base || ''} scale(${(sp * (o.to ?? 1)).toFixed(4)})` });
    return sp;
  };

  // ───── 글자 ─────
  // 마스크 안에서 음절이 솟는 헤드라인. html 에 <b class="t-human">…</b> 처럼 색 강조를 넣을 수 있다(줄바꿈은 <br>).
  K.headline = (parent, html, o = {}) => {
    const el = K.text(parent, '', { cls: 'hd ' + (o.cls || ''), ...o });
    const spans = [];
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    const walk = (src, dst) => {
      for (const n of [...src.childNodes]) {
        if (n.nodeType === 3) {
          const holder = document.createElement('span');
          holder.textContent = n.textContent;
          dst.appendChild(holder);
          spans.push(...split(holder, o.mode || 'char', { mask: true }));
        } else if (n.nodeName === 'BR') dst.appendChild(document.createElement('br'));
        else { const c = n.cloneNode(false); dst.appendChild(c); walk(n, c); }
      }
    };
    walk(tmp, el);
    return {
      el, spans,
      render(t, start = 0.1, r = {}) {
        const each = r.each ?? o.each ?? (spans.length > 24 ? 0.014 : 0.03);
        spans.forEach((c, i) => {
          const p = stagger(t, start, each, r.dur ?? 0.62, i, ease.snap);
          css(c, { transform: `translateY(${((1 - p) * 120).toFixed(1)}%)`, opacity: p > 0 ? 1 : 0 });
        });
        return prog(t, start + spans.length * each, r.dur ?? 0.62);
      },
    };
  };
  // 본문 문단(아래에서 올라온다)
  K.para = (parent, html, o = {}) => {
    const el = K.text(parent, html, { cls: o.cls ?? 'body', ...o });
    return {
      el,
      render(t, start = 0.4, r = {}) { return K.rise(el, t, start, { y: r.y ?? 26, dur: r.dur ?? 0.7, blur: 5 }); },
    };
  };
  // 형광펜: 글자 뒤에 둥근 색 띠가 왼쪽에서 그어진다. 강조 단계에 쓴다. 글자 안의 <b> 같은 인라인 요소에 붙인다.
  K.marker = (el, o = {}) => {
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.zIndex = 0;
    const m = h('span', '', el);
    css(m, { position: 'absolute', left: '-0.1em', right: '-0.1em', bottom: (o.bottom ?? 0.04) + 'em', height: (o.h ?? 0.48) + 'em', borderRadius: '0.14em',
      background: o.color || 'var(--mark)', opacity: o.opacity ?? 1, zIndex: -1, transformOrigin: '0 50%', transform: 'scaleX(0)', pointerEvents: 'none' });
    return { el: m, render(t, start) { const p = prog(t, start, o.dur ?? 0.5, ease.swift); m.style.transform = `scaleX(${p.toFixed(4)})`; return p; } };
  };
  K.source = (parent, text) => h('div', 'src', parent, text);   // 이 덱은 화면에 출처를 적지 않는다(노트의 [출처] 줄)

  // 숫자 카운트업(작은 정수는 굴리지 않고 한 번에 찍는다)
  K.counter = (el, t, start, dur, to, o = {}) => {
    const p = prog(t, start, dur, ease.outQuart);
    el.textContent = (o.prefix || '') + (Math.abs(to) < 10 && !o.decimals ? (p > 0.05 ? String(to) : String(o.from ?? 0)) : count(p, to, { decimals: o.decimals || 0, from: o.from || 0, comma: o.comma ?? true })) + (o.suffix || '');
    return p;
  };

  // ───── 아이콘·표식 ─────
  // K.icon(이름, { size, color, stroke }) → SVG 문자열. 이모지 대신 쓴다. html 안에 넣거나 K.node 의 icon 으로 넘긴다.
  const ICONS = {
    check: 'M5 12.5 10 17 19 7', x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4',
    folder: 'M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.2h7.5A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z',
    terminal: 'M4.5 4.5h15a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V6a1.5 1.5 0 0 1 1.5-1.5zM7 9.5l3 2.5-3 2.5M12.5 15H17',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
    search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM15.6 15.6 20.5 20.5',
    edit: 'M4 20h4.2L19 9.2 14.8 5 4 15.8zM13 6.8l4.2 4.2',
    play: 'M8 5.5v13l10.5-6.5z',
    lock: 'M6.5 11h11a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V12a1 1 0 0 1 1-1zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    shield: 'M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.3-1.5-7.5-4.9-7.5-9.5V6z',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2',
    list: 'M9.5 6.5h10M9.5 12h10M9.5 17.5h10M5 6.5h.01M5 12h.01M5 17.5h.01',
    book: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19',
    chat: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H9.5L5 19.5V16h-.5A.5.5 0 0 1 4 15.5z',
    arrow: 'M4.5 12h15M13.5 6l6 6-6 6', plus: 'M12 5v14M5 12h14',
    keyboard: 'M3.5 6.5h17a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5h-17A.5.5 0 0 1 3 17V7a.5.5 0 0 1 .5-.5zM7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17.5 10.5h.01M7.5 14h9',
    chart: 'M4 20V11M10 20V5M16 20v-7M3 20.5h18',
    loop: 'M19.5 10A8 8 0 0 0 5.2 7.5M4.5 3.5v4h4M4.5 14a8 8 0 0 0 14.3 2.5M19.5 20.5v-4h-4',
    image: 'M4.5 5h15a.5.5 0 0 1 .5.5v13a.5.5 0 0 1-.5.5h-15a.5.5 0 0 1-.5-.5v-13a.5.5 0 0 1 .5-.5zM4 16l5-5 4 4 2.5-2.5L20 17M15 9.5h.01',
    team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6',
    calc: 'M6.5 3h11A1.5 1.5 0 0 1 19 4.5v15a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3zM8 6.5h8v3H8zM8.5 13h.01M12 13h.01M15.5 13h.01M8.5 17h.01M12 17h.01M15.5 17h.01',
    table: 'M4.5 4.5h15a.5.5 0 0 1 .5.5v14a.5.5 0 0 1-.5.5h-15a.5.5 0 0 1-.5-.5V5a.5.5 0 0 1 .5-.5zM4 9.5h16M4 14.5h16M10 9.5v10',
    globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
    code: 'M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14',   // 편집기(VS Code 같은)
    app: 'M3.5 4.5h17a.5.5 0 0 1 .5.5v11a.5.5 0 0 1-.5.5h-17A.5.5 0 0 1 3 16V5a.5.5 0 0 1 .5-.5zM9 4.5v12M8 20.5h8M12 16.5v4',   // 데스크톱 앱 창
  };
  K.icon = (name, o = {}) => {
    const d = ICONS[name] || ICONS.plus;
    const sz = o.size ?? 32, col = o.color || 'currentColor';
    const fill = name === 'play';
    return `<svg class="ico" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${fill ? col : 'none'}" stroke="${col}" stroke-width="${o.stroke ?? 2.2}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  };
  // 글자 안에 넣는 작은 표식 문자열. kind: human(둥근 네모) | agent(원) | ok(체크 원) | warn(가위표 원)
  K.mark = (kind = 'agent', size = 24) => {
    const base = `display:inline-block;width:${size}px;height:${size}px;vertical-align:-0.12em;margin-right:0.35em;`;
    if (kind === 'human') return `<span style="${base}border-radius:${size * 0.28}px;background:var(--human)"></span>`;
    if (kind === 'ok' || kind === 'warn') return `<span style="${base}border-radius:50%;background:var(--${kind});display:inline-flex;align-items:center;justify-content:center">${K.icon(kind === 'ok' ? 'check' : 'x', { size: size * 0.7, color: '#fff', stroke: 3 })}</span>`;
    return `<span style="${base}border-radius:50%;background:var(--agent)"></span>`;
  };

  // ───── SVG ─────
  K.svg = (parent, o = {}) => {
    const v = s('svg', { width: o.w ?? 1920, height: o.h ?? 1080, viewBox: `0 0 ${o.w ?? 1920} ${o.h ?? 1080}` }, parent);
    css(v, { position: 'absolute', left: (o.x ?? 0) + 'px', top: (o.y ?? 0) + 'px', overflow: 'visible', pointerEvents: 'none' });
    return v;
  };
  K.path = (svg, d, o = {}) => {
    const p = s('path', { d, fill: o.fill || 'none', stroke: o.stroke || 'currentColor', 'stroke-width': o.width ?? 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
    if (o.dash) p.setAttribute('stroke-dasharray', o.dash);
    const len = p.getTotalLength();
    if (!o.dash) { p.style.strokeDasharray = len; p.style.strokeDashoffset = len; }
    p.style.visibility = 'hidden';   // 시작 전에는 숨긴다(끝이 둥근 선은 길이 0이어도 점으로 보인다)
    // arrow: 끝점에 화살촉을 단다(true 면 선 굵기에 맞춘 크기, 숫자면 px). 선이 다 그어질 무렵 나타난다
    let head = null;
    if (o.arrow) {
      const sz = o.arrow === true ? 8 + (o.width ?? 4) * 2.6 : o.arrow;
      const e1 = p.getPointAtLength(len), e0 = p.getPointAtLength(Math.max(0, len - 2));
      const ang = Math.atan2(e1.y - e0.y, e1.x - e0.x) * 180 / Math.PI;
      head = s('path', { d: `M${-sz},${-sz * 0.6} L0,0 L${-sz},${sz * 0.6}`, fill: 'none', stroke: o.stroke || 'currentColor', 'stroke-width': o.width ?? 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(${e1.x},${e1.y}) rotate(${ang})` }, svg);
      head.style.opacity = 0;
    }
    return {
      el: p, head, len,
      render(t, start, dur = 0.8, e = ease.swift) {
        const q = prog(t, start, dur, e);
        p.style.visibility = q > 0 ? 'visible' : 'hidden';
        if (o.dash) { p.style.opacity = q > 0 ? 1 : 0; p.style.clipPath = `inset(0 ${(1 - q) * 100}% 0 0)`; }
        else p.style.strokeDashoffset = (len * (1 - q)).toFixed(2);
        if (head) head.style.opacity = clamp((q - 0.8) / 0.2, 0, 1).toFixed(3);
        return q;
      },
    };
  };
  // 두 점을 잇는 곡선(노드 연결)
  K.link = (svg, a, b, o = {}) => {
    const mx = (a[0] + b[0]) / 2;
    const d = o.straight ? `M${a[0]},${a[1]} L${b[0]},${b[1]}` : o.vertical
      ? `M${a[0]},${a[1]} C${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2} ${b[0]},${b[1]}`
      : `M${a[0]},${a[1]} C${mx},${a[1]} ${mx},${b[1]} ${b[0]},${b[1]}`;
    return K.path(svg, d, o);
  };

  // ───── 노드: 사람(둥근 네모, --human) / 에이전트(원, --agent) / ghost(점선, 아직 없는 자리) / plain(글자색 원, 주체를 구분하지 않는 단계) ─────
  // icon: 도형 안에 넣을 html(K.icon 문자열 권장). 도형 안에 작은 글자를 넣지 말고 이름은 label 로 밖에 둔다.
  // side: 이름표 위치 'bottom'(기본) | 'top' | 'left' | 'right'. 고리(cycle) 배치에서는 'bottom'이 노드 아래로 지나는 고리 선과 겹치므로,
  //   이름표가 고리 바깥을 향하게 고리 왼쪽 절반의 노드는 'left', 오른쪽 절반의 노드는 'right'로 둔다.
  K.node = (parent, o = {}) => {
    const kind = o.kind || 'agent';
    const size = o.size ?? 96;
    const box = h('div', 'a node node-' + kind, parent);
    css(box, { left: o.x - size / 2 + 'px', top: o.y - size / 2 + 'px', width: size + 'px', height: size + 'px' });
    const mark = h('div', '', box);
    const col = kind === 'human' ? 'var(--human)' : kind === 'ghost' ? 'transparent' : kind === 'plain' ? 'var(--fg)' : 'var(--agent)';
    css(mark, { position: 'absolute', inset: 0, background: col, borderRadius: kind === 'human' ? (size * 0.28) + 'px' : '50%',
      border: kind === 'ghost' ? '3px dashed var(--fg3)' : 'none', boxShadow: kind === 'ghost' ? 'none' : 'var(--shadow-1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: kind === 'plain' ? 'var(--card)' : '#fff', fontWeight: 800, fontSize: size * 0.34 + 'px', letterSpacing: '-0.03em' });
    if (o.icon) mark.innerHTML = o.icon;
    let lab = null;
    if (o.label) {
      lab = h('div', '', box, `<div style="font-weight:750;font-size:${o.labelSize ?? 30}px;letter-spacing:-0.03em;line-height:1.2;color:var(--fg)">${o.label}</div>` + (o.sub ? `<div style="font-weight:500;font-size:${o.subSize ?? 26}px;line-height:1.35;color:var(--fg2);margin-top:4px">${o.sub}</div>` : ''));
      const side = o.side || 'bottom';
      css(lab, { position: 'absolute', whiteSpace: o.wrap ? 'normal' : 'nowrap', textAlign: side === 'bottom' || side === 'top' ? 'center' : side === 'right' ? 'left' : 'right',
        ...(side === 'bottom' ? { left: '50%', top: size + 16 + 'px', transform: 'translateX(-50%)' } : {}),
        ...(side === 'top' ? { left: '50%', bottom: size + 16 + 'px', transform: 'translateX(-50%)' } : {}),
        ...(side === 'right' ? { left: size + 24 + 'px', top: '50%', transform: 'translateY(-50%)' } : {}),
        ...(side === 'left' ? { right: size + 24 + 'px', top: '50%', transform: 'translateY(-50%)' } : {}),
        ...(o.wrap ? { width: o.wrap + 'px' } : {}) });
    }
    return {
      el: box, mark, lab, x: o.x, y: o.y, r: size / 2,
      render(t, start) {
        const sp = t < start ? 0 : spring(t, start, 2.4, 0.52);
        css(mark, { transform: `scale(${sp.toFixed(4)})`, opacity: t >= start ? 1 : 0 });
        if (lab) css(lab, { opacity: prog(t, start + 0.12, 0.4).toFixed(3) });
        return sp;
      },
      // 일하는 중 표시: 도형 둘레의 옅은 고리가 숨 쉬듯 커졌다 작아진다(주기 함수)
      busy(t, on) {
        const c = kind === 'human' ? '47,91,234' : '242,92,42';
        mark.style.boxShadow = on ? `0 0 0 ${(7 + 5 * Math.sin(t * 5)).toFixed(1)}px rgba(${c},.20), var(--shadow-1)` : (kind === 'ghost' ? 'none' : 'var(--shadow-1)');
      },
    };
  };

  // ───── 대화창 ─────
  // 말풍선: role 'user'(사람, 오른쪽, 사람 색 면) | 'ai'(AI, 왼쪽, 옅은 면) | 'note'(가운데 안내)
  K.chat = (parent, o = {}) => {
    const box = h('div', 'a chat', parent);
    const w = o.w ?? 860, hgt = o.h ?? 760;
    css(box, { left: (o.x ?? 940) + 'px', top: (o.y ?? 160) + 'px', width: w + 'px', height: hgt + 'px', borderRadius: '36px',
      background: o.bg || 'var(--card)', boxShadow: 'var(--shadow-2)', overflow: 'hidden' });
    const head = h('div', '', box, `<span style="display:inline-block;width:16px;height:16px;border-radius:50%;background:var(--agent);margin-right:14px;vertical-align:-1px"></span>${o.title || 'AI 어시스턴트'}`);
    css(head, { height: '78px', lineHeight: '78px', padding: '0 32px', fontWeight: 700, fontSize: '26px', color: 'var(--fg)', borderBottom: '2px solid var(--line)' });
    const body = h('div', '', box);
    css(body, { position: 'absolute', left: 0, right: 0, top: '80px', bottom: o.input === false ? 0 : '108px', padding: '28px 32px', display: 'flex', flexDirection: 'column', gap: '18px', justifyContent: 'flex-end', overflow: 'hidden' });
    let input = null;
    if (o.input !== false) {
      input = h('div', '', box);
      css(input, { position: 'absolute', left: '24px', right: '24px', bottom: '24px', height: '64px', borderRadius: '32px', background: 'var(--bubble)',
        fontSize: '26px', lineHeight: '64px', padding: '0 28px', color: 'var(--fg2)', overflow: 'hidden', whiteSpace: 'nowrap' });
      input.textContent = o.placeholder || '메시지를 입력하세요';
    }
    const msgs = [];
    return {
      el: box, body, input, msgs,
      add(role, html, at, mo = {}) {
        const m = h('div', 'msg msg-' + role, body, html);
        const user = role === 'user';
        css(m, { alignSelf: user ? 'flex-end' : role === 'note' ? 'center' : 'flex-start', maxWidth: (mo.max ?? 80) + '%',
          padding: role === 'note' ? '6px 18px' : '18px 26px', borderRadius: user ? '28px 28px 10px 28px' : '28px 28px 28px 10px',
          background: user ? 'var(--human)' : role === 'note' ? 'transparent' : (mo.bg || 'var(--bubble)'), color: user ? '#fff' : 'var(--fg)',
          fontSize: (mo.size ?? 30) + 'px', lineHeight: 1.45, fontWeight: user ? 600 : 500, letterSpacing: '-0.02em',
          ...(role === 'note' ? { color: 'var(--fg2)', fontSize: '26px', fontWeight: 600 } : {}), ...(mo.style || {}) });
        msgs.push({ m, at, role });
        return m;
      },
      render(t) {
        // 아직 안 나온 말풍선은 공간을 차지하지 않는다(display none). 나온 것은 아래에서 올라온다.
        for (const { m, at } of msgs) {
          if (t < at) { if (m.style.display !== 'none') m.style.display = 'none'; continue; }
          if (m.style.display === 'none') m.style.display = '';
          const p = prog(t, at, 0.45, ease.snap);
          css(m, { opacity: clamp(p * 1.5).toFixed(3), transform: `translateY(${((1 - p) * 30).toFixed(1)}px) scale(${lerp(0.96, 1, p).toFixed(4)})` });
        }
      },
      // 입력창에 글자가 쳐지는 모습(at 부터 dur 동안)
      typing(t, text, at, dur) {
        if (!input) return;
        const p = clamp((t - at) / dur);
        if (t < at) { input.textContent = o.placeholder || '메시지를 입력하세요'; input.style.color = 'var(--fg2)'; return; }
        const n = Math.floor(p * [...text].length);
        input.textContent = [...text].slice(0, n).join('') + (p < 1 ? '|' : '');
        input.style.color = 'var(--fg)';
        if (p >= 1 && t > at + dur + 0.25) { input.textContent = o.placeholder || '메시지를 입력하세요'; input.style.color = 'var(--fg2)'; }
      },
    };
  };

  // ───── 문서(파일) 카드 ─────
  // lines: 문자열 배열. '# 제목' 은 굵게, '- ' 는 목록, '' 는 빈 줄. 한 화면에 12줄 이하로 쓴다.
  K.doc = (parent, o = {}) => {
    const box = h('div', 'a doc', parent);
    const w = o.w ?? 560, hh = o.h ?? 640;
    css(box, { left: (o.x ?? 120) + 'px', top: (o.y ?? 200) + 'px', width: w + 'px', height: hh + 'px', background: o.bg || 'var(--card)',
      borderRadius: '28px', boxShadow: 'var(--shadow-2)', overflow: 'hidden' });
    const tab = h('div', '', box, `<span style="color:var(--fg2);margin-right:12px">${K.icon('file', { size: (o.nameSize ?? 26) * 1.05 })}</span><span style="font-family:var(--mono);font-weight:700">${o.name || '문서.md'}</span>${o.tag ? `<span class="pill" style="margin-left:14px;font-size:26px;background:${o.tagColor || 'var(--agent-soft)'};color:${o.tagText || 'var(--agent-text)'}">${o.tag}</span>` : ''}`);
    css(tab, { padding: '24px 30px', fontSize: (o.nameSize ?? 26) + 'px', borderBottom: '2px solid var(--line)', color: 'var(--fg)', whiteSpace: 'nowrap' });
    const body = h('div', '', box);
    css(body, { padding: '24px 30px', fontSize: (o.size ?? 30) + 'px', lineHeight: 1.6, color: 'var(--fg2)' });
    const rows = (o.lines || []).map(L => {
      const r = h('div', '', body);
      if (L.startsWith('# ')) { r.textContent = L.slice(2); css(r, { fontWeight: 800, color: 'var(--fg)', fontSize: '1.08em', marginTop: '6px' }); }
      else if (L.startsWith('- ')) { r.innerHTML = `<span style="display:inline-block;width:0.3em;height:0.3em;border-radius:50%;background:var(--fg3);margin:0 0.55em 0.18em 0.1em;vertical-align:middle"></span>${L.slice(2)}`; }
      else if (L === '') { r.innerHTML = '&nbsp;'; css(r, { height: '10px', overflow: 'hidden' }); }
      else r.innerHTML = L;
      return r;
    });
    return {
      el: box, body, rows,
      render(t, start, r = {}) {
        const p = K.rise(box, t, start, { y: r.y ?? 60, dur: 0.6, blur: 0, from: 0.97 });
        rows.forEach((row, i) => css(row, { opacity: prog(t, start + 0.25 + i * (r.each ?? 0.06), 0.35).toFixed(3) }));
        return p;
      },
    };
  };

  // ───── 체크 목록 ─────
  // 둥근 네모 칸이 채워지며 흰 체크가 그어진다. color 기본은 사람 색(기준을 확인하는 목록이 많다)
  // align: 'top'(기본, 여러 줄 글에 맞춤) | 'center'(키 칩처럼 키가 큰 요소를 넣은 한 줄 항목. 체크 칸을 행 가운데에 맞춘다)
  K.checks = (parent, items, o = {}) => {
    const wrap = h('div', 'a', parent);
    css(wrap, { left: (o.x ?? 120) + 'px', top: (o.y ?? 400) + 'px', width: (o.w ?? 800) + 'px' });
    const size = o.size ?? 38;
    const col = o.color || 'var(--human)';
    const rows = items.map(txt => {
      const r = h('div', '', wrap);
      const mid = o.align === 'center';
      css(r, { display: 'flex', alignItems: mid ? 'center' : 'flex-start', gap: size * 0.6 + 'px', marginBottom: (o.gap ?? 26) + 'px', fontSize: size + 'px', fontWeight: o.weight ?? 650, letterSpacing: '-0.03em', lineHeight: 1.35 });
      const box = h('div', '', r);
      css(box, { flex: 'none', width: size * 1.1 + 'px', height: size * 1.1 + 'px', marginTop: mid ? 0 : size * 0.1 + 'px', borderRadius: size * 0.3 + 'px', border: `${Math.max(3, size * 0.08)}px solid var(--fg3)`, position: 'relative', boxSizing: 'border-box' });
      const fill = h('div', '', box);
      css(fill, { position: 'absolute', inset: `-${Math.max(3, size * 0.08)}px`, borderRadius: size * 0.3 + 'px', background: col, transform: 'scale(0)' });
      const tick = s('svg', { viewBox: '0 0 24 24', width: size * 0.82, height: size * 0.82 }, box);
      css(tick, { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)' });
      const pth = s('path', { d: 'M5 12.5 L10 17 L19 7', fill: 'none', stroke: '#fff', 'stroke-width': 3.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tick);
      pth.style.strokeDasharray = 24; pth.style.strokeDashoffset = 24;
      const tx = h('div', '', r, txt);
      return { r, box, fill, pth, tx };
    });
    return {
      el: wrap, rows,
      // start: 항목별 시작 시각 배열 또는 (start, each)
      render(t, start, each = 0.22) {
        rows.forEach((row, i) => {
          const st = Array.isArray(start) ? start[i] : start + i * each;
          K.rise(row.r, t, st, { y: 24, dur: 0.5, blur: 4 });
          const f = t < st + 0.2 ? 0 : spring(t, st + 0.2, 2.8, 0.55);
          row.fill.style.transform = `scale(${f.toFixed(4)})`;
          row.pth.style.strokeDashoffset = (24 * (1 - prog(t, st + 0.32, 0.32, ease.outCubic))).toFixed(2);
        });
      },
    };
  };

  // ───── 칩·카드 ─────
  // dot: 'human' | 'agent' | 'ok' | 'warn' 이면 글자 앞에 작은 표식을 단다
  K.chip = (parent, html, o = {}) => {
    const el = h('div', 'a pill', parent, (o.dot ? K.mark(o.dot, (o.size ?? 26) * 0.7) : '') + html);
    css(el, { left: (o.x ?? 0) + 'px', top: (o.y ?? 0) + 'px', fontSize: (o.size ?? 26) + 'px', background: o.bg || 'var(--card)', color: o.color || 'var(--fg)',
      border: o.border || 'none', boxShadow: o.shadow === false ? 'none' : 'var(--shadow-1)', whiteSpace: 'nowrap', ...(o.style || {}) });
    return el;
  };
  // 채운 카드. shadow: 0(없음) | 1(기본) | 2(띄움) | 3(이미지급). r: 모서리
  K.card = (parent, o = {}) => {
    const el = h('div', 'a card', parent, o.html || '');
    css(el, { left: (o.x ?? 120) + 'px', top: (o.y ?? 300) + 'px', width: (o.w ?? 480) + 'px', height: o.h ? o.h + 'px' : 'auto',
      padding: (o.pad ?? 40) + 'px', boxSizing: 'border-box', background: o.bg || 'var(--card)',
      ...(o.r != null ? { borderRadius: o.r + 'px' } : {}),
      ...(o.shadow != null ? { boxShadow: o.shadow ? `var(--shadow-${o.shadow})` : 'none' } : {}),
      ...(o.style || {}) });
    return el;
  };

  // ───── 사진·이미지 ─────
  // r: 둥근 모서리(px 또는 '48px 0 0 48px' 같은 문자열). shadow: true 면 이미지용 그림자.
  // scrim: 글자를 올릴 쪽의 가림막 { side: 'left'|'right'|'top'|'bottom', color: 'rgba(247,245,240,.94)', size: 0.55 }
  K.photo = (parent, src, o = {}) => {
    const box = h('div', 'a photo', parent);
    const rad = typeof o.r === 'string' ? o.r : (o.r ?? 0) + 'px';
    css(box, { left: (o.x ?? 0) + 'px', top: (o.y ?? 0) + 'px', width: (o.w ?? 1920) + 'px', height: (o.h ?? 1080) + 'px', overflow: 'hidden', borderRadius: rad,
      boxShadow: o.shadow ? (o.shadow === true ? 'var(--shadow-3)' : o.shadow) : 'none', background: o.bg || 'transparent' });
    const im = DECK.img(src);
    box.appendChild(im);
    css(im, { width: '100%', height: '100%', objectFit: o.fit || 'cover', objectPosition: o.pos || '50% 50%', display: 'block', transformOrigin: o.origin || '50% 50%' });
    let scrim = null;
    if (o.scrim) {
      const sc = o.scrim === true ? {} : o.scrim;
      const side = sc.side || 'left', col = sc.color || 'rgba(247,245,240,.94)', size = (sc.size ?? 0.55) * 100;
      const dir = { left: 'to right', right: 'to left', top: 'to bottom', bottom: 'to top' }[side];
      scrim = h('div', '', box);
      css(scrim, { position: 'absolute', inset: 0, background: `linear-gradient(${dir}, ${col} 0%, ${col} ${(size * 0.55).toFixed(0)}%, transparent ${size.toFixed(0)}%)` });
    }
    const rnum = typeof o.r === 'number' ? o.r : 0;
    return {
      el: box, im, scrim,
      // dir: 드러나는 방향, zoom: 시작 확대율, settle: 확대가 1로 돌아오는 시간, drift: 그동안 옆으로 이동하는 px(장면 화면)
      render(t, start, r = {}) {
        const p = K.wipe(box, t, start, { dir: r.dir || 'up', dur: r.dur ?? 0.8, r: rnum });
        const q = ease.outCubic(clamp((t - start) / (r.settle ?? 1.8)));
        css(im, { transform: `translateX(${((1 - q) * (r.drift ?? 0)).toFixed(1)}px) scale(${lerp(r.zoom ?? 1.1, 1, q).toFixed(4)})` });
        return p;
      },
    };
  };

  // ───── 앱 창 ─────
  // 실제 화면을 담는 창 틀. src 를 주면 캡처 이미지를 창 안에 넣는다. dot: true 면 제목줄 오른쪽에 주황 점(에이전트가 일하는 중)
  K.window = (parent, o = {}) => {
    const box = h('div', 'a win', parent);
    const w = o.w ?? 1000, hh = o.h ?? 640, bar = o.bar ?? 56;
    css(box, { left: (o.x ?? 120) + 'px', top: (o.y ?? 200) + 'px', width: w + 'px', height: hh + 'px', background: o.bg || 'var(--card)',
      borderRadius: (o.r ?? 26) + 'px', boxShadow: o.shadow === false ? 'none' : 'var(--shadow-2)', overflow: 'hidden' });
    const top = h('div', '', box);
    css(top, { position: 'absolute', left: 0, right: 0, top: 0, height: bar + 'px', display: 'flex', alignItems: 'center', gap: '10px', padding: '0 22px',
      background: o.barBg || 'transparent', borderBottom: '2px solid var(--line)', boxSizing: 'border-box' });
    for (let i = 0; i < 3; i++) { const d = h('span', '', top); css(d, { width: '14px', height: '14px', borderRadius: '50%', background: 'var(--fg3)', opacity: 0.55 }); }
    const ttl = h('span', '', top, o.title || '');
    css(ttl, { marginLeft: '14px', fontSize: (o.titleSize ?? 26) + 'px', fontWeight: 650, color: 'var(--fg2)', letterSpacing: '-0.01em', whiteSpace: 'nowrap' });
    let dot = null;
    if (o.dot) { dot = h('span', '', top); css(dot, { marginLeft: 'auto', width: '16px', height: '16px', borderRadius: '50%', background: 'var(--agent)' }); }
    const body = h('div', '', box);
    css(body, { position: 'absolute', left: 0, right: 0, top: bar + 'px', bottom: 0, overflow: 'hidden' });
    let im = null;
    if (o.src) {
      im = DECK.img(o.src);
      body.appendChild(im);
      css(im, { width: '100%', height: '100%', objectFit: o.fit || 'cover', objectPosition: o.pos || '50% 0%', display: 'block' });
    }
    return {
      el: box, top, body, im, dot,
      render(t, start, r = {}) { return K.rise(box, t, start, { y: r.y ?? 50, dur: 0.6, blur: 0, from: r.from ?? 0.97 }); },
      // 일하는 중: 주황 점 둘레의 고리가 커졌다 작아진다
      busy(t, on) { if (dot) dot.style.boxShadow = on ? `0 0 0 ${(4 + 4 * Math.sin(t * 5)).toFixed(1)}px rgba(242,92,42,.22)` : 'none'; },
    };
  };

  // ───── 이야기 장면(scene 배치) ─────
  // 이미지 한 장이 화면의 60% 이상, 나머지에 짧은 문장. side: 'right'(이미지가 오른쪽 가장자리까지) | 'left' | 'full'(전면, 글자 쪽에 가림막)
  // ratio: 이미지 판의 가로 비율(기본 0.62). head: 문장(html), sub: 보조 문장. 반환 { photo, head, sub, render }
  // 전면(full)일 때 textSide: 글자 열 'left'|'right', scrimSide: 가림막 방향(기본 textSide. 이미지 위쪽이 비었으면 'top'), scrimColor: 바탕색에 맞춘 rgba
  K.scene = (parent, o = {}) => {
    const side = o.side || 'right', ratio = o.ratio ?? 0.62, R = o.r ?? 48;
    let photo, tx, tw;
    if (side === 'full') {
      photo = K.photo(parent, o.src, { x: 0, y: 0, w: 1920, h: 1080, pos: o.pos, scrim: { side: o.scrimSide || o.textSide || 'left', color: o.scrimColor || 'rgba(247,245,240,.95)', size: o.scrimSize ?? 0.6 } });
      tx = o.textSide === 'right' ? 1100 : 120; tw = o.textW ?? 760;
    } else {
      const pw = Math.round(1920 * ratio);
      const px = side === 'right' ? 1920 - pw : 0;
      photo = K.photo(parent, o.src, { x: px, y: 0, w: pw, h: 1080, pos: o.pos, r: side === 'right' ? `${R}px 0 0 ${R}px` : `0 ${R}px ${R}px 0` });
      tx = side === 'right' ? 120 : pw + 100; tw = o.textW ?? (1920 - pw - 220);
    }
    const ty = o.y ?? 400;
    const head = K.headline(parent, o.head || '', { x: tx, y: ty, w: tw, size: o.headSize ?? 72, lh: 1.2 });
    const sub = o.sub ? K.para(parent, o.sub, { x: tx + 2, y: ty + (o.subGap ?? Math.round((o.headSize ?? 72) * 1.25 * (o.headLines ?? 2) + 40)), w: tw, cls: 'body', size: o.subSize ?? 36 }) : null;
    return {
      photo, head, sub,
      render(t, start = 0) {
        photo.render(t, start, { dir: side === 'right' ? 'right' : side === 'left' ? 'left' : 'up', dur: 0.9, zoom: o.zoom ?? 1.08, settle: 2.4, drift: o.drift ?? 0 });
        head.render(t, start + 0.55);
        if (sub) sub.render(t, start + 0.95);
      },
    };
  };

  // ───── 스티커 표지 ─────
  // 이미지 위에 붙이는 작은 표지(파일 이름, 한 단어). 한 화면에 하나까지. rot: 기울기(도)
  K.sticker = (parent, html, o = {}) => {
    const el = h('div', 'a pill', parent, (o.icon ? K.icon(o.icon, { size: (o.size ?? 28) * 1.05 }) + ' ' : '') + html);
    css(el, { left: (o.x ?? 0) + 'px', top: (o.y ?? 0) + 'px', fontSize: (o.size ?? 28) + 'px', background: o.bg || 'var(--card)', color: o.color || 'var(--fg)',
      boxShadow: 'var(--shadow-2)', whiteSpace: 'nowrap', padding: '.42em .95em', transformOrigin: '50% 50%', ...(o.style || {}) });
    const base = `rotate(${o.rot ?? -3}deg)`;
    el.style.transform = base + ' scale(0)';
    return { el, render(t, start) { return K.pop(el, t, start, { base, f: 2.4, z: 0.5 }); } };
  };

  // ───── 실습 표지 ─────
  // 실습 슬라이드(바탕 mint)의 왼쪽 위에 같은 모양으로 둔다. no: 실습 번호, label: 실습 이름
  K.practice = (parent, o = {}) => {
    const el = h('div', 'a', parent, `<span style="display:inline-flex;align-items:center;gap:12px;background:var(--practice, #0F7A5A);color:#fff;border-radius:999px;padding:10px 24px 10px 20px;font-weight:800">${K.icon('keyboard', { size: 32, color: '#fff' })}실습${o.no != null ? ' ' + o.no : ''}</span>${o.label ? `<span style="margin-left:18px;font-weight:700;color:var(--fg)">${o.label}</span>` : ''}`);
    css(el, { left: (o.x ?? 120) + 'px', top: (o.y ?? 72) + 'px', fontSize: (o.size ?? 28) + 'px', letterSpacing: '-0.02em', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center' });
    return { el, render(t, start = 0.05) { return K.rise(el, t, start, { y: 0, x: -24, dur: 0.5, blur: 0 }); } };
  };

  // ───── 큰 숫자 ─────
  // 칸 너비를 최종 값으로 고정한 카운트업. unit: 숫자 뒤의 작은 단위(%, 배, 명 …)
  K.bignum = (parent, o = {}) => {
    const size = o.size ?? 300;
    const fmt = v => count(v, o.to, { decimals: o.decimals || 0, comma: o.comma ?? true, from: o.from || 0 });
    const unit = o.unit ? `<span style="font-size:${o.unitSize ?? Math.round(size * 0.36)}px;font-weight:750;letter-spacing:-0.03em;margin-left:0.06em">${o.unit}</span>` : '';
    const wrap = K.text(parent, '', { x: o.x ?? 120, y: o.y ?? 300, size, weight: 800, cls: 'num', lh: 1, ls: -0.05, color: o.color, style: { whiteSpace: 'nowrap' } });
    const ghost = h('span', '', wrap, (o.prefix || '') + fmt(1) + unit);
    ghost.style.visibility = 'hidden';
    const live = h('span', '', wrap);
    css(live, { position: 'absolute', left: 0, top: 0 });
    const numEl = h('span', '', live);
    if (unit) h('span', '', live, unit);
    return {
      el: wrap, num: numEl,
      render(t, start, dur = 1.2) {
        K.rise(wrap, t, start, { y: 30, dur: 0.5, blur: 0 });
        const p = prog(t, start + 0.05, dur, ease.outQuart);
        numEl.textContent = (o.prefix || '') + (Math.abs(o.to) < 10 && !o.decimals ? String(p > 0.05 ? o.to : (o.from ?? 0)) : fmt(p));
        return p;
      },
    };
  };

  // ───── 강조 단계 표준 모양 ─────
  // 둥근 테두리가 대상 둘레에 나타난다(강조 클릭). x,y,w,h 는 대상의 영역, pad 만큼 바깥에 그린다.
  // target: 요소를 주면 setup 시점에 그 요소의 위치를 재서 쓴다(parent 기준 offset 합. 등장 변환과 무관). 어두운 면 위에서는 color: 'var(--mark)'
  K.focus = (parent, o = {}) => {
    const pad = o.pad ?? 14;
    if (o.target) {
      let n = o.target, x = 0, y = 0;
      while (n && n !== parent) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      o = { ...o, x, y, w: o.target.offsetWidth, h: o.target.offsetHeight };
    }
    const el = h('div', 'a', parent);
    css(el, { left: (o.x - pad) + 'px', top: (o.y - pad) + 'px', width: (o.w + pad * 2) + 'px', height: (o.h + pad * 2) + 'px', borderRadius: (o.r ?? 30) + 'px',
      border: `${o.width ?? 5}px solid ${o.color || 'var(--fg)'}`, boxSizing: 'border-box', opacity: 0, pointerEvents: 'none' });
    return {
      el,
      render(t, start) {
        const p = prog(t, start, o.dur ?? 0.45, ease.snap);
        css(el, { opacity: p.toFixed(3), transform: `scale(${lerp(1.05, 1, p).toFixed(4)})` });
        return p;
      },
    };
  };
  // 나머지를 흐리게(강조 클릭). e: 강조 진행도 0→1. 등장 부품이 정한 opacity 에 곱한다(등장 부품 호출 뒤에 부른다)
  K.dim = (els, e, to = 0.28) => {
    for (const el of els) {
      if (!el) continue;
      const n = el.el || el;
      const base = n.style.opacity === '' ? 1 : parseFloat(n.style.opacity);
      n.style.opacity = (base * lerp(1, to, e)).toFixed(3);
    }
  };

  // ───── 막대(가로·세로) ─────
  K.bar = (parent, o = {}) => {
    const el = h('div', 'a', parent);
    css(el, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px', background: o.color || 'var(--agent)', borderRadius: (o.r ?? 14) + 'px',
      transformOrigin: o.vertical ? '50% 100%' : '0 50%', transform: o.vertical ? 'scaleY(0)' : 'scaleX(0)' });
    return {
      el,
      render(t, start, dur = 1.0) {
        const p = prog(t, start, dur, ease.outQuart);
        el.style.transform = o.vertical ? `scaleY(${p.toFixed(4)})` : `scaleX(${p.toFixed(4)})`;
        return p;
      },
    };
  };

  // ───── 장 표지 ─────
  // K.chapter(el, { no, title, q, parts, cur, img, pos })
  //   no: '1장' 같은 장 번호 글자, title: 장 제목(<br> 가능), q: 이 장에서 답할 질문, parts: 강의의 장 이름 배열, cur: 지금 장의 순번(0부터)
  //   img: 장 일러스트(assets/gen/…). 주면 오른쪽 가장자리까지 닿는 둥근 판에 넣고 글자는 왼쪽 열에 둔다. pos: 이미지 object-position
  // 바탕은 슬라이드 theme(홀수 장 sky, 짝수 장 peach). 모든 장 표지는 이 부품을 같은 인자로 쓴다.
  K.chapter = (parent, o = {}) => {
    const hasImg = !!o.img;
    const colW = hasImg ? 820 : 1680;
    let photo = null;
    if (hasImg) photo = K.photo(parent, o.img, { x: 1000, y: 0, w: 920, h: 1080, pos: o.pos, r: '56px 0 0 56px' });
    const no = K.text(parent, o.no || '', { x: 120, y: 200, size: 32, weight: 800, cls: 'pill', style: { background: 'var(--card)', boxShadow: 'var(--shadow-1)', color: 'var(--fg)', padding: '12px 28px' } });
    const tt = K.headline(parent, o.title || '', { x: 120, y: o.titleY ?? 300, w: colW, size: o.size ?? (hasImg ? 120 : 150), lh: 1.12 });
    const q = o.q ? K.text(parent, o.q, { x: 122, y: o.qY ?? (hasImg ? 640 : 680), w: hasImg ? 800 : 1400, size: 40, weight: 600, style: { color: 'var(--fg2)', letterSpacing: '-0.03em', lineHeight: 1.45 } }) : null;
    // 진행 표시: 장 번호 원이 나란히 놓이고 지금 장만 채워진다(이미지가 없으면 장 이름도 함께)
    const parts = o.parts || [];
    const row = h('div', 'a', parent);
    css(row, { left: '120px', top: '900px', display: 'flex', gap: hasImg ? '14px' : '22px', alignItems: 'center' });
    const cells = parts.map((p, i) => {
      const on = i === o.cur;
      const c = h('div', '', row, hasImg ? `${i + 1}` : `<span class="num" style="font-weight:800;margin-right:10px">${i + 1}</span>${p}`);
      css(c, hasImg
        ? { width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '26px', fontWeight: 800,
            background: on ? 'var(--fg)' : 'transparent', color: on ? 'var(--card)' : 'var(--fg2)', border: on ? 'none' : '2px solid var(--line)', boxSizing: 'border-box' }
        : { padding: '12px 22px', borderRadius: '999px', fontSize: '26px', fontWeight: on ? 800 : 600, whiteSpace: 'nowrap',
            background: on ? 'var(--fg)' : 'transparent', color: on ? 'var(--card)' : 'var(--fg2)', border: on ? 'none' : '2px solid var(--line)' });
      return c;
    });
    return {
      no, tt, q, cells, photo,
      render(t) {
        if (photo) photo.render(t, 0, { dir: 'right', dur: 0.9, zoom: 1.08, settle: 2.4 });
        K.pop(no, t, 0.25);
        tt.render(t, 0.35);
        if (q) K.rise(q, t, 0.95, { y: 24 });
        cells.forEach((c, i) => K.rise(c, t, 0.75 + i * 0.05, { y: 16, blur: 0 }));
      },
    };
  };

  // ───── 코드·터미널 카드 ─────
  // lines: 문자열 배열. 한 화면에 12줄 이하로 쓴다.
  //   '$ 명령'  사람이 친 셸 명령(타자 효과, $ 는 사람 색)
  //   '> 요청'  클로드 코드 입력창에 사람이 친 요청(타자 효과, > 는 사람 색)
  //   '● 동작'  에이전트의 동작(● 는 에이전트 색)
  //   '# 주석'  흐린 줄,  '✓ …' / '✗ …'  통과·실패 줄(표식만 색), 그 밖은 출력
  //   실제 클로드 코드 화면을 옮길 때: '❯ 요청'(타자 효과, ❯ 는 사람 색), '⏺ 동작'(⏺ 는 에이전트 색), '⎿ …'(앞 공백 포함, 흐린 줄)
  //   객체 줄 { t: '글자', dim, bold, color, type }: 예시 문장처럼 흐리게 둘 줄, 굵게 둘 줄. { rule: true }: 가로줄
  // light: true 면 밝은 판(흰 카드)으로 그린다
  // 옵션: h: 'auto'(카드 높이를 내용에 맞춤) · ligatures: true(합자 켬. 기본은 끔. 실제 터미널처럼 ===, &&, -> 를 글자 그대로 보인다)
  //       blank: 0.5(빈 줄 '' 높이를 한 줄 높이의 비율로 줄임. 줄이 많은 실제 화면을 한 카드에 넣을 때)
  // 한 줄 글자 수: JetBrains Mono 글자 폭은 약 0.6em 이므로 한 줄에 (w - 64) / (size × 0.6) 자가 들어간다(30px·폭 1040 → 약 54자, 한글은 2자로 센다).
  //   넘는 줄은 실제 터미널처럼 직접 끊고 다음 줄을 공백 여섯 칸 들여 쓴다. 자동 줄바꿈은 단어 가운데를 자르므로 기대지 않는다.
  K.code = (parent, o = {}) => {
    const box = h('div', 'a code', parent);
    const w = o.w ?? 900, hh = o.h ?? 560;
    const auto = hh === 'auto';
    const L = !!o.light;
    const C = L ? { bg: 'var(--card)', fg: 'var(--fg)', dim: 'var(--fg2)', hu: 'var(--human-text)', ag: 'var(--agent)', ok: 'var(--ok-text)', warn: 'var(--warn-text)', dot: 'var(--fg3)', line: 'var(--line)' }
      : { bg: 'var(--code-bg, #171B24)', fg: 'var(--code-fg, #E9EBF0)', dim: 'var(--code-dim, #8E96A6)', hu: 'var(--code-human, #93ABFF)', ag: 'var(--code-agent, #FF9068)', ok: '#4FD39A', warn: '#FF7A8A', dot: 'var(--code-dot, rgba(255,255,255,.22))', line: 'rgba(255,255,255,.08)' };
    css(box, { left: (o.x ?? 120) + 'px', top: (o.y ?? 240) + 'px', width: w + 'px', height: auto ? 'auto' : hh + 'px', background: o.bg || C.bg,
      color: o.color || C.fg, borderRadius: '28px', boxShadow: 'var(--shadow-2)', overflow: 'hidden' });
    const bar = h('div', '', box);
    css(bar, { height: '58px', display: 'flex', alignItems: 'center', gap: '10px', padding: '0 26px', borderBottom: `2px solid ${C.line}` });
    for (let i = 0; i < 3; i++) { const d = h('span', '', bar); css(d, { width: '14px', height: '14px', borderRadius: '50%', background: C.dot }); }
    const ttl = h('span', '', bar, o.title || '');
    css(ttl, { marginLeft: '14px', fontSize: '26px', fontWeight: 600, fontFamily: 'var(--mono)', color: C.dim });
    const body = h('div', 'mono', box);
    css(body, { padding: '26px 32px', fontSize: (o.size ?? 32) + 'px', lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontVariantLigatures: o.ligatures ? 'normal' : 'none' });
    const rows = (o.lines || []).map(item => {
      const r = h('div', '', body);
      if (item && item.rule) { css(r, { height: '2px', background: C.line, margin: '14px 0', borderRadius: '1px' }); return { r, sp: null, txt: '', cmd: false }; }
      const obj = typeof item === 'object' && item ? item : null;
      const Ln = obj ? String(obj.t ?? '') : item;
      const cmd = obj ? !!obj.type : (Ln.startsWith('$ ') || Ln.startsWith('> ') || Ln.startsWith('❯ '));
      const act = !obj && (Ln.startsWith('● ') || Ln.startsWith('⏺ '));
      const cm = !obj && Ln.startsWith('# ');
      const sub = !obj && /^\s*⎿/.test(Ln);
      const mk = obj ? null : Ln.startsWith('✓') ? 'ok' : Ln.startsWith('✗') ? 'warn' : null;
      const pfx = !obj && (cmd || act);
      const txt = pfx ? Ln.slice(2) : mk ? Ln.slice(1) : Ln;
      let pre = null;
      if (pfx && cmd) { pre = h('span', '', r, Ln[0] + ' '); css(pre, { color: C.hu, fontWeight: 700 }); }
      if (act) { pre = h('span', '', r, Ln[0] + ' '); css(pre, { color: C.ag }); }
      if (mk) { pre = h('span', '', r, Ln[0]); css(pre, { color: C[mk], fontWeight: 700 }); }
      const sp = h('span', '', r);
      sp.textContent = txt;
      if (cm || sub || (obj && obj.dim)) css(sp, { color: C.dim });
      if (obj && obj.color) css(sp, { color: obj.color });
      if ((obj && obj.bold) || (!obj && (Ln.startsWith('> ') || Ln.startsWith('❯ ')))) css(sp, { fontWeight: obj && obj.bold ? 700 : 600 });
      if (Ln === '') { r.innerHTML = '&nbsp;'; if (o.blank != null) css(r, { height: ((o.size ?? 32) * 1.6 * o.blank).toFixed(1) + 'px', overflow: 'hidden' }); }
      return { r, sp, txt, cmd };
    });
    return {
      el: box, body, rows,
      // 명령·요청 줄은 글자가 쳐지고, 나머지 줄은 한 줄씩 나타난다
      render(t, start, r = {}) {
        const p = K.rise(box, t, start, { y: r.y ?? 50, dur: 0.55, blur: 0, from: 0.98 });
        let at = start + 0.35;
        for (const row of rows) {
          if (row.cmd && row.sp) {
            const dur = Math.min(0.9, 0.025 * [...row.txt].length + 0.15);
            const q = clamp((t - at) / dur);
            row.r.style.opacity = t >= at ? 1 : 0;
            row.sp.textContent = q >= 1 ? row.txt : [...row.txt].slice(0, Math.floor(q * [...row.txt].length)).join('');
            at += dur + (r.pause ?? 0.18);
          } else {
            row.r.style.opacity = prog(t, at, 0.25).toFixed(3);
            at += r.each ?? 0.07;
          }
        }
        return p;
      },
    };
  };

  // ───── 키 칩 ─────
  // 키보드 키 모양(아랫면 그림자). html 문자열을 돌려주므로 K.text·K.checks·카드 안에 넣는다.
  // K.keycap('Esc', { size: 38, w, bg, sans, cls }) · 조합키: K.keycap('Ctrl') + K.keyplus() + K.keycap('O')
  K.keycap = (label, o = {}) => {
    const fs = o.size ?? 38, hh = Math.round(fs * 2.1);
    return `<span class="${o.cls || ''}" style="display:inline-flex;align-items:center;justify-content:center;min-width:${o.w ?? hh}px;height:${hh}px;padding:0 ${Math.round(fs * 0.55)}px;box-sizing:border-box;` +
      `border-radius:${Math.round(fs * 0.42)}px;background:${o.bg || 'var(--card)'};box-shadow:inset 0 -${Math.max(4, Math.round(fs * 0.14))}px 0 rgba(26,29,36,.13), 0 1px 0 rgba(26,29,36,.08), 0 10px 24px rgba(26,29,36,.10);` +
      `font-family:${o.sans ? 'var(--sans)' : 'var(--mono)'};font-variant-ligatures:none;font-size:${fs}px;font-weight:700;color:var(--fg);letter-spacing:0;white-space:nowrap;line-height:1;vertical-align:middle">${label}</span>`;
  };
  // 조합키 사이의 「+」
  K.keyplus = (size = 38) => `<span style="display:inline-block;margin:0 ${Math.round(size * 0.38)}px;font-size:${size}px;font-weight:700;color:var(--fg2);vertical-align:middle">+</span>`;

  // ───── 터미널 칩 ─────
  // 실제 명령 줄을 흐름·카드 안에 붙이는 어두운 칩. 첫 줄 앞에 에이전트 색 ⏺(prefix 로 바꾸거나 '' 로 뺀다).
  // 둘째 줄부터는 공백으로 시작하지 않으면 공백 여섯 칸을 붙여 실제 터미널처럼 들여 쓴다. 합자는 끈다.
  // K.termChip(el, ['Bash(for f in notes/*.md; do echo "=== $f";', 'cat "$f"; done; …)'], { x, y, size: 28 }) → 요소(K.rise 등으로 등장)
  K.termChip = (parent, lines, o = {}) => {
    const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const arr = Array.isArray(lines) ? lines : [lines];
    const pre = o.prefix ?? '⏺';
    const preCol = pre === '$' || pre === '❯' ? 'var(--code-human, #93ABFF)' : 'var(--code-agent, #FF9068)';
    const html = arr.map((L, i) => i === 0 ? (pre ? `<span style="color:${preCol}">${pre}</span> ` : '') + esc(L) : esc(/^\s/.test(L) ? L : '      ' + L)).join('\n');
    return K.text(parent, html, { x: o.x, y: o.y, cls: 'mono', size: o.size ?? 28,
      style: { background: 'var(--code-bg, #171B24)', color: 'var(--code-fg, #E9EBF0)', borderRadius: '18px', padding: '16px 26px', whiteSpace: 'pre', lineHeight: 1.55, boxShadow: 'var(--shadow-1)', fontVariantLigatures: 'none', ...(o.style || {}) } });
  };

  // ───── 명령 한 줄 ─────
  // 터미널 입력창 모양의 한 줄(타자 효과와 깜빡이지 않는 커서). 표지·장면·실습에서 「이 한 줄을 친다」를 보일 때 쓴다.
  // K.cmd(el, 'claude', { x, y, size, prefix: '$'|'❯', light }) → { el, render(t, start) }
  K.cmd = (parent, text, o = {}) => {
    const L = !!o.light, size = o.size ?? 56;
    const el = h('div', 'a mono', parent);
    css(el, { left: (o.x ?? 120) + 'px', top: (o.y ?? 600) + 'px', fontSize: size + 'px', fontWeight: 600, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', fontVariantLigatures: 'none',
      padding: `${(size * 0.42).toFixed(0)}px ${(size * 0.62).toFixed(0)}px`, borderRadius: (o.r ?? Math.round(size * 0.45)) + 'px',
      background: L ? 'var(--card)' : 'var(--code-bg, #171B24)', color: L ? 'var(--fg)' : 'var(--code-fg, #E9EBF0)', boxShadow: 'var(--shadow-2)' });
    const pre = h('span', '', el, (o.prefix ?? '$') + '\u00a0');
    css(pre, { color: L ? 'var(--human-text)' : 'var(--code-human, #93ABFF)', fontWeight: 700 });
    const sp = h('span', '', el);
    const cur = h('span', '', el);
    css(cur, { display: 'inline-block', width: '0.55em', height: '1.05em', marginLeft: '0.08em', borderRadius: '0.08em', background: L ? 'var(--human)' : 'var(--code-human, #93ABFF)' });
    const ghost = h('span', '', el, text);
    css(ghost, { position: 'absolute', visibility: 'hidden' });
    sp.style.minWidth = 0;
    const chars = [...text];
    return {
      el,
      render(t, start) {
        K.rise(el, t, start, { y: 30, dur: 0.5, blur: 0, from: 0.97 });
        const q = clamp((t - start - 0.35) / Math.min(0.9, 0.06 * chars.length + 0.15));
        sp.textContent = chars.slice(0, Math.floor(q * chars.length)).join('');
        return q;
      },
    };
  };
  // 요소의 위치를 parent 기준으로 잰다(setup 에서). 라벨·칩을 줄 옆에 붙일 때 쓴다. → { x, y, w, h }
  K.pos = (target, parent) => {
    let n = target, x = 0, y = 0;
    while (n && n !== parent) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: target.offsetWidth, h: target.offsetHeight };
  };

  // ───── 영상 슬라이드 ─────
  // K.film({ id, title, chapter, theme, src, first, poster, autoplay, notes })
  //   src   영상 파일(덱 폴더 기준 상대 경로). 예: '../films/ch01/out/ch01.mp4'
  //   first  첫 프레임 이미지(재생 전 화면)
  //   poster 대표 프레임 이미지(검수 촬영·PDF·발표자 화면처럼 영상을 재생하지 않는 곳에 쓴다)
  //   autoplay 기본 true: 슬라이드에 들어오면 바로 재생한다. 덱의 첫 슬라이드처럼 아직 키 입력이 없는 자리는 false 로 두고 한 번 눌러 재생한다.
  // 영상이 끝나면 마지막 프레임에 멈춘다. 영상의 끝을 다음 슬라이드의 바탕색 단색으로 맞추면 끊김 없이 이어진다.
  K.film = (o = {}) => DECK.slide({
    id: o.id, title: o.title || '영상', chapter: o.chapter, theme: o.theme || 'black', layout: 'film', kind: 'film',
    film: { src: o.src, first: o.first || null, poster: o.poster || null },
    steps: o.autoplay === false ? 1 : 0, customExit: true,
    notes: o.notes || '',
    setup(el) {
      const full = { position: 'absolute', left: 0, top: 0, width: '1920px', height: '1080px', objectFit: 'cover', pointerEvents: 'none' };
      const hold = (this.hold = h('div', 'a', el, `<div style="font-size:40px;font-weight:700">영상 파일이 아직 없습니다</div><div class="mono" style="font-size:26px;margin-top:16px;opacity:.7">${o.src || ''}</div>`));
      css(hold, { left: '120px', top: '440px', color: 'var(--fg2)', display: 'none' });
      const still = (this.still = h('img', '', el));
      css(still, { ...full, display: 'none' });
      still.onerror = () => { still.style.display = 'none'; this.noStill = true; };
      if (o.poster || o.first) still.src = o.poster || o.first; else this.noStill = true;
      if (DECK.STILL) return;
      const v = (this.v = h('video', '', el));
      v.preload = 'auto'; v.playsInline = true;
      if (o.first) v.poster = o.first;
      css(v, full);
      v.onerror = () => { this.broken = true; };
      v.src = o.src;
      const hint = (this.hint = h('div', 'a', el, '브라우저가 자동 재생을 허용하지 않았습니다. R 키를 누르면 재생합니다'));
      css(hint, { left: '120px', bottom: '60px', fontSize: '26px', fontWeight: 600, color: '#fff', background: 'rgba(0,0,0,.55)', padding: '10px 18px', borderRadius: '10px', display: 'none' });
      this.started = false; this.blocked = false;
    },
    play() {
      const v = this.v;
      if (!v || this.broken) return;
      this.started = true; this.blocked = false;
      v.currentTime = 0;
      const p = v.play();
      if (p && p.catch) p.catch(() => { this.started = false; this.blocked = true; });
    },
    enter(el, { back }) {
      const v = this.v;
      if (!v) return;
      v.pause();
      if (back) { this.started = true; try { v.currentTime = Math.max(0, (v.duration || 0) - 0.05); } catch (e) {} return; }
      this.started = false; this.blocked = false;
      try { v.currentTime = 0; } catch (e) {}
      if (o.autoplay !== false) this.play();
    },
    leave() { if (this.v) this.v.pause(); },
    dispose() { if (this.v) { this.v.pause(); this.v.removeAttribute('src'); this.v.load(); this.v = null; } },
    render(t, S) {
      if (DECK.STILL || !this.v) {
        this.still.style.display = this.noStill ? 'none' : '';
        this.hold.style.display = this.noStill ? '' : 'none';
        return;
      }
      this.hold.style.display = this.broken ? '' : 'none';
      this.v.style.display = this.broken ? 'none' : '';
      this.hint.style.display = this.blocked ? '' : 'none';
      if (o.autoplay === false && !this.started && S(1) >= 0 && S(1) < 5) this.play();
    },
  });
})();
