/* =========================================================
   3. ТВОЯ ОЧЕРЕДЬ — сортировочная линия со сканером-шредером.
   Карточки с настоящим мусором едут по ленте к оранжевой линии и ждут.
   Зритель выбирает бак (кнопка, клавиши 1–4 или перетаскивание карточки на бак),
   карточка ныряет в бак и возвращается к сканеру:
   · верный бак — лента протаскивает карточку сквозь шредер: у линии она горит облаком
     пикселей и рвётся на куски из её же фото — ткань на длинные полосы-нитки, пластик
     и подошвы на хлопья, органика на крошку. Куски летят влево и раскладываются
     по кучкам веществ («ПЭТ-хлопья 84 %», «крышки ПП 12 %»…), сверху — во что это превратится;
   · бак не тот — бак трясётся, подсказка, карточка ждёт;
   · общий бак — всё в серую крошку и в одну кучу «смешанный мусор → полигон».
   Куски рисуются через drawImage (пиксели не читаются), поэтому анимация работает и при открытии
   index.html двойным кликом (file://). DOM + canvas, без библиотек. Килограммы и доли веществ — округлённые оценки.
   ========================================================= */
(function line() {
  const root = $('#final'); if (!root) return;

  const BINS = [
    { id: 'plastic', key: '1', name: 'Пластик', sub: 'бутылки, крышки', c: '#E9A800' },
    { id: 'textile', key: '2', name: 'Одежда и обувь', sub: 'даже рваные', c: '#6E5BEA' },
    { id: 'organic', key: '3', name: 'Органика', sub: 'очистки, гуща', c: '#2E9E62' },
    { id: 'mixed', key: '4', name: 'Общий бак', sub: 'всё — на свалку', c: '#4B5059' }
  ];
  const binById = Object.fromEntries(BINS.map(b => [b.id, b]));
  // shred: как рвёт шредер (fiber — полосы-нитки, flake — хлопья, crumb — крошка); sub — вещества: [название, %, цвет]
  const WASTE = [
    { name: 'Пластиковые бутылки', acc: 'пластиковые бутылки', img: 'img/stages/pet-1.webp', bin: 'plastic', gives: 'person-7-top', what: 'Флисовая кофта', kg: .6, shred: 'flake',
      sub: [['ПЭТ-хлопья', 84, '#9FD0EC'], ['крышки ПП', 12, '#2F6FD0'], ['этикетки', 4, '#F1EFE8']],
      how: 'Шредер рубит бутылки в хлопья — из них сделают нить и флисовую кофту.', rot: 'пролежат на свалке до 450 лет', years: 'до 450 лет' },
    { name: 'Ананасовые хвостики', acc: 'ананасовые хвостики', img: 'img/stages/pineapple-2.webp', bin: 'organic', gives: 'model-5-shoes', what: 'Кеды', kg: 1.2, shred: 'fiber',
      sub: [['сок и вода', 82, '#BFE2F5'], ['мякоть листа', 16, '#C9A43B'], ['волокно', 2, '#8DB34E']],
      how: 'Из листьев вычёсывают волокно — из него делают материал для кед.', rot: 'сгниют на свалке и выделят метан', years: 'гниют с метаном' },
    { name: 'Старые джинсы', acc: 'старые джинсы', img: 'img/stages/denim-1.webp', bin: 'textile', gives: 'model-1-bottom', what: 'Широкие джинсы', kg: .7, shred: 'fiber',
      sub: [['хлопок', 92, '#4E73AC'], ['эластан', 6, '#E9E5DA'], ['металл', 2, '#B79F72']],
      how: 'Шредер рвёт джинсы на волокно — из него спрядут нить для новых джинсов.', rot: 'будут гнить на свалке год и дольше', years: 'год и дольше' },
    { name: 'Кофейная гуща', acc: 'кофейную гущу', img: 'img/waste/coffee.webp', bin: 'organic', gives: 'person-7-bottom', what: 'Брюки-карго', kg: .9, shred: 'crumb',
      sub: [['клетчатка', 72, '#5E3E29'], ['белки', 14, '#8C6241'], ['масла', 14, '#C99A52']],
      how: 'Гущу сушат и мелют — порошок добавят в нить для брюк-карго.', rot: 'сгниёт на свалке и выделит метан', years: 'гниёт с метаном' },
    { name: 'Стоптанные кроссовки', acc: 'стоптанные кроссовки', img: 'img/waste/shoes.webp', bin: 'textile', gives: 'model-1-shoes', what: 'Кроссовки', kg: .9, shred: 'flake',
      sub: [['резиновая крошка', 55, '#3B3E44'], ['текстиль', 30, '#E6E5E0'], ['пена EVA', 15, '#C7C8C3']],
      how: 'Пару дробят в крошку — из неё отольют подошву новых кроссовок.', rot: 'пролежат на свалке до 40 лет', years: 'до 40 лет' },
    { name: 'Яблочные огрызки', acc: 'яблочные огрызки', img: 'img/waste/apple.webp', bin: 'organic', gives: 'person-8-shoes', what: 'Белые кеды', kg: 1.4, shred: 'crumb',
      sub: [['сок и вода', 82, '#BFE2F5'], ['волокно и пектин', 15, '#D7B067'], ['семечки', 3, '#5A3A22']],
      how: 'Огрызки сушат и мелют — получается «яблочная кожа» для кед.', rot: 'сгниют на свалке и выделят метан', years: 'гниют с метаном' },
    { name: 'Старые свитера', acc: 'старые свитера', img: 'img/stages/wool-1.webp', bin: 'textile', gives: 'model-3-top', what: 'Джемпер', kg: 1.1, shred: 'fiber',
      sub: [['шерсть', 70, '#9A4B36'], ['акрил', 28, '#D8C6AE'], ['нитки', 2, '#4F5157']],
      how: 'Свитера рвут на волокно — из новой пряжи свяжут джемпер.', rot: 'пролежат на свалке до 5 лет', years: 'до 5 лет' }
  ];
  const garment = w => 'img/items/' + w.gives + '.webp';
  const N = WASTE.length;
  const kgf = v => v.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const FALL = 3200;                // за сколько мс карточка проходит сквозь шредер

  const stage = $('#lnStage'), belt = $('#lnBelt'), twins = $('#lnTwins'), fx = $('#lnFx'), ctx = fx.getContext('2d');
  const msg = $('#lnMsg'), binsEl = $('#lnBins'), endEl = $('#lnEnd'), ctrl = $('#lnCtrl');
  const topEl = $('#lnTop'), game_ = $('#lnGame'), howEl = $('#lnHow');

  // значки на этикетках баков: бутылка, футболка, лист, крест
  const EMBLEM = {
    plastic: 'M47 58h8v5l4 5v19a3 3 0 0 1-3 3H46a3 3 0 0 1-3-3V68l4-5zM43 78h16',
    textile: 'M44 61l-9 6 4 9 5-2v16h14V74l5 2 4-9-9-6c0 4-3 6-7 6s-7-2-7-6z',
    organic: 'M39 89c-2-17 9-27 25-26 1 17-9 28-25 26zM40 89l16-17',
    mixed: 'M41 65l20 21M61 65L41 86'
  };
  // контейнер на колёсах в три четверти: колёса, корпус с боковой гранью и рёбрами жёсткости, бортик, крышка с ручкой
  const FRONT = 'M13 33H81L75.5 108Q75 113 70 113H24Q19 113 18.5 108Z';
  const SIDE = 'M81 33L92 28L85 102Q84.600 105 82 106.500L75 111Z';
  const binSvg = id => `<svg viewBox="0 0 100 124" aria-hidden="true">
      <ellipse cx="52" cy="117" rx="47" ry="7" fill="url(#lnGround)"/>
      <g class="ln__wheel"><circle cx="82" cy="108" r="9" fill="url(#lnTyre)"/><circle cx="82" cy="108" r="3.2" fill="#8A8E95"/></g>
      <path class="ln__can" d="${SIDE}"/><path d="${SIDE}" fill="#000" opacity=".34"/>
      <path class="ln__hole" d="M13 33L24 23H92L81 33Z"/>
      <path class="ln__can" d="${FRONT}"/><path d="${FRONT}" fill="url(#lnShade)"/><path d="${FRONT}" fill="url(#lnFall)"/>
      <path class="ln__groove" d="M25 48L28 104M69.500 48L66.500 104"/><path class="ln__glint" d="M26.600 48L29.600 104M71 48L68 104"/>
      <path class="ln__can" d="M10 30H83Q85 30 84.800 32L84 40Q83.800 42 82 42H12Q10.200 42 10 40L9.200 32Q9 30 10 30Z"/>
      <path d="M10 30H83Q85 30 84.800 32L84 40Q83.800 42 82 42H12Q10.200 42 10 40L9.200 32Q9 30 10 30Z" fill="url(#lnShade)"/>
      <path d="M11 42H83" stroke="#000" stroke-opacity=".3" stroke-width="1.600"/>
      <rect x="32" y="53" width="39" height="43" rx="7" fill="#fff" opacity=".95"/><rect x="32" y="53" width="39" height="43" rx="7" fill="url(#lnFall)" opacity=".35"/>
      <path class="ln__emb" d="${EMBLEM[id]}" transform="translate(.5 -1.5)"/>
      <g class="ln__wheel"><circle cx="21" cy="112" r="7.500" fill="url(#lnTyre)"/><circle cx="21" cy="112" r="2.600" fill="#8A8E95"/></g>
      <g class="ln__lid">
        <path d="M30 13H86Q89 13 90 16" fill="none" stroke="#2B2D31" stroke-width="4.500" stroke-linecap="round"/><path d="M31 12H85" stroke="#9A9EA5" stroke-width="1.200" stroke-linecap="round"/>
        <path class="ln__lidc" d="M8 28L22 17Q23.500 16 26 16H91Q95 16 93 19L84 28Z"/><path d="M8 28L22 17Q23.500 16 26 16H91Q95 16 93 19L84 28Z" fill="url(#lnTop)"/>
        <path d="M21 25L30 19.500H80L75 25Z" fill="#000" opacity=".12"/>
        <path class="ln__lidc" d="M7 28H84Q86 28 85.800 30L85.500 33Q85.300 34.500 83.500 34.500H9Q7.200 34.500 7 33L6.600 30Q6.400 28 7 28Z"/><path d="M7 28H84Q86 28 85.800 30L85.500 33Q85.300 34.500 83.500 34.500H9Q7.200 34.500 7 33L6.600 30Q6.400 28 7 28Z" fill="url(#lnShade)"/>
        <path class="ln__lidc" d="M84 28L93 19L94 22Q94.200 23.500 93 25L85.500 33Z"/><path d="M84 28L93 19L94 22Q94.200 23.500 93 25L85.500 33Z" fill="#000" opacity=".3"/>
        <path d="M9 28.800H83" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/>
      </g>
    </svg>`;
  // общие заливки: блик слева, тень справа и к земле, мягкая тень под колёсами
  const shade = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <linearGradient id="lnShade" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".16" stop-color="#fff" stop-opacity=".34"/>
        <stop offset=".3" stop-color="#fff" stop-opacity=".06"/><stop offset=".72" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient>
      <linearGradient id="lnFall" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>
      <linearGradient id="lnTop" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".05"/></linearGradient>
      <radialGradient id="lnTyre" cx=".38" cy=".34" r=".7"><stop offset="0" stop-color="#5A5D63"/><stop offset=".55" stop-color="#26282C"/><stop offset="1" stop-color="#0E0F11"/></radialGradient>
      <radialGradient id="lnGround"><stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    </defs></svg>`;
  root.insertAdjacentHTML('beforeend', shade);
  binsEl.innerHTML = BINS.map(b => `
    <button class="ln__bin" data-bin="${b.id}" style="--c:${b.c}">
      ${binSvg(b.id)}<span class="ln__bt"><b class="ln__bn">${b.name}</b><span class="ln__bs">${b.sub}</span></span><kbd>${b.key}</kbd>
    </button>`).join('');
  const slotsEl = $('#lnSlots');
  slotsEl.innerHTML = WASTE.map(() => '<li></li>').join('');
  function ticks() {                       // ячейки гардероба: номер → вещь (или перечёркнутая, если на свалку)
    if (cur < N) { const el = $('#lnFate'), t = WASTE[cur].years; if (el.textContent !== t) { el.textContent = t; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } }
    [...slotsEl.children].forEach((li, i) => {
      const f = results[i], done = i < cur && f;
      li.className = done ? 'is-' + f : i === cur ? 'is-cur' : '';
      li.title = done ? (f === 'ok' ? WASTE[i].what : WASTE[i].what + ' — на свалке') : WASTE[i].name;
      if (!done) li.textContent = i + 1;
      else if (!li.firstElementChild) li.innerHTML = `<img src="${garment(WASTE[i])}" alt="${li.title}" draggable="false">`;
    });
  }
  const binEls = [...binsEl.children];

  // ---- геометрия ----
  let W = 0, H = 0, cw = 0, ch = 0, S = 0, LX = 0, CY = 0, TOP = 0, DPR = 1, phone = false, flat = false;
  const OVER = 60;            // запас холста под сценой, чтобы летящие куски не обрезались
  function measure() {
    W = stage.offsetWidth; H = stage.offsetHeight;
    flat = matchMedia('(max-height: 520px) and (orientation: landscape)').matches;      // телефон боком
    phone = innerWidth <= 900 && !flat;
    const bar = topEl.offsetTop + topEl.offsetHeight;         // низ белой полосы сверху
    root.style.setProperty('--bar', bar + 'px');
    root.style.setProperty('--dock', ctrl.offsetHeight + 'px');       // высота панели баков (на телефоне она снизу)
    let above, below, half;
    if (phone) {                                       // полоса сверху, баки снизу
      LX = Math.round(W / 2); half = W / 2 - 18; above = bar + (H < 620 ? 8 : 18); below = ctrl.offsetHeight + (H < 620 ? 50 : 70);
    } else {                                           // баки справа — линия сканера по центру свободного места
      LX = Math.round(ctrl.offsetLeft / 2); half = LX - 12; above = bar + (flat ? 8 : 38); below = flat ? 36 : 82;
    }
    root.style.setProperty('--lx', LX + 'px');
    const maxW = Math.max(80, half - (phone || flat ? 34 : 70));   // слева помещается «двойник», справа видна стопка очереди
    ch = Math.round(clamp(Math.min(H - above - below, maxW / .74), 110, 500)); cw = Math.round(ch * .74);
    S = cw + (phone ? 26 : 56);
    TOP = Math.round(above + Math.max(0, (H - below - above - ch) / 2)); CY = TOP + ch / 2;
    DPR = Math.min(2, devicePixelRatio || 1);
    fx.width = W * DPR; fx.height = (H + OVER) * DPR; fx.style.width = W + 'px'; fx.style.height = (H + OVER) + 'px';
    for (const el of [belt, twins, stage]) { el.style.setProperty('--cw', cw + 'px'); el.style.setProperty('--ch', ch + 'px'); }
    stage.style.setProperty('--cy', CY + 'px'); stage.style.setProperty('--top', TOP + 'px');
    root.classList.toggle('no-land', LX + 22 - S < 200);      // слева тесно — плашка «Свалка отступила» легла бы на карточку
    stage.style.setProperty('--slot', (LX + 22 - S) + 'px');          // ровно туда, куда приедет «двойник» с составом
  }

  // ---- картинки карточек: «cover» в размер карточки, чтобы куски резались из того, что видно ----
  const imgs = {};
  const load = src => imgs[src] || (imgs[src] = new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; }));
  // холст не читаем (getImageData запрещён на file://) — только рисуем из него куски
  function bitmap(im, gray) {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    g.fillStyle = '#9AA0A8'; g.fillRect(0, 0, cw, ch);
    if (im) {
      if (gray) g.filter = 'grayscale(1) brightness(1.08)';
      const k = Math.max(cw / im.width, ch / im.height), iw = im.width * k, ih = im.height * k;
      g.drawImage(im, (cw - iw) / 2, (ch - ih) / 2, iw, ih);
    }
    return c;
  }

  // ---- карточки и их «кучки веществ» слева ----
  let cards = [];            // {i, el, tw, cv, fate, bm, col, piles, away}
  function makeCard(i) {
    const w = WASTE[i], el = document.createElement('figure');
    el.className = 'ln__card ln__card--waste';
    el.innerHTML = `<span class="ln__ph" style="background-image:url(${w.img})"></span>
      <figcaption><span class="lbl">${String(i + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}</span><b>${w.name}</b></figcaption>`;
    belt.appendChild(el);
    const tw = document.createElement('div'); tw.className = 'ln__twin'; twins.appendChild(tw);
    const c = { i, el, tw, fate: null, away: false }; cards.push(c); bindDrag(c); return c;
  }
  function fillTwin(c, ok) {
    const w = WASTE[c.i];
    c.subs = (ok ? w.sub : [['смесь', 100, '#7D828A']]).map(([n, p, col]) => ({ n, p, col }));
    c.tw.classList.toggle('is-lost', !ok);
    c.tw.innerHTML = `
      <canvas class="ln__tcv"></canvas>
      <div class="ln__tg"><span style="background-image:url(${garment(w)})"></span>
        <p><i>${ok ? 'станет' : 'не станет'}</i><b>${ok ? w.what : `<s>${w.what}</s>`}</b></p></div>
      <ul class="ln__tl">${c.subs.map(s => `<li style="--c:${s.col}"><i></i><span>${s.n}</span><b>${s.p}%</b></li>`).join('')}</ul>
      ${ok ? '' : `<p class="ln__tdump">→ полигон · ${w.years}</p>`}`;
    c.pct = [...c.tw.querySelectorAll('.ln__tl b')];
    const cv = c.tw.querySelector('canvas'); cv.width = cw * DPR; cv.height = ch * DPR;
    c.cv = cv.getContext('2d'); c.cv.setTransform(DPR, 0, 0, DPR, 0, 0);
    // кучки: ширина по доле вещества (но не уже 22 %), стоят на «столе» над списком состава
    const row = phone || ch < 300 ? 15 : ch < 400 ? 21 : 27;
    c.tw.style.setProperty('--row', row + 'px');
    const base = ch - c.subs.length * row - 16, sh = c.subs.map(s => Math.max(.22, s.p / 100)), tot = sh.reduce((a, b) => a + b, 0);
    const maxH = Math.max(30, base - Math.min(140, cw * .34 + 30));
    let x0 = 8;
    c.piles = sh.map(v => { const wdt = v / tot * (cw - 16), pl = { cx: x0 + wdt / 2, hw: wdt / 2 - 4, base, maxH, h: new Float32Array(Math.ceil(cw / 3) + 2) }; x0 += wdt; return pl; });
  }

  // ---- лента: одно смещение off на всё ----
  let off = 0, offT = 0, cross = null;
  const baseX = i => LX + 22 + i * S;
  function layout() {
    if (root.classList.contains('is-end')) return;
    for (const c of cards) {
      const x = baseX(c.i) - off;
      const back = clamp((x - (LX + 22)) / S, 0, 5);
      const sc = 1 - Math.min(back, 3) * .09, el = c.el;
      const xd = back > 0 ? LX + 22 + Math.min(back, 3) * (phone ? 18 : 54) : x;          // на экране: стопка за текущей
      const cut = clamp(LX - x, 0, cw);
      el.style.transform = back > .001 ? `translate3d(${xd.toFixed(1)}px, ${TOP}px, 0) scale(${sc.toFixed(3)})` : `translate3d(${x.toFixed(1)}px, ${TOP}px, 0)`;
      el.classList.toggle('is-queued', back > .5);
      el.style.setProperty('--fade', Math.min(.75, back * .34).toFixed(3));
      el.style.opacity = clamp(3.2 - back, 0, 1).toFixed(3);
      el.style.zIndex = 50 - Math.round(back * 10);
      if (cut > 0) {
        el.style.clipPath = `inset(-2px -2px -2px ${cut.toFixed(1)}px)`;
        const m = `linear-gradient(90deg, transparent ${cut.toFixed(1)}px, #000 ${(cut + 18).toFixed(1)}px)`;
        el.style.webkitMaskImage = m; el.style.maskImage = m;
      } else { el.style.clipPath = ''; el.style.webkitMaskImage = el.style.maskImage = ''; }
      el.style.visibility = (c.away || cut >= cw || back > 3.1) ? 'hidden' : '';
      c.tw.style.transform = `translate3d(${x.toFixed(1)}px, ${TOP.toFixed(1)}px, 0)`;
      const old = clamp((LX + 22 - S - x) / S, 0, 1);                  // ушёл дальше своего места — тает
      c.tw.style.opacity = (1 - old).toFixed(3);
      c.tw.style.visibility = c.fate && cut > 0 && old < 1 ? 'visible' : 'hidden';
      c.tw.style.clipPath = `inset(-30px ${(cw - cut).toFixed(1)}px -30px -30px)`;
    }
  }

  // ---- шредер: куски из фото карточки ----
  let pieces = [], sparks = [];
  const COLW = () => Math.max(7, Math.round(cw / 34));
  function pickSub(c) { let r = Math.random() * 100; for (let j = 0; j < c.subs.length; j++) { r -= c.subs[j].p; if (r <= 0) return j; } return c.subs.length - 1; }
  function shredColumn(c, col, now) {          // столбец карточки шириной COLW прошёл линию
    const w = WASTE[c.i], kind = c.fate === 'lost' ? 'crumb' : w.shred, cwid = COLW(), sx = col * cwid;
    const u = Math.max(1, cw / 250), seg = (kind === 'fiber' ? [26, 52] : kind === 'flake' ? [9, 17] : [6, 11]).map(v => v * u);
    for (let y = 0; y < ch;) {
      const h = seg[0] + Math.random() * (seg[1] - seg[0]);
      if (Math.random() < (kind === 'fiber' ? .92 : .7)) {
        const j = pickSub(c), pile = c.piles[j];
        const lx = clamp(pile.cx + (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * pile.hw, 5, cw - 5);
        const pw = kind === 'fiber' ? 2.4 + Math.random() * 2 : kind === 'flake' ? cwid * (.9 + Math.random() * .8) : 3.5 + Math.random() * 4;
        const ph = kind === 'crumb' ? pw : h;
        const cpy = Math.min(30 + Math.random() * 90, TOP + ch + 24 - (TOP + y + h / 2));        // не улетать ниже сцены
        pieces.push({ c, j, kind, t0: now + Math.random() * 140, dur: 950 + Math.random() * 750,
          ix: clamp(sx + cwid / 2 - pw / 2, 0, cw - pw), iy: clamp(y + h / 2 - ph / 2, 0, Math.max(0, ch - ph)),   // откуда вырезан из фото
          w: pw, h: ph, sy: TOP + y + h / 2, lx, cpx: -(50 + Math.random() * 150), cpy,
          r0: (Math.random() - .5) * .6, vr: (Math.random() - .5) * (kind === 'fiber' ? 9 : 15), curl: (Math.random() - .5) * 1.5 });
      }
      y += h;
    }
  }
  function drawPiece(g, p, tint, x, y, w, h) {          // кусок фото + подкраска в цвет вещества
    g.drawImage(p.c.bm, p.ix, p.iy, p.w, p.h, x, y, w, h);
    if (tint > 0) { const a = g.globalAlpha; g.globalAlpha = a * tint; g.fillStyle = p.c.subs[p.j].col; g.fillRect(x, y, w, h); g.globalAlpha = a; }
  }
  function landPiece(p) {           // кусок лёг в свою кучку на «столе» двойника
    const pile = p.c.piles[p.j], b = clamp(Math.round(p.lx / 3), 0, pile.h.length - 1);
    const y = pile.base - pile.h[b];
    const add = (p.kind === 'fiber' ? 1.25 : p.kind === 'flake' ? .75 : .65) * (phone ? 1.2 : 1) * (ch / 300);
    for (let q = -4; q <= 4; q++) { const t = b + q; if (t >= 0 && t < pile.h.length) pile.h[t] = Math.min(pile.maxH, pile.h[t] + add * (1 - Math.abs(q) / 5)); }
    const g = p.c.cv; g.save(); g.translate(p.lx, y);
    g.rotate(p.kind === 'fiber' ? 1.57 + (Math.random() - .5) * 1.3 : Math.random() * 3);
    const w = p.w, h = p.kind === 'fiber' ? p.h * .42 : p.h * .62;
    drawPiece(g, p, .62, -w / 2, -h / 2, w, h);
    g.restore();
  }

  const easeOut = t => 1 - Math.pow(1 - t, 3);
  // облако пикселей у самой линии — тонкое, чтобы главным был разрыв на куски
  const HOT = ['#FF4A12', '#FF5A1F', '#FF6B2C', '#FF8A3D', '#FFB06A', '#FFD9B5', '#FFF3E6'];
  const ASH = ['#3E4249', '#4B5059', '#5B6069', '#6E737C', '#9298A1', '#C4C8CE', '#ECEEF1'];
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function drawFx(now, dt) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H + OVER);
    const t = now / 1000;
    for (const c of cards) {
      if (!c.fate) continue;
      const x = baseX(c.i) - off, cut = LX - x;
      if (cut <= 0 || x + cw <= LX) continue;
      const pal = c.fate === 'ok' ? HOT : ASH;
      const g = ctx.createLinearGradient(LX, 0, LX + 110, 0);
      g.addColorStop(0, c.fate === 'ok' ? 'rgba(255,96,40,.4)' : 'rgba(90,96,105,.36)'); g.addColorStop(1, 'rgba(255,96,40,0)');
      ctx.fillStyle = g; ctx.fillRect(LX, TOP, Math.min(110, x + cw - LX), ch);
      const R = .16 * cw, rows = Math.ceil(ch / 3), g0 = Math.max(0, Math.floor(cut / 3)), g1 = Math.min(Math.ceil(cw / 3), Math.ceil((cut + R) / 3));
      for (let gx = g0; gx < g1; gx++) {
        const sx = x + gx * 3, d = sx - LX; if (d < 0) continue;
        const p = Math.pow(1 - d / R, 1.7);
        for (let row = -4; row < rows + 4; row++) {
          const inside = row >= 0 && row < rows;
          if (hash(gx, row, c.i) >= (inside ? p * .9 : p * .14)) continue;
          if (!REDUCED && hash(gx, row, Math.floor(t * 9) + 97) < .22) continue;
          const h2 = hash(row, gx, c.i + 31);
          ctx.fillStyle = d < 8 ? pal[4 + Math.floor(h2 * 3)] : pal[Math.floor(h2 * h2 * 7)];
          const s = 1.1 + h2 * 1.5; ctx.fillRect(sx, TOP + row * 3, s, s);
        }
      }
      if (!REDUCED) for (let k = 0; k < 2; k++) if (Math.random() < .7) sparks.push({ x: LX - 4 + Math.random() * 10, y: TOP + Math.random() * ch, vx: -40 - Math.random() * 90, vy: (Math.random() - .5) * 60,
        s: .8 + Math.random() * 1.6, life: .25 + Math.random() * .6, c: pal[Math.floor(Math.random() * 7)] });
    }
    // куски из шредера
    for (const p of pieces) {
      if (p.done || now < p.t0) continue;
      const k = Math.min(1, (now - p.t0) / p.dur), e = easeOut(k);
      const tx = baseX(p.c.i) - off + p.lx, pile = p.c.piles[p.j];
      const ty = TOP + pile.base - pile.h[clamp(Math.round(p.lx / 3), 0, pile.h.length - 1)];
      // квадратичная кривая: от линии с разлётом влево-вниз — к своей кучке
      const sx = LX - 2, cx = sx + p.cpx, cy = p.sy + p.cpy, u = 1 - e;
      const px = u * u * sx + 2 * u * e * cx + e * e * tx, py = u * u * p.sy + 2 * u * e * cy + e * e * ty;
      const tint = Math.max(0, k - .25) * .83;
      const a = p.r0 + p.vr * k * (1 - k * .5) + (p.kind === 'fiber' ? e * 1.4 : 0);
      const ca = Math.cos(a), sa = Math.sin(a);
      ctx.setTransform(DPR * ca, DPR * sa, -DPR * sa, DPR * ca, DPR * px, DPR * py);
      if (p.kind === 'fiber') {         // полоса-нитка: в начале длинная (из-под ножей), к концу сворачивается
        const L = p.h * (1 - e * .55);
        drawPiece(ctx, p, tint, -p.w / 2, -L / 2, p.w, L / 2); ctx.rotate(p.curl * e); drawPiece(ctx, p, tint, -p.w / 2, 0, p.w, L / 2);
      } else { const h = p.h * (1 - e * .38); drawPiece(ctx, p, tint, -p.w / 2, -h / 2, p.w, h); }
      if (k >= 1) { p.done = true; landPiece(p); }
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    pieces = pieces.filter(p => !p.done);
    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; ctx.globalAlpha = Math.min(1, s.life * 2.2); ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, s.s, s.s); }
    ctx.globalAlpha = 1;
    return sparks.length > 0 || pieces.length > 0;
  }

  // ---- килограммы в левой панели: сколько спасено и сколько уехало на свалку ----
  let saved = 0, savedKg = 0, lostKg = 0;
  function counter(addKg = 0, fate = '') {
    $('#lnOk').textContent = kgf(savedKg + (fate === 'ok' ? addKg : 0));
    $('#lnLost').textContent = kgf(lostKg + (fate === 'lost' ? addKg : 0));
    $('#lnSaved').textContent = `${saved} из ${N}`;
    // граница «свалка → поле»: во время переработки ползёт вместе с карточкой
    const done = saved + (fate === 'ok' && addKg > 0 && cur < N ? addKg / WASTE[cur].kg : 0), pct = Math.round(done / N * 100);
    root.style.setProperty('--clean', (done ? 8 + done / N * 108 : -9).toFixed(1) + '%');
    $('#lnLand').innerHTML = `<span>Свалка отступила</span><b>${pct} %</b><i></i>`;
    $('#lnOkBox').classList.toggle('is-live', fate === 'ok' && addKg > 0);
    $('#lnLostBox').classList.toggle('is-live', fate === 'lost' && addKg > 0);
  }

  // ---- цикл ----
  let raf = 0, last = 0;
  const easeIO = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function frame(now) {
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (cross) {
      const k = clamp((now - cross.t0) / cross.dur, 0, 1);
      off = cross.from + (cross.to - cross.from) * easeIO(k);
      const c = cross.c, cx = baseX(c.i) - off, cut = clamp(LX - cx, 0, cw);
      const cols = Math.floor(cut / COLW());
      while (c.col < cols) shredColumn(c, c.col++, now);
      counter(WASTE[c.i].kg * cut / cw, c.fate);
      c.pct.forEach((el, j) => { el.textContent = Math.round(c.subs[j].p * clamp(k * 1.15, 0, 1)) + '%'; });
      if (k >= 1) { off = cross.to; while (c.col < Math.ceil(cw / COLW())) shredColumn(c, c.col++, now); const done = cross.done; cross = null; done(); }
    } else {
      off += (offT - off) * (REDUCED ? 1 : 1 - Math.exp(-dt * 6));
      if (Math.abs(offT - off) < .3) off = offT;
    }
    layout();
    const busyFx = drawFx(now, dt);
    if (cross || off !== offT || busyFx) raf = requestAnimationFrame(frame); else { raf = 0; last = 0; }
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  // ---- летающая копия карточки: лежит поверх всего экрана, поэтому нигде не обрезается ----
  const rel = el => { const r = el.getBoundingClientRect(), o = root.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const home = () => { const s = stage.getBoundingClientRect(), o = root.getBoundingClientRect(); return { x: s.left - o.left + LX + 22, y: s.top - o.top + TOP }; };
  const tf = (x, y, s = 1, r = 0) => `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`;
  // положение копии, при котором её центр окажется в точке (x, y) с масштабом s
  const at = (x, y, s, r = 0) => tf(x - cw / 2, y - ch / 2, s, r);
  const atHome = () => { const p = home(); return at(p.x + cw / 2, p.y + ch / 2, 1); };
  function lift(c) {                       // оторвать карточку от ленты
    const el = c.el.cloneNode(true), p = home();
    el.className = 'ln__card ln__card--waste ln__fly';
    el.style.cssText = `--cw:${cw}px;--ch:${ch}px;transform:${tf(p.x, p.y)}`;
    root.appendChild(el); c.away = true; c.el.style.visibility = 'hidden';
    return el;
  }
  function putBack(c, el) { el.remove(); c.away = false; layout(); }
  function fly(el, to, dur, easing = 'cubic-bezier(.45, .05, .2, 1)') {      // плавно перелететь из текущего положения
    const from = el.style.transform;
    el.style.transform = to;
    if (REDUCED) return Promise.resolve();
    const a = el.animate([{ transform: from }, { transform: to }], { duration: dur, easing });
    return Promise.race([a.finished.catch(() => {}), wait(dur + 150)]);
  }
  function recentre(el) {                  // перенести точку масштабирования в центр, не сдвигая картинку
    const r = rel(el), s = parseFloat((el.style.transform.match(/scale\(([\d.]+)/) || [0, 1])[1]);
    const rot = parseFloat((el.style.transform.match(/rotate\((-?[\d.]+)/) || [0, 0])[1]);
    el.style.transformOrigin = '50% 50%';
    el.style.transform = at(r.x + r.w / 2, r.y + r.h / 2, s, rot);
  }
  async function intoBin(el, binEl) {      // карточка ныряет в бак…
    const b = rel(binEl.querySelector('svg')), x = b.x + b.w / 2, y = b.y + b.h / 2;
    binEl.classList.add('is-open');
    await fly(el, at(x, y - 20, .2, -8), 430);
    el.classList.add('is-in');
    await fly(el, at(x, y, .05, 4), 230, 'cubic-bezier(.5, 0, 1, .6)');
    binEl.classList.remove('is-open'); binEl.classList.add('is-gulp');
    await wait(300);
  }
  async function toScanner(el, binEl) {    // …и из бака уезжает на сканер
    el.classList.remove('is-in'); binEl.classList.remove('is-gulp');
    await fly(el, atHome(), 640, 'cubic-bezier(.3, .9, .25, 1)');
  }

  // ---- перетаскивание карточки на бак ----
  let over = null, drag = null;
  const binAt = (x, y) => {                // ближайший бак под курсором (с запасом по краям)
    let best = null, d = Infinity;
    for (const b of binEls) {
      const r = b.getBoundingClientRect();
      const px = phone ? 8 : 60, py = phone ? 40 : 6;
      if (x < r.left - px || x > r.right + 20 || y < r.top - py || y > r.bottom + 8) continue;
      const q = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (q < d) { d = q; best = b; }
    }
    return best;
  };
  function setOver(b) {
    b = b || null; if (over === b) return;
    if (over) over.classList.remove('is-over');
    over = b; if (over) over.classList.add('is-over');
    if (drag && drag.el) drag.el.classList.toggle('is-over-bin', !!b);
  }
  function dragFrame() {                    // копия догоняет курсор, наклоняется по скорости и уменьшается над баком
    const d = drag; if (!d || !d.el) return;
    const k = REDUCED ? 1 : .34;
    const vx = (d.tx - d.x) * k; d.x += vx; d.y += (d.ty - d.y) * k;
    d.s += ((over ? (phone ? .34 : .26) : 1.03) - d.s) * (REDUCED ? 1 : .22);
    d.r += (clamp(vx * .55, -13, 13) - d.r) * .2;
    d.el.style.transform = tf(d.x, d.y, d.s, d.r);
    d.raf = requestAnimationFrame(dragFrame);
  }
  const dragEvents = (on) => { const f = on ? addEventListener : removeEventListener; f('pointermove', onMove); f('pointerup', onUp); f('pointercancel', onUp); f('blur', onUp); };
  function bindDrag(c) {
    c.el.addEventListener('pointerdown', e => {
      if (busy || drag || c.i !== cur || e.button > 0) return;
      e.preventDefault();
      const r = rel(c.el), o = root.getBoundingClientRect();
      drag = { c, id: e.pointerId, sx: e.clientX, sy: e.clientY, gx: e.clientX - o.left - r.x, gy: e.clientY - o.top - r.y, el: null };   // gx, gy — за какую точку взяли
      dragEvents(true);
    });
  }
  function onMove(ev) {
    const d = drag; if (!d || ev.pointerId !== d.id) return;
    if (!d.el) {
      if (Math.hypot(ev.clientX - d.sx, ev.clientY - d.sy) < 6) return;
      const p = home();
      d.el = lift(d.c); d.el.classList.add('is-drag'); d.el.style.transformOrigin = `${d.gx}px ${d.gy}px`;   // уменьшается «к пальцу»
      Object.assign(d, { x: p.x, y: p.y, s: 1, r: 0 });
      root.classList.add('is-dragging');
      if (msg.classList.contains('is-no')) ask();        // новая попытка — снова вопрос, а не старый отказ
      d.raf = requestAnimationFrame(dragFrame);
    }
    const o = root.getBoundingClientRect();
    d.tx = ev.clientX - o.left - d.gx; d.ty = ev.clientY - o.top - d.gy;
    setOver(binAt(ev.clientX, ev.clientY));
  }
  async function onUp(ev) {
    const d = drag; if (!d || (ev.type !== 'blur' && ev.pointerId !== d.id)) return;
    dragEvents(false);
    if (!d.el) { drag = null; return; }
    cancelAnimationFrame(d.raf);
    const b = ev.type === 'pointerup' ? binAt(ev.clientX, ev.clientY) : null;
    root.classList.remove('is-dragging');
    setOver(null); drag = null;
    recentre(d.el);
    if (b) { choose(b.dataset.bin, d.el); return; }
    busy = true;                                   // мимо баков — карточка возвращается на ленту
    const run = game;
    await fly(d.el, atHome(), 480, 'cubic-bezier(.3, 1.3, .5, 1)');
    if (run !== game) return;
    putBack(d.c, d.el); busy = false;
    if (resized) relayout();
  }

  async function collect(c) {               // миниатюра вещи летит из «двойника» в свою ячейку
    const from = rel(c.tw.querySelector('.ln__tg span')), to = rel(slotsEl.children[c.i]);
    if (REDUCED || !from.w || !to.w) return;
    const el = document.createElement('i'); el.className = 'ln__token';
    el.style.cssText = `width:${from.w}px;height:${from.h}px;background-image:url(${garment(WASTE[c.i])});transform-origin:0 0;transform:translate(${from.x}px,${from.y}px)`;
    root.appendChild(el);
    await fly(el, `translate(${to.x}px, ${to.y}px) scale(${(to.w / from.w).toFixed(3)}, ${(to.h / from.h).toFixed(3)})`, 620, 'cubic-bezier(.55, -.15, .25, 1)');
    el.remove();
  }

  // ---- ход игры ----
  let cur = 0, mistakes = 0, busy = false, results = [], resized = false;
  const step = n => { root.dataset.step = n; };
  function say(html, kind = '') { msg.className = 'ln__msg ' + kind; msg.innerHTML = `<span><i></i><span>${html}</span></span>`; }
  function ask() {
    if (cur >= N) return;
    step(2);
    say(`Куда выбросить <b>${WASTE[cur].acc}</b>?`, 'is-ask'); ticks();
  }
  const wait = ms => new Promise(r => setTimeout(r, REDUCED ? 0 : ms));
  async function choose(binId, held) {          // held — копия карточки, которую отпустили над баком
    const c = cards.find(x => x.i === cur);
    if (cur >= N || busy || drag || !c) {
      if (held) { held.remove(); if (c) { c.away = false; layout(); } }
      if (busy) { msg.classList.add('is-wait'); setTimeout(() => msg.classList.remove('is-wait'), 600); }
      return;
    }
    const w = WASTE[cur], binEl = binEls.find(b => b.dataset.bin === binId), run = game;
    busy = true; root.classList.add('is-busy');
    binEls.forEach(b => b.classList.remove('is-no'));
    const flyer = held || lift(c);
    let done_ = false;
    try {
      if (binId !== w.bin && binId !== 'mixed') {              // не тот бак: он трясётся, карточка возвращается
        mistakes++;
        say(`<b>Не сюда.</b> ${w.name} — в бак «${binById[w.bin].name}». Попробуй ещё.`, 'is-no');
        void binEl.offsetWidth; binEl.classList.add('is-no');
        setTimeout(() => binEl.classList.remove('is-no'), 1300);
        const b = rel(binEl);
        if (!held) await fly(flyer, at(phone ? b.x + b.w / 2 : b.x - 24, phone ? b.y - 30 : b.y + b.h / 2, .24, -8), 430);
        await wait(260);
        await fly(flyer, atHome(), 520, 'cubic-bezier(.3, 1.3, .5, 1)');
        putBack(c, flyer);
        c.el.classList.remove('is-no'); void c.el.offsetWidth; c.el.classList.add('is-no');
        return;
      }
      step(3);
      const ok = binId === w.bin;
      const im = await load(w.img);
      binEl.classList.add(ok ? 'is-yes' : 'is-dump');
      say(ok ? `<b>Верно.</b> ${w.how}` : `<b>На свалку.</b> ${w.name} ${w.rot}.`, ok ? 'is-yes' : 'is-dump');
      await intoBin(flyer, binEl);
      root.classList.add(ok ? 'is-scan-ok' : 'is-scan-bad');
      await toScanner(flyer, binEl);
      c.fate = ok ? 'ok' : 'lost'; results[cur] = c.fate; c.col = 0;
      c.bm = bitmap(im, !ok);
      fillTwin(c, ok);
      putBack(c, flyer);
      root.classList.add('has-made', 'is-shred');
      await new Promise(done => { cross = { c, t0: performance.now(), dur: REDUCED ? 10 : FALL, from: off, to: (cur + 1) * S, done }; kick(); });
      offT = off;
      if (ok) { saved++; savedKg += w.kg; } else lostKg += w.kg;
      counter();
      root.classList.remove('is-shred');
      await wait(1500);                     // дать кускам долететь до кучек и рассмотреть состав
      if (run === game && ok) await collect(c);
      done_ = true;
    } catch (err) {                         // что бы ни случилось — лента не должна застрять
      console.error(err); cross = null; flyer.remove(); c.away = false;
      if (c.fate) { done_ = true; offT = off = (cur + 1) * S; }
      layout();
    } finally {
      if (run === game) {
        if (done_) cur++;
        binEls.forEach(b => b.classList.remove('is-yes', 'is-dump', 'is-open', 'is-gulp'));
        root.classList.remove('is-scan-ok', 'is-scan-bad', 'is-shred', 'is-busy');
        busy = false; ticks();
        if (resized) relayout();
      }
    }
    if (!done_ || run !== game) return;     // после промаха вопрос и подсказка остаются
    if (cur >= N) { busy = true; await wait(300); finish(); busy = false; } else ask();
  }
  binEls.forEach(b => b.addEventListener('click', () => choose(b.dataset.bin)));
  ctrl.addEventListener('keydown', e => { if (e.key === ' ') e.stopPropagation(); });     // пробел на баке — это нажатие, а не смена экрана
  addEventListener('keydown', e => {
    if (!root.classList.contains('is-on') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const b = BINS.find(x => x.key === e.key); if (b) choose(b.id);
  });
  ['touchstart', 'touchend'].forEach(t => { ctrl.addEventListener(t, e => e.stopPropagation(), { passive: true }); stage.addEventListener(t, e => e.stopPropagation(), { passive: true }); });

  // ---- итог: гардероб из переработки встаёт в ряд по центру ----
  let endCards = [];
  function arrangeEnd(anim) {
    // гардероб по центру: два ряда (4 + 3), карточки в натуральную величину
    const gap = phone || flat ? 6 : 14, cols = flat ? N : 4, rows = flat ? 1 : 2, bar = topEl.offsetTop + topEl.offsetHeight;
    const top = bar + (flat ? 36 : phone ? 50 : 74), bottom = phone ? ctrl.offsetTop - 12 : H - (flat ? 8 : 24), side = phone || flat ? 8 : 28;
    let w = Math.min(210, (2 * (LX - side) - (cols - 1) * gap) / cols);
    const h = Math.floor(Math.max(70, Math.min(w * 1.42, (bottom - top - gap) / rows)));
    w = Math.floor(Math.min(w, h * .86));
    const y0 = top + Math.max(0, (bottom - top - rows * h - gap) / 2);
    endCards.forEach((el, j) => {
      const r = Math.floor(j / cols), inRow = Math.min(cols, N - r * cols);
      const x = LX - (inRow * w + (inRow - 1) * gap) / 2 + (j - r * cols) * (w + gap);
      el.style.transition = anim ? `transform 1s cubic-bezier(.65, 0, .35, 1) ${j * .07}s, opacity .6s ${j * .07}s` : '';
      el.style.width = w + 'px'; el.style.height = h + 'px';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${(y0 + r * (h + gap)).toFixed(1)}px, 0)`;
      el.style.opacity = 1;
    });
    const cap = stage.querySelector('.ln__cap'); if (cap) cap.style.top = Math.max(14, y0 - (phone ? 36 : 52)) + 'px';
  }
  function finish() {
    const head = saved === N ? 'Всё спасено!' : saved >= N - 2 ? 'Почти идеально' : saved > 0 ? 'Неплохо, но свалке тоже досталось' : 'Всё уехало на свалку';
    root.classList.add('is-end');
    cards.forEach(c => { c.el.style.visibility = 'hidden'; c.tw.style.visibility = 'hidden'; });
    ctx.clearRect(0, 0, W, H + OVER);
    endCards = WASTE.map((w, i) => {
      const ok = results[i] === 'ok', el = document.createElement('figure');
      el.className = 'ln__card ' + (ok ? 'ln__card--garment' : 'ln__card--lost');
      el.innerHTML = `<span class="ln__ph" style="background-image:url(${garment(w)})"></span><figcaption><span class="lbl">${ok ? 'из: ' + w.name.toLowerCase() : 'уехало на свалку'}</span><b>${w.what}</b></figcaption>`;
      el.style.transform = `translate3d(${LX - cw / 2}px, ${TOP}px, 0) scale(.5)`; el.style.opacity = 0;
      belt.appendChild(el); return el;
    });
    stage.insertAdjacentHTML('beforeend', '<p class="ln__cap">Твой гардероб из переработки</p>');
    endEl.innerHTML = `
      <p class="ln__score"><b>${saved}</b><span>из ${N}</span></p>
      <div class="ln__sum"><h3>${head}</h3>
      <p class="ln__txt">${saved} ${plural(saved, 'вещь получила', 'вещи получили', 'вещей получили')} вторую жизнь — это ${kgf(savedKg)} кг сырья${mistakes ? `, промахов с баком — ${mistakes}` : ''}. В жизни так же: всё решает то, куда ты это выбросишь.</p></div>
      <div class="ln__btns"><button class="ln__btn" id="lnAgain">↺ Ещё раз</button><a class="ln__btn ln__btn--ghost" href="#runway">К подиуму ↑</a></div>`;
    game_.hidden = true; endEl.hidden = false; binsEl.hidden = true; howEl.hidden = false;
    $('.ln__wh2 h3', ctrl).textContent = 'Дома'; $('.ln__wh2 span', ctrl).textContent = 'что делать';
    measure(); lastSz = sizeKey();
    requestAnimationFrame(() => requestAnimationFrame(() => arrangeEnd(true)));
    $('#lnAgain').onclick = restart;
  }
  let game = 0;
  function restart() {
    game++;
    cards.forEach(c => { c.el.remove(); c.tw.remove(); }); cards = [];
    endCards.forEach(el => el.remove()); endCards = [];
    root.querySelectorAll('.ln__fly').forEach(el => el.remove());
    stage.querySelectorAll('.ln__cap').forEach(el => el.remove()); root.querySelectorAll('.ln__token').forEach(el => el.remove());
    [...slotsEl.children].forEach(li => { li.innerHTML = ''; });
    $('.ln__wh2 h3', ctrl).textContent = 'Баки'; $('.ln__wh2 span', ctrl).textContent = 'клавиши 1–4';
    cur = 0; saved = savedKg = lostKg = mistakes = 0; busy = false; off = offT = 0; cross = null; results = []; sparks = []; pieces = [];
    root.classList.remove('is-end', 'is-busy', 'has-made', 'is-shred'); game_.hidden = false; endEl.hidden = true; binsEl.hidden = false; howEl.hidden = true;
    measure();
    WASTE.forEach((w, i) => makeCard(i));
    counter(); ask();
    layout(); kick();
    WASTE.forEach(w => { load(w.img); new Image().src = garment(w); });
  }
  // новый размер: пересчитать ленту и заново насыпать уже готовые кучки
  function relayout() {
    resized = false;
    measure(); offT = off = cur * S; pieces = []; sparks = [];
    for (const c of cards) if (c.fate) {
      load(WASTE[c.i].img).then(im => {
        c.bm = bitmap(im, c.fate === 'lost'); fillTwin(c, c.fate === 'ok');
        const flying = pieces; pieces = [];
        for (let col = 0; col < Math.ceil(cw / COLW()); col++) shredColumn(c, col, 0);
        pieces.forEach(landPiece); pieces = flying; layout();
      });
    }
    if (root.classList.contains('is-end')) arrangeEnd(false); else layout();
    kick();
  }
  let lastSz = '';
  const sizeKey = () => [stage.offsetWidth, stage.offsetHeight, topEl.offsetHeight, ctrl.offsetWidth, ctrl.offsetHeight].join('x');
  const watch = new ResizeObserver(() => {
    if (!stage.offsetWidth || sizeKey() === lastSz) return; lastSz = sizeKey();
    if (busy || drag) { resized = true; return; }            // во время анимации не перестраиваем — сделаем сразу после
    relayout();
  });
  watch.observe(stage); watch.observe(topEl); watch.observe(ctrl);
  restart();
})();
