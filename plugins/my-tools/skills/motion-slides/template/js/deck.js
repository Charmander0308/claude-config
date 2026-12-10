/* 모션 슬라이드 런타임 — showreel 엔진의 규칙을 발표용으로 옮겼다. 이 파일은 고치지 않는다(필요한 기능은 보고한다).
 *
 * 규칙
 *   - 화면은 시간의 순수 함수다. render(t, S, ctx) 의 결과는 t 와 S(1) 에만 달려야 한다.
 *   - Math.random·Date.now·performance.now·setTimeout·requestAnimationFrame·CSS transition/animation 을 쓰지 않는다.
 *     무작위는 rand(i, salt), 흔들림은 noise(t, seed).
 *   - DOM 은 setup 에서 만들고 render 에서는 스타일만 바꾼다.
 *   그래서 검수 도구가 아무 슬라이드·아무 시각으로 바로 이동해 같은 화면을 찍을 수 있다.
 *
 * 클릭 규칙
 *   - 슬라이드에 들어오면 모든 본문 요소가 클릭 없이 재생된다(steps: 0).
 *   - 강조가 필요한 슬라이드만 steps: 1 을 쓴다. 1단계는 이미 보인 내용을 강조하는 데만 쓴다.
 *   - steps 가 2 이상이면 오류를 내고 1로 줄인다.
 *
 * 슬라이드 정의
 *   DECK.slide({
 *     id, title, chapter, layout, theme,   // theme 은 js/theme.js 에 등록한 바탕 이름
 *     steps: 0 | 1,
 *     notes: '발표자 노트',
 *     setup(el) { ... },             // el = 1920×1080 section. 다시 불려도 같은 화면을 만들어야 한다(화면에서 멀어지면 내렸다가 다시 올린다)
 *     render(t, S, ctx) { ... },     // t = 들어온 뒤 초, S(1) = 강조 단계를 연 뒤 초(아직이면 -1e9), ctx = { T, out, final, step, from }
 *     enter(el, { back, from })      // 선택: 영상 재생처럼 시간 함수로 만들 수 없는 일. from = 직전 슬라이드 id
 *     leave(el) / dispose(el)        // 선택: 떠날 때 / 화면에서 내릴 때(WebGL 컨텍스트·영상 해제)
 *   })
 *
 * 250장 규모를 위해 슬라이드는 필요할 때만 올린다(현재·앞뒤 몇 장). 멀어진 슬라이드는 dispose 뒤 DOM 에서 지운다.
 *
 * 조작: → ↓ Space PageDown 클릭 = 다음, ← ↑ PageUp = 이전, Home/End, 숫자+Enter = 이동,
 *       G = 목차, P = 발표자 화면, F = 전체 화면, B = 화면 가리기, R = 다시 재생, H = 도움말
 * 검수: ?render=1&s=12&step=1&t=1.2  또는 await window.__show(index, step, t, ts)
 *       ts 를 주면 강조 클릭 뒤 ts 초의 화면을 그린다(주지 않으면 t 와 같다). 예: __show(i, 1, 30, 0.3) = 본문이 자리 잡은 뒤 강조 0.3초
 */
