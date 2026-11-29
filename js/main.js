/* =========================================================
   Вторая жизнь — логика страницы
   1) подиум-кольцо  2) разбор образа  3) экраны (примерочная — js/fitting.js)
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

const LAST = 5;   // этапы: 0..4 — фото переработки, 5 — снова готовая вещь

// Вырезанная вещь на белом фоне (img/items/<фото>-<верх|низ|обувь>.webp)
const itemImg = (look, p) => 'img/items/' + look.img.split('/').pop().replace('-640', '').replace('.webp', '') + '-' + p.kind + '.webp';
// Браузер не всегда запускает autoplay сам (например, если ролик вставили, пока окно было неактивным),
// поэтому запускаем видео явно: при показе этапа, при возвращении в окно и при любом нажатии.
function playVideos(root = document) {
  root.querySelectorAll('video.is-video').forEach(v => {
    v.muted = true; v.playsInline = true;
    if (v.paused) { const p = v.play(); if (p) p.catch(() => {}); }
  });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) playVideos(); });
addEventListener('pointerdown', () => playVideos(), { passive: true });
addEventListener('focus', () => playVideos());

// Клип этапа: video/<материал>-<N>.webm, без звука, по кругу. Следующий этап подгружаем заранее.
const stageVideo = (mat, s, stg) => {
  const next = `${VIDEO_BASE}${mat}-${s + 2}.webm?v=${VIDEO_V}`;
  if (s < 4 && location.protocol !== 'file:') fetch(next, { mode: 'no-cors' }).catch(() => {});   // с диска (file://) подгрузка не нужна
  return `<video class="story__photo is-video" src="${VIDEO_BASE}${mat}-${s + 1}.webm?v=${VIDEO_V}" poster="${stg.img}" muted loop autoplay playsinline preload="auto" aria-label="${stg.t}"></video>`;
};
// центр рамки вещи — туда ставим точку
const pinAt = p => [(p.box[0] + p.box[1]) / 2, (p.box[2] + p.box[3]) / 2];

/* ---------------------------------------------------------
   1. ПОДИУМ
   Толпа на вращающемся кольце. Нажал на человека → он уезжает
   влево и крупнеет, остальные растворяются, справа открывается
   большое меню: его вещи на белом и история переработки на фото.
   --------------------------------------------------------- */
