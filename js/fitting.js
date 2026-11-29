/* =========================================================
   2. ПРИМЕРОЧНАЯ
   Девушку одевают по частям (верх / низ / платье / обувь).
   Пока собираешь образ — цифр нет. Когда образ собран, кнопка
   «Сколько это стоило планете?» раскрывает итог, а точки на вещах —
   цену каждой вещи. Слои — вырезки одной девушки (js/wardrobe.js).
   ========================================================= */
(function fitting() {
  const root = $('#process'); if (!root || typeof VELL === 'undefined') return;
  const IMG = 'img/vell/';
  const byId = Object.fromEntries(VELL.items.map(it => [it.id, it]));
  const KIND = { top: 'Верх', bottom: 'Низ', dress: 'Платье', shoes: 'Обувь' };
  const Z = { base: 1, shoes: 2, bottom: 3, dress: 3, top: 4 };

  // что именно ушло в переработку (обычные выброшенные вещи) и в каких единицах это считать
  const UNITS = {
    pet: ['пластиковая бутылка', 'пластиковые бутылки', 'пластиковых бутылок'], nets: 'г брошенных рыболовных сетей',
    denim: ['пара старых джинсов', 'пары старых джинсов', 'пар старых джинсов'], tshirts: ['старая футболка', 'старые футболки', 'старых футболок'],
    wool: ['старый свитер', 'старых свитера', 'старых свитеров'], milk: ['пакет прокисшего молока', 'пакета прокисшего молока', 'пакетов прокисшего молока'],
    coffee: ['порция кофейной гущи', 'порции кофейной гущи', 'порций кофейной гущи'], mushroom: 'кг опилок', seaweed: 'г водорослей с пляжа',
    banana: ['банановый стебель', 'банановых стебля', 'банановых стеблей'], orange: ['апельсиновая корка', 'апельсиновые корки', 'апельсиновых корок'],
    cactus: ['лист кактуса', 'листа кактуса', 'листьев кактуса'], apple: ['яблочный огрызок', 'яблочных огрызка', 'яблочных огрызков'],
    grape: 'кг виноградных шкурок', pineapple: ['лист ананаса', 'листа ананаса', 'листьев ананаса'],
    shoes: ['пара старых кроссовок', 'пары старых кроссовок', 'пар старых кроссовок']
  };
  // настоящий кадр этих отходов — из роликов переработки (первые этапы)
  const RAWIMG = { pet: 1, nets: 1, denim: 1, tshirts: 2, wool: 1, milk: 1, coffee: 2, mushroom: 2, seaweed: 2, banana: 2, orange: 2,
    cactus: 2, apple: 3, grape: 3, pineapple: 2, shoes: 1 };
  // если выбросить в общий бак: сколько лет пролежит (для органики и хлопка вместо срока — подпись про метан)
  const ROT = { pet: 450, nets: 600, wool: 5, shoes: 40 };
  const COTTON = ['denim', 'tshirts'];      // хлопок истлевает за месяцы, а в плотной свалке — дольше
  const rot = mat => ROT[mat] ? `пролежит на свалке до ${ROT[mat]} ${plural(ROT[mat], 'года', 'лет', 'лет')}`
    : COTTON.includes(mat) ? 'будет гнить на свалке месяцами и выделит метан' : 'сгниёт на свалке и выделит метан';
  const rawImg = mat => `img/stages/${mat}-${RAWIMG[mat] || 1}.webp`;
  const unit = (mat, n) => { const u = UNITS[mat]; return Array.isArray(u) ? plural(n, ...u) : u; };
  const fmt = n => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });

  const pileEl = $('#fitPile'), xrEl = $('#fitXr');
  const girl = $('#fitGirl'), layersEl = $('#fitLayers'), scan = $('#fitScan'), pinsEl = $('#fitPins');
  const grid = $('#fitGrid'), tabs = $('#fitTabs'), toast = $('#fitToast');
  const slotsEl = $('#fitSlots'), goBtn = $('#fitGo'), goSub = $('#fitGoSub'), res = $('#fitRes'), pick = $('#fitPick');
  const ward = $('#fitWard'), scaleEl = $('#fitScale');
  // телефон боком — панели по бокам, но всё компактное; телефон вертикально — панели сверху и снизу
  const isFlat = () => matchMedia('(max-height: 520px) and (orientation: landscape)').matches;
  const isPhone = () => innerWidth <= 900 && !isFlat();

  // Стартовый «домашний» комплект: он не считается выбранным, пока его не наденут сами
  const START = { top: 'top-1', bottom: 'bottom-2', shoes: 'shoes-3', dress: null };
  const worn = { ...START };
  const chosen = { top: false, bottom: false, shoes: false, dress: false };
  let tab = 'top', revealed = false;

  const pos = box => `left:${box[0] / VELL.w * 100}%;top:${box[1] / VELL.h * 100}%;width:${box[2] / VELL.w * 100}%;height:${box[3] / VELL.h * 100}%`;
  const layerImg = (file, box) => {
    const im = new Image(); im.className = 'fit__layer'; im.alt = ''; im.decoding = 'async'; im.draggable = false;
    im.src = IMG + file + '.webp'; im.style.cssText = pos(box);
    return im;
  };
  // Порядок слоёв — тот же, что в sources/vell/stack.py:
  // кожа живота → голени (под юбкой/платьем, если не сапоги) → щиколотки (если не сапоги) → обувь → низ → верх.
  // Легинсы: обувь поверх. Джоггеры и атласные брюки под коротким верхом — вариант «высокая посадка».
  const LONG_TOP = { 'top-4': ['bottom-1', 'bottom-4'], 'top-1': ['bottom-1'] };   // эти верха закрывают пояс сами
  function stack() {
    const top = worn.top && byId[worn.top], low = byId[worn.dress || worn.bottom], sh = worn.shoes && byId[worn.shoes];
    const L = [['base-belly', VELL.bases['base-belly']]];
    const boots = sh && sh.src === 'shoes-0';
    if (low && ['bottom-0', 'dress-6'].includes(low.src) && !boots) L.push(['base-calves', VELL.bases['base-calves']]);
    // щиколотки: на каблуках (лодочки, босоножки) — с фото на каблуках, под плоской обувью — с фото в кроссовках
    if (!boots) { const a = sh && ['shoes-5', 'shoes-6'].includes(sh.src) ? 'base-ankles' : 'base-ankles-flat'; L.push([a, VELL.bases[a]]); }
    let lowL = null;
    if (low) {
      const hi = low.hiBox && !(top && (LONG_TOP[top.src] || []).includes(low.src));
      lowL = hi ? [low.id + '-hi', low.hiBox] : [low.id, low.box];
    }
    const shL = sh ? [sh.id, sh.box] : null;
    if (low && low.src === 'bottom-3') { if (lowL) L.push(lowL); if (shL) L.push(shL); }
    else { if (shL) L.push(shL); if (lowL) L.push(lowL); }
    if (top && !worn.dress) L.push([top.id, top.box]);
    return L;
  }
  function makeSet() {
    const set = document.createElement('div'); set.className = 'fit__set';
    for (const [file, box] of stack()) set.appendChild(layerImg(file, box));
    return set;
  }
  layersEl.appendChild(makeSet());
  let token = 0, wipeRaf = 0;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const maskAt = (el, p) => { const m = `linear-gradient(180deg, #000 ${(p * 116 - 8).toFixed(2)}%, transparent ${(p * 116 + 8).toFixed(2)}%)`; el.style.webkitMaskImage = m; el.style.maskImage = m; };
  async function commit() {
    const my = ++token;
    const set = makeSet();
    maskAt(set, 0);
    layersEl.appendChild(set);
    await Promise.all([...set.querySelectorAll('img')].map(i => i.decode().catch(() => {})));   // шторка не откроет недогруженную картинку
    if (my !== token) { set.remove(); return; }
    cancelAnimationFrame(wipeRaf);
    const old = [...layersEl.children].filter(c => c !== set);
    const done = () => { old.forEach(o => o.remove()); set.style.webkitMaskImage = set.style.maskImage = ''; scan.style.opacity = 0; };
    if (REDUCED) { done(); return; }
    scan.className = 'fit__scan'; scan.style.cssText = 'left:0;width:100%;opacity:1;top:0';
    const t0 = performance.now(), DUR = 1150;
    const step = now => {
      const t = Math.min(1, (now - t0) / DUR), p = ease(t);
      maskAt(set, p);
      scan.style.top = (p * 100).toFixed(2) + '%';
      scan.style.opacity = t > .9 ? (1 - t) * 10 : 1;
      if (t < 1) wipeRaf = requestAnimationFrame(step); else done();
    };
    wipeRaf = requestAnimationFrame(step);
  }

  // ---- надеть вещь ----
  // Любой верх сочетается с любым низом, любой низ — с любой обувью. Только платье заменяет верх и низ
  // (а когда снова выбираешь верх или низ — возвращаем то, что было до платья).
  const before = { top: START.top, bottom: START.bottom };
  function wear(id) {
    if (revealed) hideResults();
    const it = byId[id];
    if (worn[it.kind] === id) { chosen[it.kind] = true; render(); return; }   // нажали на уже надетую — значит, выбрали её
    let msg = '';
    if (it.kind === 'dress' && !worn.dress) {
      before.top = worn.top; before.bottom = worn.bottom; before.ct = chosen.top; before.cb = chosen.bottom;
      worn.top = worn.bottom = null; chosen.top = chosen.bottom = false;
    }
    if ((it.kind === 'top' || it.kind === 'bottom') && worn.dress) {
      worn.dress = null; chosen.dress = false;
      worn.top = worn.top || before.top; worn.bottom = worn.bottom || before.bottom;
      chosen.top = !!before.ct; chosen.bottom = !!before.cb;
      msg = 'Платье сняли — вернули прошлый ' + (it.kind === 'top' ? 'низ' : 'верх');
    }
    worn[it.kind] = id; chosen[it.kind] = true;
    say(msg);
    commit();
    render();
  }

  let toastT = 0;
  function say(t) { toast.textContent = t; toast.classList.toggle('on', !!t); clearTimeout(toastT); if (t) toastT = setTimeout(() => toast.classList.remove('on'), 3800); }

  // ---- гардероб: 3D-карусель (тянуть, колесо, стрелки, клавиши ← →) ----
  const car = $('#fitCar'), curName = $('#fitCurName'), wearBtn = $('#fitWear'), dotsEl = $('#fitDots'), countEl = $('#fitCount');
  let list = [], pos_ = 0, target = 0, cards = [], rafC = 0, drag = null;
  function renderGrid() {          // пересобрать карусель для текущей вкладки
    list = VELL.items.filter(it => it.kind === tab);
    grid.innerHTML = list.map(it => `<figure class="fit__card" data-id="${it.id}"><img src="${IMG + it.id}-t.webp" alt="${it.name}" decoding="async" draggable="false"></figure>`).join('');
    cards = [...grid.children];
    dotsEl.innerHTML = list.map(() => '<i></i>').join('');
    countEl.textContent = `${list.length} ${plural(list.length, 'вещь', 'вещи', 'вещей')}`;
    const w = list.findIndex(it => worn[it.kind] === it.id);
    pos_ = target = w >= 0 ? w : 0;
    layout(); marks();
  }
  function marks() {               // «надето», подпись и точки — по текущей вещи
    const i = Math.round(target), it = list[i];
    cards.forEach((c, k) => { c.classList.toggle('is-worn', worn[list[k].kind] === list[k].id); c.classList.toggle('is-center', k === i); });
    [...dotsEl.children].forEach((d, k) => d.classList.toggle('on', k === i));
    if (!it) return;
    curName.textContent = it.name;
    const on = worn[it.kind] === it.id;
    wearBtn.textContent = on ? (chosen[it.kind] ? 'Надето ✓' : 'Выбрать') : 'Надеть';
    wearBtn.disabled = on && chosen[it.kind];
  }
  function layout() {
    const W = car.clientWidth, step = W * (isPhone() ? .34 : .52);
    cards.forEach((c, k) => {
      const d = k - pos_, ad = Math.abs(d);
      c.style.transform = `translate(-50%, -50%) translateX(${d * step}px) translateZ(${-ad * 120}px) rotateY(${clamp(-d * 32, -60, 60)}deg) scale(${1 - Math.min(ad, 2) * .1})`;
      c.style.opacity = ad > 2.6 ? 0 : 1 - Math.min(ad, 2.6) * .28;
      c.style.zIndex = 100 - Math.round(ad * 10);
      c.style.pointerEvents = ad > 2.2 ? 'none' : '';
    });
  }
  function anim() {
    pos_ += (target - pos_) * (REDUCED ? 1 : .16);
    if (Math.abs(target - pos_) < .001) pos_ = target;
    layout();
    rafC = pos_ !== target ? requestAnimationFrame(anim) : 0;
  }
  function goTo(i) { target = clamp(Math.round(i), 0, list.length - 1); marks(); if (!rafC) rafC = requestAnimationFrame(anim); }
  $('#fitPrev').onclick = () => goTo(target - 1);
  $('#fitNext').onclick = () => goTo(target + 1);
  wearBtn.onclick = () => { const it = list[Math.round(target)]; if (it) wear(it.id); };
  car.addEventListener('wheel', e => {
    e.preventDefault(); e.stopPropagation();
    const now = performance.now(); if (now < (car._lock || 0)) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(d) < 4) return;
    car._lock = now + 180; goTo(target + Math.sign(d));
  }, { passive: false });
  car.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') goTo(target - 1); if (e.key === 'ArrowRight') goTo(target + 1); if (e.key === 'Enter') wearBtn.click(); });
  car.addEventListener('pointerdown', e => {
    if (e.target.closest('.fit__arr')) return;
    if (e.pointerType === 'mouse') e.preventDefault();      // без синего выделения и «перетаскивания картинки»
    drag = { x: e.clientX, p: pos_, moved: false, id: e.pointerId };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) { drag.moved = true; car.classList.add('is-drag'); }
    if (!drag.moved) return;
    const step = car.clientWidth * (isPhone() ? .34 : .52);
    pos_ = target = clamp(drag.p - dx / step, -.4, list.length - .6); layout();
  });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const d = drag; drag = null; car.classList.remove('is-drag');
    if (d.moved) { goTo(pos_); return; }
    const c = e.target.closest && e.target.closest('.fit__card'); if (!c) return;
    const k = cards.indexOf(c);
    if (k === Math.round(target)) wear(c.dataset.id); else goTo(k);   // центр — надеть, соседняя — подвинуть
  });
  // свайп по карусели не должен листать экраны
  car.addEventListener('touchend', e => e.stopPropagation(), { passive: true });
  car.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  tabs.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    tab = b.dataset.k; [...tabs.children].forEach(x => x.classList.toggle('on', x === b)); renderGrid();
  });
  addEventListener('resize', layout);
  // лёгкий параллакс фона и девушки за курсором
  root.addEventListener('pointermove', e => {
    const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
    root.style.setProperty('--bx', (-x * 22).toFixed(1) + 'px'); root.style.setProperty('--by', (-y * 12).toFixed(1) + 'px');
    root.style.setProperty('--mx', (x * 10).toFixed(1) + 'px');
  });

  // ---- справа: что выбрано и кнопка ----
  const need = () => worn.dress ? ['dress', 'shoes'] : ['top', 'bottom', 'shoes'];
  function render() {
    marks();
    const ks = need();
    slotsEl.innerHTML = ks.map(k => {
      const id = worn[k], ok = chosen[k];
      return `<li class="${ok ? 'ok' : ''}"><span class="fit__sth">${ok ? `<img src="${IMG + id}-t.webp" alt="" draggable="false">` : '<i>?</i>'}</span>
        <span><i>${KIND[k]}</i><b>${ok ? byId[id].name : 'выбери в гардеробе'}</b></span></li>`;
    }).join('');
    const left = ks.filter(k => !chosen[k]);
    goBtn.disabled = left.length > 0;
    goSub.textContent = left.length ? 'Осталось: ' + left.map(k => KIND[k].toLowerCase()).join(', ') : 'Образ собран — жми';
  }

  // ---- итог ----
  const wornItems = () => need().map(k => byId[worn[k]]);
  function countUp(el, to, dur = 1400) {
    if (REDUCED) { el.textContent = fmt(to); return; }
    const t0 = performance.now();
    const step = now => { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(Number.isInteger(to) ? Math.round(to * e) : Math.round(to * e * 10) / 10); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // «Рентген»: сканер идёт вниз — каждая вещь заливается кадром своего мусора (по маске ткани),
  // мусор осыпается кучкой у её ног; сканер идёт вверх — одежда снова одежда, а кучка остаётся.
  // Рисуем на canvas, а не CSS-масками: маски-картинки браузер блокирует, если сайт открыт двойным кликом (file://).
  const loadImg = src => new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  async function xrayLayer(it, hi, file, box) {
    const mb = hi ? it.hiMBox : it.mBox, K = 2;
    const [waste, mask, cloth] = await Promise.all([rawImg(it.mat), IMG + it.src + (hi ? '-hi' : '') + '-m.webp', IMG + file + '.webp'].map(loadImg));
    if (!waste || !mask) return null;
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    const W = cv.width = Math.round(mb[2] * K), H = cv.height = Math.round(mb[3] * K);
    cv.className = 'fit__xl'; cv.style.cssText = pos(mb);
    // 1) кадр мусора: выше вещи в 1,7 раза, видна нижняя часть — там сама куча
    const k = Math.max(H * 1.7 / waste.height, W / waste.width), w = waste.width * k, h = waste.height * k;
    g.drawImage(waste, (W - w) / 2, (H - h) * .92, w, h);
    // 2) складки ткани: сама вещь без цвета, умножением
    if (cloth) {
      const f = document.createElement('canvas'), q = f.getContext('2d'); f.width = W; f.height = H;
      const put = () => q.drawImage(cloth, (box[0] - mb[0]) * K, (box[1] - mb[1]) * K, box[2] * K, box[3] * K);
      put(); q.globalCompositeOperation = 'saturation'; q.fillStyle = '#808080'; q.fillRect(0, 0, W, H);
      q.globalCompositeOperation = 'destination-in'; put();
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = .6; g.drawImage(f, 0, 0);
    }
    // 3) обрезать по силуэту вещи
    g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, W, H);
    return cv;
  }
  async function xraySet() {
    const set = document.createElement('div'); set.className = 'fit__set fit__xr';
    const layers = await Promise.all(stack().map(([file, box]) => {
      const hi = file.endsWith('-hi'), it = byId[hi ? file.slice(0, -3) : file];
      return it ? xrayLayer(it, hi, file, box) : null;
    }));
    set.append(...layers.filter(Boolean));
    return set;
  }
  function wipe(el, from, to, dur) {
    return new Promise(ok => {
      if (REDUCED) { maskAt(el, to); ok(); return; }
      scan.className = 'fit__scan'; scan.style.cssText = 'left:0;width:100%;opacity:1;top:0';
      const t0 = performance.now();
      const step = now => {
        const t = Math.min(1, (now - t0) / dur), p = from + (to - from) * ease(t);
        maskAt(el, p); scan.style.top = (p * 100).toFixed(2) + '%';
        scan.style.opacity = t > .9 ? (1 - t) * 10 : 1;
        if (t < 1 && revealed) requestAnimationFrame(step); else { scan.style.opacity = 0; ok(); }
      };
      requestAnimationFrame(step);
    });
  }
  const chipsOf = it => clamp(Math.ceil(Math.sqrt(it.waste) * 1.6), 1, 8);
  function pour(items, DOWN) {        // кучка: слоями по вещам, треугольником; каждая фишка летит с вещи
    pileEl.innerHTML = '';
    const gw = girl.clientWidth, W = pileEl.clientWidth, H = pileEl.clientHeight;
    const total = items.reduce((n, it) => n + chipsOf(it), 0);
    const cap = Math.ceil((Math.sqrt(8 * total + 1) - 1) / 2);            // треугольник, в который влезут все
    const s = Math.min(W / (cap * .86 + .2), gw * .075);
    const pl = pileEl.offsetLeft, pt = pileEl.offsetTop;
    let row = 0, col = 0;
    const slot = () => {
      const n = Math.max(1, cap - row);
      const x = (W - n * s * .86) / 2 + col * s * .86 + (Math.random() - .5) * s * .2;
      const y = H - s - row * s * .72 + (Math.random() - .5) * s * .15;
      if (++col >= n) { col = 0; row++; }
      return [x, y];
    };
    // первой падает самая верхняя вещь — она и ляжет в основание кучки
    const order = [...items].sort((a, b) => (a.box[1] + a.box[3] / 2) - (b.box[1] + b.box[3] / 2));
    let k = 0;
    for (const it of order) {
      const cy = it.kind === 'dress' ? .45 : .5;
      const sx = (it.box[0] + it.box[2] / 2) / VELL.w * gw - pl, sy = (it.box[1] + it.box[3] * cy) / VELL.h * girl.clientHeight - pt;
      const delay = DOWN * ((it.box[1] + it.box[3] * cy) / VELL.h);
      for (let j = 0; j < chipsOf(it); j++, k++) {
        const [x, y] = slot();
        const c = document.createElement('span'); c.className = 'fit__chip';
        c.title = unit(it.mat, it.waste);
        c.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px;background-image:url(${rawImg(it.mat)});background-position:${Math.random() * 100}% ${Math.random() * 100}%;--r:${(Math.random() * 60 - 30).toFixed(0)}deg`;
        pileEl.appendChild(c);
        if (REDUCED) continue;
        const dx = sx - x - s / 2 + (Math.random() - .5) * s * 2, dy = sy - y - s / 2 + (Math.random() - .5) * s * 2;
        c.animate([
          { transform: `translate(${dx}px,${dy}px) scale(.2) rotate(0deg)`, opacity: 0 },
          { transform: `translate(${dx * .55}px,${Math.min(dy * .55, dy) - s * 2.2}px) scale(.9) rotate(140deg)`, opacity: 1, offset: .45 },
          { transform: `translate(0,0) scale(1) rotate(var(--r))`, opacity: 1 }
        ], { duration: 900 + Math.random() * 300, delay: delay + j * 70, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'backwards' });
      }
    }
    const cap_ = document.createElement('p'); cap_.className = 'fit__pcap';
    cap_.innerHTML = '<span data-rec>Вот из чего этот образ</span><span data-bin>А это — на свалку</span>';
    cap_.style.setProperty('--d', (DOWN + 900) + 'ms');
    cap_.style.bottom = (s + (Math.ceil(row) + (col ? 1 : 0) - 1) * s * .72 + 6) + 'px';
    pileEl.appendChild(cap_);
  }
  let xrRun = 0;                       // номер запуска: если образ успели сменить, старая анимация останавливается
  async function xray(items) {
    const run = ++xrRun, alive = () => revealed && run === xrRun;
    xrEl.innerHTML = '';
    const xr = await xraySet();
    if (!alive()) return;
    maskAt(xr, 0); xrEl.appendChild(xr);
    const DOWN = 1700;
    pour(items, DOWN);
    await wipe(xr, 0, 1, DOWN);
    if (!alive()) return;
    await new Promise(r => setTimeout(r, REDUCED ? 0 : 900));
    if (!alive()) return;
    await wipe(xr, 1, 0, 1300);
    xrEl.innerHTML = '';
  }

  // «если так оденется город» — отдельной панелью: на широком экране справа, на телефоне вкладкой
  const CITY = [1000, 100000, 1000000];
  const big = n => n >= 1e6 ? fmt(Math.round(n / 1e5) / 10) + ' млн' : n >= 1e4 ? fmt(Math.round(n / 1e3)) + ' тыс.' : fmt(n);
  function bigWaste(it, k) {                      // [число, подпись]
    let n = it.waste * k, u = UNITS[it.mat];
    if (!Array.isArray(u)) {                      // граммы и килограммы — в тонны
      if (u.startsWith('г ')) { n /= 1e6; u = 'т ' + u.slice(2); } else if (u.startsWith('кг ')) { n /= 1e3; u = 'т ' + u.slice(3); }
      return [n >= 1e4 ? big(n) : fmt(Math.round(n * 10) / 10), u];
    }
    return n >= 1e4 ? [big(n), u[2]] : [fmt(n), plural(n, ...u)];
  }
  function city(k) {
    const items = wornItems(), water = items.reduce((s, it) => s + it.water, 0) * k, co2 = items.reduce((s, it) => s + it.co2, 0) * k;
    const pools = water / 2.5e6, cars = co2 / 2500;     // олимпийский бассейн ~2,5 млн л; машина за год ~2,5 т CO₂
    const w = pools >= 1 ? [fmt(Math.round(pools * 10) / 10), plural(Math.round(pools), 'олимпийский бассейн воды', 'олимпийских бассейна воды', 'олимпийских бассейнов воды')]
                         : [big(Math.round(water)), 'литров воды'];
    const e = cars >= 1 ? [big(Math.round(cars)), plural(Math.round(cars), 'машина: выхлоп за год', 'машины: выхлоп за год', 'машин: выхлоп за год')]
                        : [fmt(Math.round(co2)), 'кг CO₂'];
    $('#fitCityK').querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.k === k));
    $('#fitCityOut').innerHTML = `
      <p class="fit__sh"><span data-rec>Не попадут на свалку</span><span data-bin>Окажутся на свалке</span></p>
      <ul class="fit__sl">${items.map(it => { const [n, u] = bigWaste(it, k); return `<li><i style="background-image:url(${rawImg(it.mat)})"></i><b>${n}</b><span>${u}</span></li>`; }).join('')}</ul>
      <p class="fit__sh"><span data-rec>И ещё сэкономят за год</span><span data-bin>И уйдёт впустую за год</span></p>
      <div class="fit__st"><div><b>${w[0]}</b><span>${w[1]}</span></div><div><b>${e[0]}</b><span>${e[1]}</span></div></div>`;
  }
  function placeScale() {                          // на телефоне панель живёт внутри итога, иначе — на месте гардероба
    const to = isPhone() ? res : ward;
    if (scaleEl.parentNode !== to) to === res ? res.insertBefore(scaleEl, res.querySelector('.fit__end')) : ward.appendChild(scaleEl);
  }

  function setFate(f) {
    root.classList.toggle('is-bin', f === 'bin');
    res.classList.toggle('is-bin', f === 'bin');
    $('#fitFate').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
    if (CO) placeCo(false);                                   // карточки поменяли высоту — разложить заново
    if (f === 'bin') res.querySelectorAll('[data-bin] .fit__n').forEach((el, i) => setTimeout(() => countUp(el, +el.dataset.to, 1100), 150 + i * 150));
  }

  function reveal() {
    revealed = true; root.classList.add('is-revealed');
    const items = wornItems();
    const water = items.reduce((s, it) => s + it.water, 0), co2 = items.reduce((s, it) => s + it.co2, 0);
    const waste = items.map((it, i) => `<li class="fit__trash" style="--d:${.25 + i * .18}s">
        <span class="fit__ph" style="background-image:url(${rawImg(it.mat)})"></span>
        <span class="fit__tx"><b class="fit__n" data-to="${it.waste}">0</b><em>${unit(it.mat, it.waste)}</em>
        <i data-rec>→ ${it.name.split(' · ')[0].toLowerCase()}</i><i data-bin class="fit__rot">${rot(it.mat)}</i></span></li>`).join('');
    const years = water / 2 / 365;   // ~2 л воды в день пьёт человек
    const km = co2 / 0.17;          // ~170 г CO2 на км у легковой машины
    const longest = items.filter(it => ROT[it.mat]).sort((a, b) => ROT[b.mat] - ROT[a.mat])[0];
    res.dataset.tab = 'me';
    res.innerHTML = `
      <div class="fit__tab2" id="fitTab2" role="tablist"><button data-t="me" class="on">Мой образ</button><button data-t="all">Если все так</button></div>
      <div class="fit__fate" id="fitFate" role="tablist" aria-label="Что сделали с мусором">
        <button data-f="rec" class="on">♻ Сдали раздельно</button><button data-f="bin">🗑 Выбросили в общий бак</button></div>
      <p class="lbl fit__wl"><span data-rec>На твой образ ушло вместо свалки</span><span data-bin>Тот же мусор, но в общем баке</span></p>
      <ul class="fit__waste">${waste}</ul>
      <div class="fit__nums" data-rec>
        <div><span class="fit__n" data-to="${water}">0</span><small>литров воды сэкономлено</small><em>столько человек выпивает за ${fmt(Math.round(years * 10) / 10)} ${plural(Math.round(years), 'год', 'года', 'лет')}</em></div>
        <div><span class="fit__n" data-to="${Math.round(co2 * 10) / 10}">0</span><small>кг CO₂ не попало в воздух</small><em>как ${fmt(Math.round(km))} км на машине</em></div>
      </div>
      <div class="fit__nums" data-bin>
        ${longest ? `<div><span class="fit__n" data-to="${ROT[longest.mat]}">0</span><small>лет пролежит самое стойкое</small><em>${longest.name.split(' · ')[0].toLowerCase()}${ROT[longest.mat] >= 140 ? ` — это ${Math.round(ROT[longest.mat] / 72)} ${plural(Math.round(ROT[longest.mat] / 72), 'человеческая жизнь', 'человеческие жизни', 'человеческих жизней')}` : ''}</em></div>`
                  : `<div><span class="fit__n" data-to="${items.length}">0</span><small>${plural(items.length, 'вещь', 'вещи', 'вещей')} сгниют с метаном</small><em>метан греет планету в ~80 раз сильнее CO₂</em></div>`}
        <div><span class="fit__n" data-to="${water}">0</span><small>литров воды уйдёт на новую одежду</small><em>а этой — не будет</em></div>
      </div>
      <div class="fit__end"><button class="fit__again" id="fitAgain">↺ Переодеть</button>
      <p class="fit__note">Цифры примерные: сравниваем с такой же вещью из нового сырья.</p></div>`;
    pick.hidden = true; res.hidden = false;
    res.querySelectorAll('.fit__n').forEach((el, i) => { if (!el.closest('[data-bin]')) setTimeout(() => countUp(el, +el.dataset.to), 1300 + i * 200); });
    $('#fitAgain').onclick = hideResults;
    $('#fitFate').onclick = e => { const b = e.target.closest('button'); if (b) setFate(b.dataset.f); };
    scaleEl.innerHTML = `
      <header class="fit__wh2"><h3>А если так оденется</h3></header>
      <div class="fit__cityk" id="fitCityK">${CITY.map(k => `<button data-k="${k}">${big(k)} человек</button>`).join('')}</div>
      <div class="fit__cityo" id="fitCityOut"></div>`;
    scaleEl.hidden = false; placeScale();
    $('#fitCityK').onclick = e => { const b = e.target.closest('button'); if (b) city(+b.dataset.k); };
    $('#fitTab2').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      res.dataset.tab = b.dataset.t; res.scrollTop = 0;
      b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    };
    city(100000);
    xray(items);
    callouts(items);
  }
  // Выноски прямо на сцене: точка на вещи → линия → стеклянная карточка «из чего она».
  // Карточки сначала рисуются, потом меряются и раскладываются по свободному месту (не налезают
  // друг на друга, на панели и за край экрана). Клик — раскрыть «как делают»; соседи сдвигаются.
  const HEADC = 27;                                       // где линия входит в карточку (середина шапки)
  let CO = null;                                          // { rows: [{it, x, y, k, el}], gw, gh, ex, lim }
  function callouts(items) {
    const gw = girl.clientWidth, gh = girl.clientHeight, phone = innerWidth <= 900 || isFlat();
    const gr = girl.getBoundingClientRect();
    const side = it => phone && it.kind === 'bottom' ? 'r' : 'l';
    const ex = { l: gw * (phone ? .27 : .3), r: gw * .73 };
    // ширина — по свободному месту: слева до панели (на ПК) или до края экрана
    const panel = $('.fit__left').getBoundingClientRect();
    const rightPanel = ward.getBoundingClientRect();
    const leftWall = (isPhone() ? 8 : panel.right + 8) - gr.left, rightWall = (isFlat() ? rightPanel.left - 8 : innerWidth - 8) - gr.left;
    const W = { l: clamp(ex.l - leftWall, phone ? 104 : 140, phone ? 150 : 252), r: clamp(rightWall - ex.r, 104, phone ? 150 : 252) };
    ex.l = Math.max(ex.l, leftWall + W.l);              // тесно — карточка чуть заходит на фигуру, но не прячется под панель
    ex.r = Math.min(ex.r, rightWall - W.r);
    const rows = items.map(it => {
      const k = side(it);
      const cy = it.kind === 'dress' ? .4 : it.kind === 'top' ? .5 : it.kind === 'shoes' ? .55 : .3;
      const ax = k === 'r' ? .72 : .3;
      return { it, k, x: (it.box[0] + it.box[2] * ax) / VELL.w * gw, y: (it.box[1] + it.box[3] * cy) / VELL.h * gh };
    });
    let html = '<svg class="fit__lines" width="' + gw + '" height="' + gh + '"></svg>';
    rows.forEach((o, i) => {
      const { it, k } = o, m = MATERIALS[it.mat] || {}, d = (REDUCED ? 0 : 2.1) + i * .22;
      html += `<span class="fit__dot" style="left:${o.x}px;top:${o.y}px;--d:${d}s"></span>
        <button class="fit__co fit__co--${k}" style="${k === 'l' ? 'right' : 'left'}:${(k === 'l' ? gw - ex.l : ex.r).toFixed(1)}px;width:${W[k].toFixed(0)}px;--d:${d + .35}s" aria-expanded="false">
          <span class="fit__co-ph" style="background-image:url(${rawImg(it.mat)})"></span>
          <span class="fit__co-t">
            <span class="fit__co-n">${fmt(it.waste)}</span>
            <span class="fit__co-u">${unit(it.mat, it.waste)}</span>
            <span class="fit__co-s" data-rec>${it.name.split(' · ')[0]}</span><span class="fit__co-s fit__rot" data-bin>${rot(it.mat)}</span>
          </span>
          <span class="fit__co-x" aria-hidden="true"></span>
          <span class="fit__co-more">
            <span class="fit__co-how">${m.how || ''}</span>
            <span class="fit__co-m"><span>вода<b>${fmt(it.water)} л</b></span><span>CO₂<b>${fmt(it.co2)} кг</b></span></span>
            ${m.brand ? `<span class="fit__co-br">${m.brand}</span>` : ''}
          </span>
        </button>`;
    });
    pinsEl.innerHTML = html;
    const els = [...pinsEl.querySelectorAll('.fit__co')];
    rows.forEach((o, i) => { o.el = els[i]; o.d = (REDUCED ? 0 : 2.1) + i * .22; });
    CO = { rows, gw, gh, ex, lim: Math.min(gh, innerHeight - 10 - gr.top) };
    placeCo(true);
  }
  function placeCo(first) {
    const { rows, gw, gh, ex, lim } = CO;
    for (const k of ['l', 'r']) {
      const r = rows.filter(o => o.k === k).sort((a, b) => a.y - b.y);
      r.forEach(o => { o.h = o.el.offsetHeight; });
      r.forEach((o, i) => { o.top = Math.max(o.y - HEADC, i ? r[i - 1].top + r[i - 1].h + 10 : 4); });
      for (let i = r.length - 1; i >= 0; i--) {                       // снизу — не ниже края, поднимаем всю стопку
        const max = (i < r.length - 1 ? r[i + 1].top - 10 : lim - 4) - r[i].h;
        if (r[i].top > max) r[i].top = max;
      }
      r.forEach(o => { o.top = Math.max(4, o.top); o.el.style.top = o.top.toFixed(1) + 'px'; o.el.classList.remove('is-hid'); });
      // места не хватило (телефон, раскрытая карточка) — соседей, на которых она легла, прячем, пока она открыта
      const open = r.find(o => o.el.classList.contains('on'));
      if (open) r.forEach(o => { if (o !== open && o.top < open.top + open.h && o.top + o.h > open.top) o.el.classList.add('is-hid'); });
    }
    const svg = pinsEl.querySelector('.fit__lines');
    svg.setAttribute('viewBox', `0 0 ${gw} ${gh}`);
    const ds = rows.map(o => {
      const tx = ex[o.k], ty = o.top + Math.min(HEADC, o.h / 2), mx = o.x + (tx - o.x) * .5;
      return { d: `M${o.x.toFixed(1)} ${o.y.toFixed(1)} L${mx.toFixed(1)} ${ty.toFixed(1)} L${tx.toFixed(1)} ${ty.toFixed(1)}`, len: (Math.hypot(tx - o.x, ty - o.y) + 60).toFixed(0) };
    });
    if (first) svg.innerHTML = ds.map((x, i) => `<path class="is-new" d="${x.d}" style="--len:${x.len};--d:${rows[i].d}s"/>`).join('');
    [...svg.children].forEach((p, i) => p.classList.toggle('is-hid', rows[i].el.classList.contains('is-hid')));
    if (first) return;
    [...svg.children].forEach((p, i) => { p.classList.remove('is-new'); p.style.d = `path("${ds[i].d}")`; p.setAttribute('d', ds[i].d); });   // линия едет вместе с карточкой
  }
  pinsEl.addEventListener('click', e => {
    const c = e.target.closest('.fit__co'); if (!c || !CO) return;
    const open = !c.classList.contains('on');
    pinsEl.querySelectorAll('.fit__co').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-expanded', 'false'); });
    if (open) { c.classList.add('on'); c.setAttribute('aria-expanded', 'true'); }
    placeCo(false);
  });
  addEventListener('resize', () => { if (revealed) { placeScale(); callouts(wornItems()); } });
  function hideResults() {
    revealed = false; root.classList.remove('is-revealed');
    res.hidden = true; pick.hidden = false; scaleEl.hidden = true; pinsEl.innerHTML = ''; pileEl.innerHTML = ''; xrEl.innerHTML = '';
    CO = null; root.classList.remove('is-bin'); res.classList.remove('is-bin'); scan.style.opacity = 0;
  }
  goBtn.addEventListener('click', () => { if (!goBtn.disabled) reveal(); });

  renderGrid(); render();
})();