(function () {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const map = (x, a, b, c, d, e) => lerp(c, d, (e || (p => p))(clamp((x - a) / (b - a))));

  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = t => ((ax * t + bx) * t + cx) * t;
    const sy = t => ((ay * t + by) * t + cy) * t;
    const dx = t => (3 * ax * t + 2 * bx) * t + cx;
    return p => {
      if (p <= 0) return 0;
      if (p >= 1) return 1;
      let t = p;
      for (let i = 0; i < 8; i++) {
        const e = sx(t) - p;
        if (Math.abs(e) < 1e-6) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      return sy(clamp(t));
    };
  }
  const ease = {
    linear: p => p,
    inQuad: p => p * p,
    outQuad: p => 1 - (1 - p) * (1 - p),
    inOutQuad: p => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2),
    inCubic: p => p * p * p,
    outCubic: p => 1 - Math.pow(1 - p, 3),
    inOutCubic: p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    outQuart: p => 1 - Math.pow(1 - p, 4),
    inOutQuart: p => (p < 0.5 ? 8 * p ** 4 : 1 - Math.pow(-2 * p + 2, 4) / 2),
    outQuint: p => 1 - Math.pow(1 - p, 5),
    inExpo: p => (p <= 0 ? 0 : Math.pow(2, 10 * p - 10)),
    outExpo: p => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p)),
    outBack: (p, s = 1.70158) => 1 + (s + 1) * Math.pow(p - 1, 3) + s * Math.pow(p - 1, 2),
    inOutSine: p => -(Math.cos(Math.PI * p) - 1) / 2,
    snap: bezier(0.16, 1, 0.3, 1),
    swift: bezier(0.83, 0, 0.17, 1),
    exit: bezier(0.7, 0, 0.84, 0),
    pop: bezier(0.34, 1.56, 0.64, 1),
  };
  const prog = (t, start, dur, e = ease.snap) => e(clamp((t - start) / Math.max(1e-6, dur)));
  const win = (t, a, b, inDur = 0.4, outDur = 0.3, ei = ease.snap, eo = ease.exit) =>
    Math.min(prog(t, a, inDur, ei), 1 - prog(t, b - outDur, outDur, eo));
  function kf(t, frames) {
    if (t <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) {
      const [t1, v1, e] = frames[i];
      const [t0, v0] = frames[i - 1];
      if (t <= t1) return lerp(v0, v1, (e || ease.inOutCubic)(clamp((t - t0) / Math.max(1e-6, t1 - t0))));
    }
    return frames[frames.length - 1][1];
  }
  function spring(t, t0 = 0, f = 2.2, z = 0.42) {
    const dt = t - t0;
    if (dt <= 0) return 0;
    const w = 2 * Math.PI * f, wd = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * dt) * (Math.cos(wd * dt) + ((z * w) / wd) * Math.sin(wd * dt));
  }
  const rand = (i, salt = 0) => { const x = Math.sin(i * 12.9898 + salt * 78.233 + 0.1) * 43758.5453; return x - Math.floor(x); };
  const noise = (t, seed = 0) => Math.sin(t * 1.31 + seed * 12.9) * 0.5 + Math.sin(t * 2.17 + seed * 7.3) * 0.3 + Math.sin(t * 3.73 + seed * 3.1) * 0.2;

  function split(el, mode = 'char', opts = {}) {
    const text = el.textContent;
    el.textContent = '';
    const units = [];
    const add = (str, isSpace) => {
      if (isSpace) { el.appendChild(document.createTextNode(str)); return; }
      let host = el;
      if (opts.mask) {
        host = document.createElement('span');
        host.className = 'mask';
        host.style.cssText = 'display:inline-block;overflow:hidden;vertical-align:top;padding:.12em .04em .18em;margin:-.12em -.04em -.18em';
        el.appendChild(host);
      }
      const s = document.createElement('span');
      s.className = mode === 'word' ? 'w' : 'ch';
      s.style.display = 'inline-block';
      s.style.whiteSpace = 'pre';
      s.textContent = str;
      host.appendChild(s);
      units.push(s);
    };
    if (mode === 'word') {
      for (const part of text.split(/(\s+)/)) if (part) add(part, /^\s+$/.test(part));
    } else {
      const seg = new Intl.Segmenter('ko', { granularity: 'grapheme' });
      for (const { segment } of seg.segment(text)) add(segment, segment === ' ');
    }
    return units;
  }
  const stagger = (t, start, each, dur, i, e = ease.snap) => prog(t, start + i * each, dur, e);
  function inout(el, t, a, b, o = {}) {
    const pi = prog(t, a, o.inDur ?? 0.45, ease.snap);
    const po = b == null ? 0 : prog(t, b - (o.outDur ?? 0.4), o.outDur ?? 0.4, ease.exit);
    const v = Math.min(pi, 1 - po);
    if (v <= 0.001) { if (el.style.opacity !== '0') el.style.opacity = '0'; return 0; }
    const y = (1 - pi) * (o.rise ?? 60) - po * (o.lift ?? 140);
    const x = (1 - pi) * (o.x ?? 0) + po * (o.dx ?? 0);
    const s = lerp(o.from ?? 1.06, 1, pi) * lerp(1, o.to ?? 0.9, po);
    const bl = (1 - pi) * (o.blur ?? 12) + po * (o.blur ?? 12) * 0.8;
    el.style.opacity = v.toFixed(3);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(4)})`;
    el.style.filter = bl > 0.3 ? `blur(${bl.toFixed(1)}px)` : 'none';
    return v;
  }
  const count = (p, to, { decimals = 0, comma = true, from = 0 } = {}) => {
    const v = lerp(from, to, clamp(p));
    return comma ? v.toLocaleString('ko-KR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : v.toFixed(decimals);
  };
  const GLY = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@/<>=+*';
  function scramble(final, p, t, seed = 1) {
    const a = [...final];
    const f = Math.floor(t * 30);
    return a.map((ch, i) => {
      if (ch === ' ' || ch === '\n' || p >= 1 || p >= (i / a.length) * 0.75 + 0.25) return ch;
      const r = rand(i * 977 + f * 131, seed);
      if (/[가-힣]/.test(ch)) return String.fromCharCode(0xac00 + Math.floor(r * 11172));
      return GLY[Math.floor(r * GLY.length)];
    }).join('');
  }
  function shake(t, hits, freq = 75) {
    let x = 0, y = 0, r = 0;
    for (const [t0, amp = 12, d = 0.45] of hits) {
      const dt = t - t0;
      if (dt < 0 || dt > d * 2.5) continue;
      const k = amp * Math.exp(-(dt / d) * 5);
      x += k * Math.sin(dt * freq + t0 * 3);
      y += k * Math.cos(dt * (freq * 0.87) + t0 * 5);
      r += k * 0.03 * Math.sin(dt * freq * 0.7);
    }
    return { x, y, r };
  }
  const pulse = (t, hits, decay = 0.25) => { let v = 0; for (const h of hits) { const dt = t - h; if (dt >= 0) v = Math.max(v, Math.exp(-dt / decay)); } return v; };
  const css = (el, o) => { for (const k in o) el.style[k] = o[k]; return el; };
  const h = (tag, cls, parent, html) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    if (parent) parent.appendChild(el);
    return el;
  };
  const svgNS = 'http://www.w3.org/2000/svg';
  const s = (tag, attrs, parent) => {
    const el = document.createElementNS(svgNS, tag);
    for (const k in attrs || {}) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  };
  let collect = null;   // setup 이 도는 동안, 그 슬라이드가 기다릴 자산(이미지 디코드)
  function img(src) {
    const im = new Image();
    im.decoding = 'sync';
    const p = new Promise(res => {
      im.onload = () => im.decode().catch(() => null).then(() => res(im));
      im.onerror = () => { console.error('[DECK] 이미지 로드 실패:', src); res(im); };
    });
    if (collect) collect.push(p);
    im.src = src;
    return im;
  }

  // ───────────────────────── 런타임 ─────────────────────────
  const cfg = {
    width: 1920, height: 1080, exit: 0.42, wipe: 0.62,
    maxSteps: 1,          // 슬라이드마다 강조용 클릭 1번까지
    keep: 2,              // 현재 슬라이드 뒤로 미리 올려 둘 장수
    gate: 0.6,            // 이미지가 덜 왔을 때 등장 모션의 시작을 늦추는 최대 시간(초)
    fonts: ['Pretendard', 'Noto Serif KR', 'JetBrains Mono'],
  };
  const slides = [];
  const ids = new Set();
  const THEMES = { paper: '#EFEDE7', white: '#FAFAF7', ink: '#111214', black: '#08090A' };
  let stage, bgA, bgB, layer, hud, cur = 0, step = 0, tEnter = 0, stepT = [], prev = null, prevT = 0, fromId = null;
  let wipeFrom = null, wipeTo = null, wipeT = -1e9, wipeDir = 1;
  let started = false, gating = false, gateT = 0;
  const params = new URLSearchParams(location.search);
  const RENDER = params.has('render');
  const PRESENTER_FRAME = params.has('frame');   // 발표자 화면 안 미리보기(조작 없음)
  const STILL = RENDER || PRESENTER_FRAME || params.has('static');   // 소리·영상 재생 같은 부수 효과를 내지 않는 모드
  let virt = null;   // 검수 모드의 가상 시각 { t }
  const now = () => (virt ? virt.t : performance.now() / 1000);
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('deck-sync') : null;

  function themeOf(i) { return slides[i]?.theme || 'paper'; }
  function bgColor(theme) { return THEMES[theme] || theme; }

  // 슬라이드 정의가 쓰는 이름. setup 에서 this.steps = [...] 처럼 덮어쓰면 강조 단계가 사라지므로 등록 뒤에는 바꾸지 못하게 한다
  const LOCKED = ['id', 'title', 'chapter', 'layout', 'theme', 'steps', 'notes', 'kind', 'film', 'customExit'];
  function lockDef(def) {
    for (const k of LOCKED) {
      const v = def[k];
      Object.defineProperty(def, k, {
        enumerable: true, configurable: false,
        get: () => v,
        set() { throw new Error(`this.${k} 는 슬라이드 정의가 쓰는 이름이다. setup 에서 보관하는 값은 다른 이름으로 둔다(예: this.${k}Els)`); },
      });
    }
  }

  // ───────────── 올리기·내리기 ─────────────
  function mount(sl) {
    if (sl.el) return sl.ready;
    const el = h('section', 'slide theme-' + (sl.theme || 'paper'), layer);
    el.id = 's-' + sl.id;
    el.style.visibility = 'hidden';   // setup 의 동기 구간에서는 배치가 계산된다(글자 폭을 잴 수 있다). 화면에는 보이지 않는다
    sl.el = el;
    sl.loaded = false;
    const mine = (collect = []);
    let r;
    try { r = sl.setup && sl.setup.call(sl, el); } catch (e) { console.error('[DECK] setup 오류', sl.id, e); }
    collect = null;
    el.style.display = 'none';
    el.style.visibility = '';
    if (r && r.then) mine.push(Promise.resolve(r).catch(e => console.error('[DECK] setup 오류', sl.id, e)));
    sl.ready = Promise.all(mine).then(() => { sl.loaded = true; });
    return sl.ready;
  }
  function unmount(sl) {
    if (!sl.el) return;
    try { if (sl.dispose) sl.dispose.call(sl, sl.el); } catch (e) { console.error('[DECK] dispose 오류', sl.id, e); }
    sl.el.remove();
    sl.el = null; sl.ready = null; sl.loaded = false;
  }
  function hide(sl) {
    if (!sl || !sl.el) return;
    sl.el.style.display = 'none';
    try { if (sl.leave) sl.leave(sl.el); } catch (e) { console.error('[DECK] leave 오류', sl.id, e); }
  }
  // 등장 모션이 끝난 뒤 한 프레임에 한 장씩 이웃 슬라이드를 올리고, 먼 슬라이드를 내린다
  function prewarm() {
    const want = [cur + 1, cur - 1];
    for (let d = 2; d <= cfg.keep; d++) want.push(cur + d);
    const keep = new Set([slides[cur]]);
    if (prev) keep.add(prev);
    let mounted = false;
    for (const i of want) {
      const x = slides[i];
      if (!x) continue;
      keep.add(x);
      if (!x.el && !mounted) { mount(x); mounted = true; }
    }
    if (!mounted) for (const x of slides) if (x.el && !keep.has(x)) unmount(x);
  }

  function S_of(st) { return k => (k <= 0 ? st.t : (st.steps[k] != null ? st.now - st.steps[k] : -1e9)); }

  function drawSlide(sl, t, Sfn, ctx) {
    if (!sl.render || !sl.el) return;
    try { sl.render.call(sl, t, Sfn, ctx); } catch (e) { console.error('[DECK] render 오류', sl.id, e); }
  }

  function frame() {
    const T = now();
    const sl = slides[cur];
    if (!sl || !sl.el) return;
    // 이미지가 아직 오지 않았으면 등장 모션의 시작을 잠시 늦춘다
    if (gating) {
      if (!sl.loaded && T - gateT < cfg.gate) tEnter = T;
      else gating = false;
    }
    const t = T - tEnter;
    const st = { t, now: T, steps: stepT };
    // 이전 슬라이드 퇴장
    if (prev) {
      const pe = (T - prevT) / cfg.exit;
      if (pe >= 1 || !prev.el) { hide(prev); prev = null; }
      else {
        const out = ease.exit(clamp(pe));
        drawSlide(prev, 999, k => 999, { T, out, final: true, step: prev.steps || 0, from: null });
        if (!prev.customExit) css(prev.el, { opacity: (1 - out).toFixed(3), transform: `translateY(${(-36 * out).toFixed(1)}px)`, filter: out > 0.02 ? `blur(${(out * 8).toFixed(1)}px)` : 'none' });
      }
    }
    css(sl.el, { opacity: 1, transform: 'none', filter: 'none' });
    drawSlide(sl, t, S_of(st), { T, out: 0, final: false, step, from: fromId });
    // 배경 색면 와이프
    const wp = clamp((T - wipeT) / cfg.wipe);
    if (wipeTo) {
      bgA.style.background = wipeFrom;
      bgB.style.background = wipeTo;
      const e = ease.swift(wp);
      bgB.style.clipPath = wipeDir > 0 ? `inset(0 0 0 ${((1 - e) * 100).toFixed(2)}%)` : `inset(0 ${((1 - e) * 100).toFixed(2)}% 0 0)`;
      if (wp >= 1) { bgA.style.background = wipeTo; bgB.style.clipPath = 'inset(0 0 0 100%)'; wipeTo = null; }
    }
    if (hud) updateHud();
  }

  function setBg(i, dir, instant) {
    const c = bgColor(themeOf(i));
    const from = bgA.style.background || c;
    if (instant || !from || from === c || normalize(from) === normalize(c)) { bgA.style.background = c; bgB.style.clipPath = 'inset(0 0 0 100%)'; wipeTo = null; return; }
    wipeFrom = from; wipeTo = c; wipeT = now(); wipeDir = dir;
  }
  const _n = document.createElement('div');
  function normalize(c) { _n.style.background = c; return _n.style.background; }

  function go(i, opts = {}) {
    i = clamp(Math.round(i), 0, slides.length - 1);
    const back = started && i < cur && !opts.replay;
    const T = now();
    const sl = slides[i];
    const old = started ? slides[cur] : null;
    mount(sl);
    if (old && old !== sl) {
      if (prev && prev !== sl) hide(prev);
      prev = old.el ? old : null; prevT = T;
    }
    for (const x of slides) if (x.el && x !== sl && x !== prev) x.el.style.display = 'none';
    sl.el.style.display = '';
    if (prev && prev.el) prev.el.style.zIndex = 1;
    sl.el.style.zIndex = 2;
    setBg(i, back ? -1 : 1, opts.instant || !started);
    fromId = old && old !== sl ? old.id : null;
    cur = i;
    started = true;
    if (back && !opts.fresh) {
      // 뒤로 가면 다 열린 마지막 상태로 보여 준다
      tEnter = T - 60; step = sl.steps || 0; stepT = []; for (let k = 1; k <= step; k++) stepT[k] = T - 60;
      gating = false;
    } else {
      tEnter = T; step = 0; stepT = [];
      gating = !virt; gateT = T;
    }
    try { if (sl.enter) sl.enter(sl.el, { back: back && !opts.fresh, from: fromId }); } catch (e) { console.error('[DECK] enter 오류', sl.id, e); }
    if (!RENDER && !PRESENTER_FRAME) {
      history.replaceState(null, '', `#${i + 1}`);
      broadcast();
    }
    frame();
  }
  function next() {
    const sl = slides[cur];
    if (step < (sl.steps || 0)) { step++; stepT[step] = now(); broadcast(); return; }
    if (cur < slides.length - 1) go(cur + 1);
  }
  function prevStep() {
    if (step > 0) { stepT[step] = undefined; step--; broadcast(); return; }
    if (cur > 0) go(cur - 1);
  }
  function replay() {
    const sl = slides[cur];
    tEnter = now(); step = 0; stepT = []; gating = false;
    try { if (sl.enter) sl.enter(sl.el, { back: false, from: fromId }); } catch (e) { console.error('[DECK] enter 오류', sl.id, e); }
    broadcast();
  }
  function broadcast() { if (chan) chan.postMessage({ type: 'state', cur, step, total: slides.length }); }

  // 검수용: 지정 슬라이드·단계·시각으로 바로 이동해 한 번 그린다(자산이 준비될 때까지 기다린다). enter 는 부르지 않는다
  window.__show = async (i, st = 999, t = 30, ts) => {
    virt = { t: 1000 };
    prev = null;
    const sl = slides[i];
    if (!sl) return null;
    await mount(sl);
    for (const x of slides) if (x.el && x !== sl) { if (RENDER) unmount(x); else x.el.style.display = 'none'; }
    sl.el.style.display = '';
    cur = i; started = true; gating = false; fromId = null;
    const nSteps = Math.min(st, sl.steps || 0);
    tEnter = 1000 - t; step = nSteps; stepT = [];
    for (let k = 1; k <= nSteps; k++) stepT[k] = 1000 - (k === nSteps ? Math.min(ts ?? t, 30) : 60);
    setBg(i, 1, true);
    frame();
    return { id: sl.id, title: sl.title, steps: sl.steps || 0 };
  };
  window.__list = () => slides.map((x, i) => ({
    i, id: x.id, title: x.title || '', chapter: x.chapter || '', layout: x.layout || '', kind: x.kind || 'slide',
    steps: x.steps || 0, theme: x.theme || 'paper', themeKnown: !x.theme || x.theme in THEMES,
    notes: x.notes || '', film: x.film || null,
  }));

  // ───────────── 목차·도움말·HUD ─────────────
  let overlay = null;
  function toggleOverview() {
    if (overlay) { overlay.remove(); overlay = null; return; }
    overlay = h('div', 'deck-overview', document.body);
    const chapters = [];
    slides.forEach((x, i) => {
      const c = x.chapter || '';
      let g = chapters.find(y => y.name === c);
      if (!g) { g = { name: c, items: [] }; chapters.push(g); }
      g.items.push([i, x]);
    });
    for (const g of chapters) {
      const col = h('div', 'col', overlay);
      h('div', 'chap', col, g.name);
      for (const [i, x] of g.items) {
        const a = h('a', i === cur ? 'on' : '', col, `<b>${i + 1}</b> ${x.title || x.id}`);
        a.onclick = e => { e.stopPropagation(); toggleOverview(); go(i, { fresh: true }); };
      }
    }
    overlay.onclick = () => toggleOverview();
    const on = overlay.querySelector('a.on');
    if (on) on.scrollIntoView({ block: 'center', inline: 'center' });
  }
  let helpEl = null;
  function toggleHelp() {
    if (helpEl) { helpEl.remove(); helpEl = null; return; }
    helpEl = h('div', 'deck-help', document.body, `
      <b>→ · Space · 클릭</b> 다음 &nbsp; <b>←</b> 이전 &nbsp; <b>숫자 + Enter</b> 이동<br>
      <b>터치</b> 왼쪽으로 밀기·오른쪽 두드리기 다음 &nbsp; 오른쪽으로 밀기·왼쪽 3분의 1 두드리기 이전<br>
      <b>G</b> 목차 &nbsp; <b>P</b> 발표자 화면 &nbsp; <b>F</b> 전체 화면 &nbsp; <b>B</b> 화면 가리기 &nbsp; <b>R</b> 이 슬라이드 다시 재생 &nbsp; <b>H</b> 도움말`);
    helpEl.onclick = toggleHelp;
  }
  function updateHud() {
    const sl = slides[cur];
    const txt = `${cur + 1} / ${slides.length}${sl.steps ? ` · 강조 ${step}/${sl.steps}` : ''}`;
    if (hud.textContent !== txt) hud.textContent = txt;
  }
  let blank = null;
  function toggleBlank() { if (blank) { blank.remove(); blank = null; } else { blank = h('div', 'deck-blank', document.body); blank.onclick = toggleBlank; } }

  // ───────────── 발표자 화면 ─────────────
  function presenter() {
    document.title = '발표자 화면';
    document.body.className = 'presenter';
    document.body.innerHTML = '';
    const root = h('div', 'pv', document.body);
    const left = h('div', 'pv-left', root);
    const curBox = h('div', 'pv-cur', left);
    const curF = h('iframe', '', curBox); curF.src = location.pathname + '?frame=1';
    const right = h('div', 'pv-right', root);
    const nextBox = h('div', 'pv-next', right);
    const nextF = h('iframe', '', nextBox); nextF.src = location.pathname + '?frame=1&static=1';
    const info = h('div', 'pv-info', right);
    const clock = h('div', 'pv-clock', info);
    const pos = h('div', 'pv-pos', info);
    const notes = h('div', 'pv-notes', right);
    const ctl = h('div', 'pv-ctl', right, '<button data-a="prev">◀ 이전</button><button data-a="next">다음 ▶</button><button data-a="reset">시계 초기화</button>');
    let start = Date.now(), list = [], state = { cur: 0, step: 0 };
    const send = a => chan && chan.postMessage({ type: 'cmd', a });
    ctl.onclick = e => { const a = e.target.dataset.a; if (a === 'reset') start = Date.now(); else if (a) send(a); };
    addEventListener('keydown', e => {
      if (['ArrowRight', 'ArrowDown', 'Space', 'PageDown'].includes(e.code)) { e.preventDefault(); send('next'); }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.code)) { e.preventDefault(); send('prev'); }
    });
    const fit = (box, f) => { const k = box.clientWidth / 1920; css(f, { width: '1920px', height: '1080px', transform: `scale(${k})`, transformOrigin: '0 0' }); box.style.height = 1080 * k + 'px'; };
    const refit = () => { fit(curBox, curF); fit(nextBox, nextF); };
    addEventListener('resize', refit); setTimeout(refit, 50);
    const show = () => {
      const sl = list[state.cur] || {};
      pos.textContent = `${state.cur + 1} / ${list.length}  ${sl.steps ? `강조 ${state.step}/${sl.steps}` : ''}  ·  ${sl.chapter || ''}`;
      notes.innerHTML = `<h3>${sl.title || ''}</h3>` + (slides[state.cur]?.notes || '').split('\n').map(x => `<p>${x}</p>`).join('');
      try { curF.contentWindow.__follow && curF.contentWindow.__follow(state.cur, state.step); } catch (e) {}
      try {
        const n = state.step < (sl.steps || 0) ? [state.cur, state.step + 1] : [state.cur + 1, 0];
        nextF.contentWindow.__show && nextF.contentWindow.__show(Math.min(n[0], list.length - 1), n[1], 30);
      } catch (e) {}
    };
    if (chan) chan.onmessage = m => { if (m.data.type === 'state') { state = m.data; show(); } };
    setInterval(() => {
      const s = Math.floor((Date.now() - start) / 1000);
      clock.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}  ·  ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`;
    }, 500);
    list = slides.map(x => ({ id: x.id, title: x.title, chapter: x.chapter, steps: x.steps || 0 }));
    const waitFrames = setInterval(() => {
      try { if (curF.contentWindow.__ready && nextF.contentWindow.__ready) { clearInterval(waitFrames); chan && chan.postMessage({ type: 'hello' }); show(); refit(); } } catch (e) {}
    }, 200);
  }

  async function init() {
    if (params.has('presenter')) { presenter(); return; }
    stage = document.getElementById('stage');
    css(stage, { width: cfg.width + 'px', height: cfg.height + 'px' });
    fit();   // 서체를 기다리기 전에 먼저 맞춰 둔다(휴대전화 브라우저가 첫 배치로 화면 폭을 정한다)
    bgA = h('div', 'deck-bg', stage);
    bgB = h('div', 'deck-bg', stage); bgB.style.clipPath = 'inset(0 0 0 100%)';
    layer = h('div', 'deck-layer', stage);
    await document.fonts.ready;
    await Promise.all([...document.fonts].map(f => (f.status === 'loaded' ? null : f.load().catch(() => null))));
    await Promise.all(cfg.fonts.flatMap(f => [400, 700, 900].map(w => document.fonts.load(`${w} 64px "${f}"`, '가나다 ABC 012').catch(() => null))));
    window.__fonts = [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family.replace(/"/g, '')} ${f.weight}`))];
    fit();
    addEventListener('resize', fit);
    if (!slides.length) { console.error('[DECK] 슬라이드가 없습니다'); window.__ready = true; return; }
    if (RENDER || params.has('static')) {
      const i = Number(params.get('s') || 1) - 1;
      await window.__show(clamp(i, 0, slides.length - 1), Number(params.get('step') ?? 999), Number(params.get('t') ?? 30), params.has('ts') ? Number(params.get('ts')) : undefined);
      window.__ready = true;
      return;
    }
    if (PRESENTER_FRAME) {
      window.__follow = (i, st) => {
        if (i !== cur) go(i, { fresh: true });
        while (step < st) { step++; stepT[step] = now(); }
        while (step > st) { stepT[step] = undefined; step--; }
      };
    } else {
      hud = h('div', 'deck-hud', document.body);
      bindKeys();
      if (chan) chan.onmessage = m => {
        if (m.data.type === 'cmd') { if (m.data.a === 'next') next(); else if (m.data.a === 'prev') prevStep(); }
        if (m.data.type === 'hello') broadcast();
      };
    }
    const start = Number((location.hash || '#1').slice(1)) - 1 || 0;
    go(clamp(start, 0, slides.length - 1), { fresh: true, instant: true });
    window.__ready = true;
    const loop = () => {
      frame();
      if (!virt && !gating && now() - tEnter > 1.2 && !prev) prewarm();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  function fit() {
    const wrap = document.getElementById('wrap');
    const k = Math.min(innerWidth / cfg.width, innerHeight / cfg.height);
    // fixed: 1920px 원래 크기가 문서 너비를 넓히지 않게 한다. 넓어지면 휴대전화 브라우저가 화면을 4배까지 넓게 잡아 슬라이드 일부만 보이고 터치 위치가 어긋난다
    css(wrap, { position: RENDER ? 'absolute' : 'fixed', width: cfg.width + 'px', height: cfg.height + 'px', transform: `translate(${(innerWidth - cfg.width * k) / 2}px, ${(innerHeight - cfg.height * k) / 2}px) scale(${k})` });
    if (RENDER) css(wrap, { transform: 'none' });
  }

  function bindKeys() {
    let typed = '';
    let idle;
    addEventListener('mousemove', () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 1800); });
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.code;
      if (/^Digit\d$|^Numpad\d$/.test(k)) { typed += k.slice(-1); return; }
      if (k === 'Enter' || k === 'NumpadEnter') { if (typed) { go(Number(typed) - 1, { fresh: true }); typed = ''; } else next(); return; }
      typed = '';
      if (['ArrowRight', 'ArrowDown', 'Space', 'PageDown'].includes(k)) { e.preventDefault(); if (overlay) return; next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) { e.preventDefault(); prevStep(); }
      else if (k === 'Home') go(0, { fresh: true });
      else if (k === 'End') go(slides.length - 1, { fresh: true });
      else if (k === 'KeyG' || (k === 'Escape' && overlay)) toggleOverview();
      else if (k === 'KeyH' || k === 'Slash') toggleHelp();
      else if (k === 'KeyB' || k === 'Period') toggleBlank();
      else if (k === 'KeyR') replay();
      else if (k === 'KeyF') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => null); }
      else if (k === 'KeyP') window.open(location.pathname + '?presenter', 'deck-presenter', 'width=1400,height=860');
    });
    let lastTouch = 0;
    addEventListener('click', e => {
      if (Date.now() - lastTouch < 800) return;   // 터치로 이미 넘긴 뒤 따라오는 클릭
      if (overlay || helpEl || blank) return;
      if (e.target.closest('a,button')) return;
      if (e.clientX < innerWidth * 0.18) prevStep(); else next();
    });
    // 터치 화면: 왼쪽으로 밀거나 오른쪽 3분의 2를 두드리면 다음, 오른쪽으로 밀거나 왼쪽 3분의 1을 두드리면 이전.
    // iOS Safari 는 일반 영역을 두드려도 window 로 click 을 보내지 않으므로 터치 이벤트로 따로 처리한다
    document.documentElement.style.touchAction = 'manipulation';
    let t0 = null;
    addEventListener('touchstart', e => {
      if (e.touches.length !== 1) { t0 = null; return; }
      const p = e.touches[0];
      t0 = { x: p.clientX, y: p.clientY, t: Date.now() };
    }, { passive: true });
    addEventListener('touchmove', e => { if (e.touches.length !== 1) t0 = null; }, { passive: true });
    addEventListener('touchcancel', () => { t0 = null; }, { passive: true });
    addEventListener('touchend', e => {
      if (!t0) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - t0.x, dy = p.clientY - t0.y, dt = Date.now() - t0.t;
      t0 = null;
      if (overlay || helpEl || blank) return;             // 목차·도움말·빈 화면은 각자의 클릭 처리에 맡긴다
      if (e.target.closest && e.target.closest('a,button')) return;
      if (window.visualViewport && visualViewport.scale > 1.05) return;   // 손가락으로 확대한 상태에서는 화면 이동으로 둔다
      const ax = Math.abs(dx), ay = Math.abs(dy);
      let dir = 0;
      if (ax > 40 && ax > ay * 1.2) dir = dx < 0 ? 1 : -1;
      else if (ax < 12 && ay < 12 && dt < 500) dir = p.clientX < innerWidth / 3 ? -1 : 1;
      if (!dir) return;
      if (e.cancelable) e.preventDefault();               // 따라오는 click 과 두 번 두드려 확대를 막는다
      lastTouch = Date.now();
      if (dir > 0) next(); else prevStep();
    }, { passive: false });
  }

  window.__ready = false;
  window.DECK = {
    get W() { return cfg.width; },
    get H() { return cfg.height; },
    THEMES,
    RENDER, STILL,
    // themes: { 이름: 바탕색 } 를 더하거나 바꾼다. fonts: 미리 불러올 서체 이름 목록
    config(o) {
      const { themes, ...rest } = o || {};
      if (themes) Object.assign(THEMES, themes);
      Object.assign(cfg, rest);
      cfg.maxSteps = Math.min(1, cfg.maxSteps);   // 클릭 규칙은 설정으로 풀 수 없다
    },
    slide(def) {
      if (!def || !def.id) { console.error('[DECK] id 가 없는 슬라이드 정의'); return def; }
      if (ids.has(def.id)) console.error('[DECK] 슬라이드 id 중복:', def.id);
      ids.add(def.id);
      if ((def.steps || 0) > cfg.maxSteps) {
        console.error(`[DECK] ${def.id}: steps ${def.steps} — 클릭은 슬라이드마다 강조용 1번까지만 쓴다`);
        def.steps = cfg.maxSteps;
      }
      slides.push(def);
      lockDef(def);
      return def;
    },
    get slides() { return slides; },
    img,
    ease, bezier, prog, win, kf, spring, clamp, lerp, map, rand, noise, split, stagger, inout, count, scramble, shake, pulse, css, h, s,
  };
  addEventListener('load', init);
})();