(function runway() {
  const section = $('#runway'), stage = $('#stage'), actors = $('#actors'), ticksEl = $('#ticks'), pinsEl = $('#pins');
  const n = RUNWAY.length, COPIES = Math.max(2, Math.round(18 / n)), N = n * COPIES, STEP = Math.PI * 2 / N;
  const K = 95, C = 2 * Math.sqrt(K);               // пружина без перелёта
  let cur = REDUCED ? 0 : -1.15, target = 0, vel = 0, index = -1;
  let W = 0, H = 0, raf = 0, last = 0, timer = 0, playing = !REDUCED;
  let sel = -1, focus = 0, focusT = 0;              // выбранная фигура и плавность перехода 0..1

  // Фигуры: каждый образ стоит несколько раз, вторая копия отзеркалена
  const bodies = Array.from({ length: N }, (_, a) => {
    const look = RUNWAY[a % n], mirror = Math.floor(a / n) % 2 === 1;
    const el = document.createElement('div');
    el.className = 'body' + (mirror ? ' body--mirror' : '');
    el.style.setProperty('--d', (-(a * 1.37) % 6).toFixed(2) + 's');
    el.style.setProperty('--t', (5.2 + (a * 0.61) % 2.4).toFixed(2) + 's');
    el.innerHTML = `<span class="body__shadow"></span>
      <span class="body__fig"><img src="${look.img}" alt="${a < n ? 'Образ ' + look.name : ''}" draggable="false"></span>
      <button class="body__hit" tabindex="-1" aria-label="Разобрать образ ${look.name}"></button>`;
    el.dataset.a = a;
    actors.appendChild(el);
    return { el, img: el.querySelector('img'), mirror, w: 0, blur: -1 };
  });

  ticksEl.innerHTML = RUNWAY.map((l, i) =>
    `<button class="tick" data-i="${i}" aria-label="Образ ${i + 1}: ${l.name}">
       <span class="tick__bar"></span>
       <span class="tick__label">${String(i + 1).padStart(2, '0')}<span class="tick__name">&nbsp;&nbsp;${l.name}</span></span>
     </button>`).join('');
  ticksEl.addEventListener('click', e => { const t = e.target.closest('.tick'); if (t) goTo(+t.dataset.i); });

  function measure() {
    const r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    stage.style.setProperty('--model-h', Math.max(200, Math.round((H - 40) / 1.08)) + 'px');
    bodies.forEach(b => b.w = b.el.offsetWidth);
    kick();
  }

  // Положение фигуры: кольцо в перспективе + переход к «фокусу»
  function render() {
    const mobile = W < 750 && !matchMedia('(max-height: 520px) and (orientation: landscape)').matches;
    const cx = W / 2, R = W * (mobile ? .72 : .62), P = W * (mobile ? 1.9 : 1.65);
    const floor = H - 34, horizon = H * .36;
    const f = focus * focus * (3 - 2 * focus);      // плавная кривая
    bodies.forEach((b, a) => {
      let phi = ((a - cur) * STEP) % (Math.PI * 2);
      if (phi > Math.PI) phi -= Math.PI * 2;
      if (phi <= -Math.PI) phi += Math.PI * 2;
      const z = R * (1 - Math.cos(phi));
      const persp = P / (P + z);
      const sl = Math.abs(phi) / STEP;
      let scale = persp * (1 + .08 * clamp(1 - sl, 0, 1));
      let x = cx + R * Math.sin(phi) * persp;
      let bottom = H - (horizon + (floor - horizon) * persp);
      let blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
      let op = clamp((Math.cos(phi) + .55) / .3, 0, 1);
      if (sel >= 0) {
        if (a === sel) {          // выбранный уезжает влево и крупнеет
          const fx = mobile ? W * .5 : W * .24, fs = mobile ? 1 : 1.1;
          x += (fx - x) * f; bottom += (34 - bottom) * f; scale += (fs - scale) * f;
          blur *= 1 - f; op += (1 - op) * f;
        } else {                  // остальные растворяются
          op *= Math.pow(1 - f, 1.6); blur += 8 * f; scale *= 1 - .06 * f;
        }
      }
      if (x + b.w * scale / 2 < -4 || x - b.w * scale / 2 > W + 4) op = 0;
      const s = b.el.style;
      s.transform = `translate3d(${x}px,${-bottom}px,0) translateX(-50%) scale(${scale})`;
      s.opacity = op.toFixed(3);
      s.zIndex = a === sel ? 2000 : Math.round(scale * 1000);
      s.visibility = op < .01 ? 'hidden' : 'visible';
      s.pointerEvents = op < .5 || sel >= 0 ? 'none' : 'auto';
      const bl = Math.round(blur * 10) / 10;
      if (bl !== b.blur) { s.filter = bl > .05 ? `blur(${bl}px)` : ''; b.blur = bl; }
    });
  }

  function loop(t) {
    const dt = Math.min(.034, last ? (t - last) / 1000 : 1 / 60); last = t;
    if (dragging) { cur = target; vel = 0; }
    else for (let i = 0; i < 3; i++) {
      const h = dt / 3, acc = -K * (cur - target) - C * vel;
      vel += acc * h; cur += vel * h;
    }
    focus += (focusT - focus) * (1 - Math.exp(-dt * (REDUCED ? 60 : 4.2)));
    if (Math.abs(focus - focusT) < .002) focus = focusT;
    if (focus === 0 && focusT === 0 && sel >= 0) sel = -1;
    const still = Math.abs(cur - target) < .0005 && Math.abs(vel) < .0005 && !dragging && focus === focusT;
    if (still) cur = target;
    render();
    const i = ((Math.round(cur) % n) + n) % n;
    if (i !== index && sel < 0) setIndex(i);
    pinsEl.classList.toggle('show', sel >= 0 && focus > .98);
    if (sel >= 0 && focus > .98) placePins();
    raf = still ? 0 : requestAnimationFrame(loop);
    if (!raf) last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  function setIndex(i) {
    const first = index < 0;
    index = i;
    [...ticksEl.children].forEach((t, k) => {
      t.setAttribute('aria-current', k === i);
      t.classList.toggle('is-past', k < i);
    });
    ticksEl.classList.remove('is-playing'); void ticksEl.offsetWidth;
    ticksEl.classList.toggle('is-playing', playing && sel < 0);
    if (!first && !REDUCED) { const sw = $('#sweep'); sw.classList.remove('go'); void sw.offsetWidth; sw.classList.add('go'); }
    restartTimer();
  }

  // Навигация по кольцу
  const rel = a => { let r = (a - target) % N; if (r > N / 2) r -= N; if (r < -N / 2) r += N; return r; };
  function goTo(a) { if (focusT > 0) return; target = Math.round(target + rel(a)); kick(); }
  const step = d => { if (focusT > 0) return; target = Math.round(target) + d; kick(); };
  $('#prev').onclick = () => step(-1);
  $('#next').onclick = () => step(1);
  stage.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); });
  function restartTimer() { clearTimeout(timer); if (playing && sel < 0) timer = setTimeout(() => step(1), 5000); }
  $('#auto').onclick = () => {
    playing = !playing;
    $('#auto').classList.toggle('is-playing', playing);
    ticksEl.classList.toggle('is-playing', playing);
    restartTimer();
  };

  // Перетаскивание кольца
  let dragging = false, moved = false, x0 = 0, t0 = 0;
  stage.addEventListener('pointerdown', e => {
    if (sel >= 0 || e.target.closest('.pin')) return;
    dragging = true; moved = false; x0 = e.clientX; t0 = target;
    try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    stage.classList.add('is-drag'); kick();
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 5) moved = true;
    if (moved) target = t0 - dx / Math.max(120, W * .3);
  });
  const up = e => {
    if (!dragging) return;
    dragging = false; stage.classList.remove('is-drag');
    target = Math.round(target); vel = 0; kick();
    // не тянули — значит, нажали: выбираем фигуру под курсором
    if (!moved && e && e.type === 'pointerup') {
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find(el => el.classList && el.classList.contains('body__hit'));
      if (hit) select(+hit.parentNode.dataset.a);
    }
    setTimeout(() => moved = false, 0);
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  // клавиатура: Enter — разобрать образ того, кто стоит в центре
  stage.addEventListener('keydown', e => { if (e.key === 'Enter' && focusT === 0) select(((Math.round(cur) % N) + N) % N); });

  /* ---- Выбор человека ---- */
  const lookEl = $('#look');
  let lookI = 0, itemK = 0;
  function select(a) {
    sel = a; focusT = 1; lookI = a % n;
    clearTimeout(timer); ticksEl.classList.remove('is-playing');
    section.classList.add('is-focus');
    lookEl.setAttribute('aria-hidden', 'false');
    fillLook(RUNWAY[lookI]);
    drawPins(RUNWAY[lookI]);
    kick();
  }
  function unselect() {
    if (sel < 0) return;
    focusT = 0; stopStory();
    section.classList.remove('is-focus');
    lookEl.setAttribute('aria-hidden', 'true');
    pinsEl.classList.remove('show');
    ticksEl.classList.toggle('is-playing', playing);
    kick(); setTimeout(restartTimer, 900);
  }
  $('#lookBack').onclick = unselect;
  addEventListener('keydown', e => { if (e.key === 'Escape') unselect(); });

  function fillLook(look) {
    $('#lookIdx').textContent = `Образ ${String(lookI + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    $('#lookName').textContent = look.name;
    const mats = new Set(look.pieces.map(p => p.mat)).size;
    $('#lookSum').textContent = `${look.pieces.length} ${plural(look.pieces.length, 'вещь', 'вещи', 'вещей')} из ${mats} ${plural(mats, 'вида', 'видов', 'видов')} отходов. Выбери вещь — покажем, из чего и как её сделали.`;
    $('#lookItems').innerHTML = look.pieces.map((p, k) => {
      const m = MATERIALS[p.mat];
      return `<button class="piece" data-k="${k}" style="--i:${k}">
        <span class="piece__img"><img src="${itemImg(look, p)}" alt="${p.name}"></span>
        <span class="piece__kind lbl">${KIND[p.kind]}</span>
        <span class="piece__name">${p.name}</span>
        <span class="piece__was">${icon(m.icon)}${m.raw}</span>
      </button>`;
    }).join('');
    pickItem(0);
  }
  $('#lookItems').addEventListener('click', e => { const c = e.target.closest('.piece'); if (c) pickItem(+c.dataset.k); });

  // Точки на одежде выбранного человека — те же вещи
  function drawPins(look) {
    pinsEl.innerHTML = look.pieces.map((p, k) => {
      const [x, y] = pinAt(p);
      return `<button class="pin" data-k="${k}" style="--x:${x};top:${y}%;--i:${k}" aria-label="${p.name}">
        <span class="pin__dot">${k + 1}</span><span class="pin__tip">${p.name}<small>${MATERIALS[p.mat].raw}</small></span></button>`;
    }).join('');
  }
  function placePins() {
    const b = bodies[sel], r = b.img.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    Object.assign(pinsEl.style, { left: r.left - sr.left + 'px', top: r.top - sr.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    pinsEl.classList.toggle('mirror', b.mirror);
  }
  pinsEl.addEventListener('click', e => { const p = e.target.closest('.pin'); if (p) pickItem(+p.dataset.k); });

  /* ---- История переработки на фото: листаешь сам ----
     Стрелки, свайп/перетаскивание кадра, колесо мыши, клавиши ← →
     и лента миниатюр этапов внизу. */
  const frame = $('#storyFrame'), sBase = $('#storyBase'), sTop = $('#storyTop'), sScan = $('#storyScan'), thumbs = $('#storyThumbs');
  let st = 0;
  const stagesOf = p => MATERIALS[p.mat].stages;
  const total = () => stagesOf(RUNWAY[lookI].pieces[itemK]).length + 1;

  function pickItem(k) {
    itemK = k;
    const look = RUNWAY[lookI], p = look.pieces[k], list = stagesOf(p);
    [...$('#lookItems').children].forEach((c, j) => c.classList.toggle('on', j === k));
    [...pinsEl.children].forEach((c, j) => c.classList.toggle('on', j === k));
    // миниатюры этапов: фото каждого этапа + сама вещь в конце
    thumbs.innerHTML = list.map((x, j) => `<button data-s="${j}" aria-label="Этап ${j + 1}: ${x.t}" style="--i:${j}">
        <img src="${x.img}" alt="" onerror="this.onerror=null;this.classList.add('is-missing');this.src='${itemImg(look, p)}'">
        <span>${String(j + 1).padStart(2, '0')}</span></button>`).join('') +
      `<button data-s="${list.length}" class="is-item" aria-label="Готовая вещь" style="--i:${list.length}">
        <img src="${itemImg(look, p)}" alt=""><span>✓</span></button>`;
    showStage(0, 0);
  }
  function stageHTML(look, p, s) {
    const list = stagesOf(p);
    if (s >= list.length) return `<div class="story__item"><img src="${itemImg(look, p)}" alt="${p.name}"></div>`;
    // живой ролик этапа (3 с, по кругу); превью — кадр из него
    if (VIDEOS.has(p.mat)) return stageVideo(p.mat, s, list[s]);
    // пока ролика нет — фото этапа, а без фото — размытое фото самой вещи (см. .is-missing в CSS)
    return `<img class="story__photo" src="${list[s].img}" alt="${list[s].t}" draggable="false"
      onerror="this.onerror=null;this.parentNode.classList.add('is-missing');this.src='${itemImg(look, p)}'">`;
  }
  // dir: 1 — вперёд (луч слева направо), -1 — назад (справа налево), 0 — без анимации
  function showStage(s, dir) {
    const look = RUNWAY[lookI], p = look.pieces[itemK], m = MATERIALS[p.mat], list = stagesOf(p);
    s = clamp(s, 0, list.length);
    if (dir && !REDUCED) {
      sTop.innerHTML = sBase.innerHTML;
      sTop.className = 'story__layer story__top'; sScan.className = 'story__scan'; void sTop.offsetWidth;
      sTop.classList.add(dir > 0 ? 'go' : 'back'); sScan.classList.add(dir > 0 ? 'go' : 'back');
    }
    sBase.className = 'story__layer story__base';
    sBase.innerHTML = stageHTML(look, p, s);
    void sBase.offsetWidth; sBase.classList.add('kb');
    playVideos(sBase);
    st = s;
    const last = s >= list.length;
    $('#storyCount').textContent = `${String(s + 1).padStart(2, '0')} / ${String(list.length + 1).padStart(2, '0')}`;
    $('#storyKicker').textContent = last ? `Готово · ${m.brand.split(' · ')[0]}` : `Этап ${s + 1} · ${m.raw}`;
    $('#storyTitle').textContent = last ? p.name : list[s].t;
    $('#storyDesc').textContent = last ? `${m.how} ${m.fact[0].toUpperCase() + m.fact.slice(1)}.` : list[s].d;
    $('#storyCredit').textContent = last ? '' : (list[s].credit || '');
    // текст справа появляется заново
    const tx = $('#storyText'); tx.classList.remove('in'); void tx.offsetWidth; tx.classList.add('in');
    [...thumbs.children].forEach((b, j) => b.classList.toggle('on', j === s));
    const th = thumbs.children[s];            // листаем только ленту миниатюр: scrollIntoView сдвигал и всю панель
    if (th) { const a = th.getBoundingClientRect(), b = thumbs.getBoundingClientRect(); thumbs.scrollBy({ left: a.left - b.left - (b.width - a.width) / 2, behavior: 'smooth' }); }
    $('#storyPrev').disabled = s === 0;
    $('#storyNext').disabled = last;
  }
  const go = d => { const n2 = clamp(st + d, 0, total() - 1); if (n2 !== st) showStage(n2, d); };
  function stopStory() {}

  $('#storyPrev').onclick = e => { e.stopPropagation(); go(-1); };
  $('#storyNext').onclick = e => { e.stopPropagation(); go(1); };
  thumbs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) showStage(+b.dataset.s, +b.dataset.s > st ? 1 : -1); });

  // свайп / перетаскивание кадра: тянешь влево — следующий этап, вправо — предыдущий
  let sx = null, sMoved = false;
  frame.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; sx = e.clientX; sMoved = false; frame.classList.add('is-drag'); });
  frame.addEventListener('pointermove', e => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 6) sMoved = true;
    sBase.style.transform = `translateX(${dx * .15}px)`;      // кадр слегка тянется за пальцем
  });
  const release = e => {
    if (sx === null) return;
    const dx = e.clientX - sx; sx = null;
    frame.classList.remove('is-drag'); sBase.style.transform = '';
    if (sMoved && Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    else if (!sMoved && e.type === 'pointerup') go(1);           // просто нажал — следующий
  };
  frame.addEventListener('pointerup', release);
  frame.addEventListener('pointerleave', e => { if (sx !== null) release(e); });

  // колесо мыши / тачпад над историей листает этапы (а не экраны)
  let wheelLock = 0;
  $('#story').addEventListener('wheel', e => {
    e.preventDefault(); e.stopPropagation();
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const now = performance.now();
    if (Math.abs(d) < 14 || now < wheelLock) return;
    wheelLock = now + 650;
    go(d > 0 ? 1 : -1);
  }, { passive: false });

  // стрелки ← → на клавиатуре, когда открыт образ
  addEventListener('keydown', e => {
    if (focusT === 0) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });

  new IntersectionObserver(([en]) => { if (en.isIntersecting) { kick(); restartTimer(); } else clearTimeout(timer); }).observe(stage);
  addEventListener('resize', measure);
  addEventListener('load', measure);
  measure();
})();

/* ---------------------------------------------------------
   4. ЭКРАНЫ: страница не листается, разделы сменяются шторкой.
      Переключение: меню, точки справа, колесо, свайп, клавиши.
   --------------------------------------------------------- */
(function screens() {
  const list = [...document.querySelectorAll('.screen')];
  const links = [...document.querySelectorAll('.top__nav a')];
  const dots = $('#dots');
  const DUR = REDUCED ? 10 : 1000;
  let cur = 0, busy = false, wheelLock = 0;

  dots.innerHTML = list.map((s, i) => `<button aria-label="Экран ${i + 1}" data-i="${i}"></button>`).join('');
  dots.addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(+b.dataset.i); });

  function mark() {
    links.forEach((a, i) => a.classList.toggle('on', i === cur));
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i === cur));
    $('#up').disabled = cur === 0;
    $('#down').disabled = cur === list.length - 1;
    $('#count').textContent = `0${cur + 1} / 0${list.length}`;
    history.replaceState(null, '', '#' + list[cur].id);
  }

  function go(i) {
    i = clamp(i, 0, list.length - 1);
    if (i === cur || busy) return;
    busy = true;
    const from = list[cur], to = list[i], dir = i > cur ? '' : 'from-top';
    to.classList.add('is-in'); if (dir) to.classList.add(dir);
    from.classList.add('is-out'); if (dir) from.classList.add(dir);
    cur = i; mark();
    dispatchEvent(new Event('resize'));          // блоки пересчитают размеры
    setTimeout(() => {
      from.classList.remove('is-on', 'is-out', 'from-top');
      to.classList.remove('is-in', 'from-top');
      to.classList.add('is-on');
      busy = false;
    }, DUR);
  }

  // Все ссылки вида #раздел переключают экран, а не прокручивают
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const i = list.findIndex(s => '#' + s.id === a.getAttribute('href'));
    if (i < 0) return;
    e.preventDefault(); go(i);
  });
  $('#up').onclick = () => go(cur - 1);
  $('#down').onclick = () => go(cur + 1);

  const SCROLLERS = '.look, .fit__ward, .fit__res, .fit__left, .ln__how';
  // Колесо мыши / тачпад: один «щелчок» = один экран
  addEventListener('wheel', e => {
    if (e.target.closest(SCROLLERS)) return;   // в открытом образе, гардеробе и панелях колесо листает своё
    e.preventDefault();
    const now = performance.now();
    if (Math.abs(e.deltaY) < 12 || now < wheelLock) return;
    wheelLock = now + DUR + 250;
    go(cur + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  // Свайп вверх/вниз на телефоне
  let ty = 0, tx = 0;
  addEventListener('touchstart', e => { ty = e.target.closest(SCROLLERS) ? NaN : e.touches[0].clientY; tx = e.touches[0].clientX; }, { passive: true });
  addEventListener('touchend', e => {
    const dy = e.changedTouches[0].clientY - ty, dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.4) go(cur + (dy < 0 ? 1 : -1));
  }, { passive: true });

  // Клавиатура (стрелки влево/вправо остаются у подиума)
  addEventListener('keydown', e => {
    if (['ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(cur + 1); }
    if (['ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); go(cur - 1); }
    if (e.key === 'Home') go(0);
    if (e.key === 'End') go(list.length - 1);
  });

  // Ручная смена #раздела в адресной строке
  addEventListener('hashchange', () => {
    const i = list.findIndex(s => '#' + s.id === location.hash);
    if (i >= 0) go(i);
  });

  // Открыть сразу нужный экран, если в адресе есть #раздел
  const start = list.findIndex(s => '#' + s.id === location.hash);
  if (start > 0) { list[0].classList.remove('is-on'); list[start].classList.add('is-on'); cur = start; }
  mark();
})();
