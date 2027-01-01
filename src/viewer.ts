import type { DemoData, Report, Finding } from './types.js';

// Serialized into a self-contained HTML file. All page and configuration data stays in text nodes.
export function mount({ report, spec, demo }: {
  report: Report; spec: string; demo?: DemoData;
}) {
  const { widths, config, samples, regressions, evidence } = report;
  const hosted = Boolean(demo) && ['http:', 'https:'].includes(location.protocol);
  const sections = ['', '#try', '#setup', '#mcp'];
  const section = () => {
    const index = sections.indexOf(location.hash);
    if (!demo || index < 0 || (index === 3 && !demo.mcp)) return 0;
    return index;
  };
  let ru = !hosted || new URLSearchParams(location.search).get('lang') !== 'en';
  let tab = section(), selected = 0;
  let mode = window.innerWidth < 620 ? 2 : 0;
  let demoKey = '#pay', demoWidth = 360, patched = false;
  const entries = Object.values(config.variants).flatMap(v => Object.entries(v));
  let copy = entries[0][1];
  let dispose = () => {};
  const root = document.querySelector('main')!;
  const tr = (r: string, e: string) => ru ? r : e;
  function el<T extends keyof HTMLElementTagNameMap>(tag: T, parent: HTMLElement, cls = '', text = '') {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  }
  function btn(parent: HTMLElement, text: string, cls: string, fn: () => void, active?: boolean) {
    const node = el('button', parent, cls, text);
    node.type = 'button';
    node.onclick = fn;
    if (active !== undefined) node.setAttribute('aria-pressed', String(active));
    return node;
  }
  function icon(parent: HTMLElement, path: string) {
    const c = el('span', parent, 'icon');
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-width','2');
    svg.setAttribute('stroke-linecap','round');
    svg.setAttribute('stroke-linejoin','round');
    svg.setAttribute('aria-hidden','true');
    const p = document.createElementNS(ns,'path');
    p.setAttribute('d',path);
    svg.append(p); c.append(svg); parent.prepend(c);
  }
  const glyphs = {
    download:'M4 16v4h16v-4M12 3v12m-5-5 5 5 5-5',
    clipped:'M3 5v14M21 5v14M7 8h10M7 12h6M7 16h10',
    blocked:'M4 4h11v11H4zM15 9h5v11H9v-5',
    overflow:'M8 5H3v14h5M9 12h12m-4-4 4 4-4 4'
  };
  const names = () => ({
    clipped: tr('Обрезан текст','Clipped text'),
    overflow: tr('Страница шире экрана','Page overflow'),
    blocked: tr('Кнопка перекрыта','Blocked control')
  });
  const note = (f: Finding) => f.rule === 'clipped'
    ? tr('За границей блока осталось до ','Text extends up to ') + f.amount + tr(' px текста.',' px beyond its container.')
    : f.rule === 'overflow'
    ? tr('Появилась горизонтальная прокрутка на ','Horizontal overflow of ') + f.amount + ' px.'
    : tr('Все 9 точек кнопки перекрыты. В центре находится ', 'All 9 hit tests missed. The center hits ') + f.blocker + '.';
  function download(name: string, contents: string) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contents], {type:'application/octet-stream'}));
    a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function updateLink() {
    if (!hosted) return;
    const url = new URL(location.href);
    url.searchParams.set('lang',ru ? 'ru' : 'en');
    url.hash = sections[tab];
    history.replaceState(null, '', url);
  }
  function switchTab(index:number) {
    tab = index;
    updateLink();
    render(); window.scrollTo(0,0);
  }
  if (hosted) window.addEventListener('hashchange',()=>switchTab(section()));
  function head() {
    const nav = document.querySelector('nav')!;
    const actions = document.querySelector<HTMLElement>('.actions')!;
    nav.replaceChildren(); actions.replaceChildren();
    btn(nav,tr('Отчёт','Report'),'',()=>switchTab(0),tab === 0);
    if (demo) btn(nav,tr('Свой текст','Try copy'),'',()=>switchTab(1),tab === 1);
    if (demo?.mcp) btn(nav,'MCP','',()=>switchTab(3),tab === 3);
    btn(nav,tr('Как запустить','How to run'),'',()=>switchTab(2),tab === 2);
    btn(actions,ru?'EN':'RU','btn',()=> { ru = !ru; updateLink(); render(); }).setAttribute('aria-label',tr('Switch to English','Переключить на русский'));
    if (demo) {
      const gh = el('a',actions,'btn project','GitHub');
      gh.href='https://github.com/AntonRychagov/widthproof';
    }
    const save = btn(actions,'','btn primary',()=>download('repro.spec.mjs',spec));
    const label = tr('Скачать тест','Download test');
    save.setAttribute('aria-label', label);
    save.title = 'repro.spec.mjs';
    el('span',save,'hide-small',label);
    icon(save,glyphs.download);
    save.disabled = !regressions.length;
  }
  function demoLinks() {
    if (!demo) return;
    const links = el('div',root,'row demo-links');
    const repo = 'https://github.com/AntonRychagov/widthproof';
    if (tab === 0) btn(links,tr('Подставить свой текст →','Try your own text →'),'link',()=>switchTab(1));
    if (tab === 1) btn(links,tr('Как запустить у себя →','Run locally →'),'link',()=>switchTab(2));
    if (tab === 0 || tab === 1) {
      el('a',links,'link',tr('Разбор ошибки на 360 px (EN)','Why 360 px fails')).href=repo+'/blob/main/docs/between-breakpoints.md';
    }
    el('a',links,'link feedback',tr('Оставить отзыв','Give feedback')).href=repo+'/issues/1';
    el('a',links,'link mobile-github','GitHub').href=repo;
    for (const link of links.querySelectorAll('a')) {
      link.target='_blank';
      link.rel='noopener noreferrer';
    }
  }
  function showReport() {
    const top = el('div',root,'row between');
    el('h1',top,'',tr('Проверка адаптива','Responsive layout report'));
    el('span',top,'tag ' + (regressions.length?'bad':'good'),regressions.length
      ? tr('Новых проблем · ','New issues · ') + regressions.length
      : tr('Новых проблем нет','No new issues'));
    el('p',root,'lead',demo
      ? tr('На 359 px кнопка оплаты помещается, а на 360 px текст обрезается. Сравните четыре варианта текста с оригиналом.',
           'At 359 px the long payment label fits. At 360 px it clips. Compare four text variants with the original.')
      : config.url);
    demoLinks();
    const grid = el('div',root,'mainrow');
    const left = el('div',grid,'left');
    const right = el('div',grid,'panel');
    const info = el('div',left,'row between title');
    el('h3',info,'',tr('Сценарии с ошибками','Failing cases'));
    el('span',info,'mono dim',widths[0] + '–' + widths.at(-1) + ' px');
    const list = el('div',left,'list');
    const items: HTMLButtonElement[] = [];
    function focusEvent(i:number) {
      selected = i;
      items.forEach((item, index) => item.setAttribute('aria-pressed',String(i===index)));
      if (list.scrollWidth > list.clientWidth) items[i]?.scrollIntoView({block:'nearest',inline:'nearest'});
      details();
    }
    regressions.forEach((event,i) => {
      const row = btn(list,'','item',()=>focusEvent(i),i===selected);
      items.push(row);
      const name = el('div',row,'name',event.variant);
      icon(name,glyphs[event.rule]);
      const pointer = el('span',name,'pointer','›');
      pointer.setAttribute('aria-hidden','true');
      el('div',row,'small',names()[event.rule] + ' · ' + event.selector);
      const axis = el('div',row,'axis');
      const set = new Set(event.widths);
      for (const width of widths) {
        const present = set.has(width);
        el('b',axis,present?'red':'').title = width + ' px';
      }
      const allWidths = event.widths.every((n,i)=>!i || n === event.widths[i-1]+1);
      const label = event.widths[0] + (event.widths.length > 1 ? (allWidths ? '–' : '…') + event.widths.at(-1) : '') + ' px';
      el('div',row,'axisnote row between',label);
      el('span',row.lastElementChild as HTMLElement,'', event.widths.length + ' / ' + widths.length);
    });
    if (!regressions.length) {
      el('p',left,'',tr('На проверенных ширинах новых ошибок не найдено.','No new issues on the tested widths.'));
    }
    const meta = el('div',left,'note');
    el('p',meta,'',tr('Измерений: ','Measurements: ') + samples.length + ' · Chromium · ' + config.height + ' px ' + tr('по высоте','high'));
    if (regressions.length) el('p',meta,'',tr('Красным отмечены ширины с новой ошибкой.','Red marks widths with a new issue.'));
    const dense = widths.every((n,i)=>!i || n === widths[i-1]+1);
    if (!dense) el('p',meta,'',tr('Между точками возможны пропуски.','Unsampled widths are unknown.'));
    const baseFindings = samples.filter(s=>s.variant==='base' && s.findings.length);
    if (baseFindings.length) el('p',meta,'',tr('Ширин с исходными проблемами: ','Widths with baseline issues: ') + baseFindings.length);
    const save = btn(meta,tr('Скачать JSON','Download JSON'),'link',()=>download('report.json',JSON.stringify(report,null,2)));
    icon(save,glyphs.download);
    function details() {
      right.replaceChildren();
      const event = regressions[selected];
      if (!event) {
        el('h2',right,'',tr('Проверенные варианты','Tested variants'));
        for (const key of Object.keys(config.variants)) el('p',right,'lead',key + ' · ' + widths.length + ' ' + tr('ширин','widths'));
        return;
      }
      const pair = evidence[selected];
      const heading = el('div',right,'row between');
      el('h2',heading,'',names()[event.rule] + ' · ' + event.worstWidth + ' px');
      if (pair) {
        const modes = el('div',heading,'modes');
        [tr('Рядом','Both'),tr('До','Before'),tr('После','After')].forEach((label,i)=>{
          btn(modes,label,'',()=>{mode=i; details(); modesFocus(i);},i===mode);
        });
      }
      function modesFocus(i:number) { right.querySelectorAll('button')[i]?.focus({preventScroll:true}); }
      el('p',right,'hint',note(event.worst));
      if (pair) {
        const stage = el('div',right,'stage' + (!mode?' paired':''));
        function shot(after: boolean, source: string) {
          if (!/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(source)) return;
          const shell = el('div',stage,'shot');
          shell.style.maxWidth = event.worstWidth + 'px';
          const title = after ? tr('С подстановкой','With replacement') : tr('Оригинал','Original');
          const line = el('div',shell,'bar',title);
          el('span',line,'',event.worstWidth + ' px');
          const area = el('div',shell,'frame');
          const img = el('img',area);
          img.alt = title + ' · ' + event.variant;
          img.src = source;
          if (!after) return;
          if (event.rule === 'overflow') el('div',area,'edge');
          else {
            const rect = event.worst.rect;
            const marker = el('div',area,'marker');
            Object.assign(marker.style, {
              top: 100*rect.y/config.height+'%', left:100*rect.x/event.worstWidth+'%',
              height:100*rect.height/config.height+'%', width:100*rect.width/event.worstWidth+'%'
            });
          }
        }
        if (mode!==2) shot(false,pair.before);
        if (mode!==1) shot(true,pair.after);
      } else {
        el('p',right,'lead',tr('Снимки не сохранены. Повторите проверку по тесту.','No screenshot pair saved. Run the generated test.'));
      }
      const lower = el('div',right,'row between title');
      el('h3',lower,'',tr('Подставленный текст','Replacement text'));
      if (demo) btn(lower,tr('Изменить текст','Edit copy'),'link',()=>{
        [demoKey,copy] = Object.entries(config.variants[event.variant])[0];
        demoWidth=event.worstWidth; patched=false; switchTab(1);
      });
      const changes = el('div',right,'changes');
      for (const [k,v] of Object.entries(config.variants[event.variant])) {
        el('code',changes,'',k);el('span',changes,'',v || '""');
      }
      const extra = el('details',right);
      el('summary',extra,'',tr('Ширины с ошибкой и селектор','Affected widths and selector'));
      el('p',extra,'lead',event.selector + ' · ' + event.rule);
      el('p',extra,'mono dim',event.widths.join(', ') + ' px');
      if (demo) {
        const fix = el('details',right);
        el('summary',fix,'',tr('Как исправить в CSS','Example CSS fix'));
        el('pre',fix,'',demo.fix);
        el('p',fix,'',tr('После исправления нет ошибок в проверках: ','Clean measurements after the fix: ') + demo.verified + '.');
      }
    }
    details();
    if (selected) requestAnimationFrame(()=>items[selected]?.scrollIntoView({block:'nearest',inline:'nearest'}));
  }
  function mcpView() {
    if (!demo?.mcp) return;
    const session = demo.mcp;
    const item = session.before.regressions[0];
    el('h1',root,'',tr('Проверка через MCP','Checking layouts with MCP'));
    el('p',root,'lead',tr('ИИ-агент получает проблемные ширины, два снимка и тест Playwright. Показываем запись локального запуска.',
      'An agent receives failing widths, two screenshots and a Playwright test. This is a recorded local run.'));
    demoLinks();
    const grid = el('div',root,'mainrow mcp-grid');
    const left = el('section',grid,'panel');
    const right = el('section',grid,'panel');
    el('h2',left,'',tr('Запрос агента','Agent request'));
    el('p',left,'hint',tr('Проверь длинную подпись на кнопке оплаты.','Test the checkout button with a long label.'));
    el('pre',left,'',JSON.stringify(session.request, null, 2));
    const steps = [
      ['widthproof_scan',tr('Сравнить варианты текста','Compare text variants')],
      ['widthproof_evidence',tr('Получить снимки до и после','Get paired screenshots')],
      ['widthproof_repro',tr('Сгенерировать тест','Generate a test')],
    ];
    for (const [tool,desc] of steps) {
      const line = el('div',left,'tool-line');
      el('code',line,'',tool);el('p',line,'small',desc);
    }
    const head = el('div',right,'row between');
    el('h2',head,'',tr('Ответ сервера','Server response'));
    const controls = el('div',head,'modes');
    const body = el('div',right);
    function showResult(fixed:boolean) {
      const result = fixed ? session.after : session.before;
      Array.from(controls.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(fixed))));
      body.replaceChildren();
      const line=el('div',body,'row scan-line');
      el('span',line,'tag '+(result.regressions.length?'bad':'good'),result.regressions.length
        ? tr('Обрезан текст','Clipped text') : tr('Проблем не найдено','No issues detected'));
      el('span',line,'small',result.samples+tr(' измерений',' measurements'));
      const chart=el('div',body,'widths');
      for (const width of session.request.arguments.widths) {
        const failed = result.regressions.some(r=>r.widths.includes(width));
        const cell=el('div',chart,failed?'fail':'pass');
        el('strong',cell,'',width+' px');
        el('span',cell,'',failed?tr('Ошибка','Fail'):tr('В норме','Pass'));
      }
      el('p',body,'hint',fixed
        ? tr('После правки CSS тот же запрос прошёл на всех четырёх ширинах.','After the CSS edit the same check passed at all four widths.')
        : tr('Кнопка ','Button ') + item.selector + tr(' теряет до ',' clips up to ') + item.amount + tr(' px текста.',' px of text.'));
      if (fixed) el('pre',body,'',demo!.fix);
      const data = el('details',body);
      el('summary',data,'',tr('Показать JSON ответа','Show response JSON'));
      el('pre',data,'',JSON.stringify(result,null,2));
    }
    btn(controls,tr('До','Before'),'',()=>showResult(false));
    btn(controls,tr('После CSS','After CSS'),'',()=>showResult(true));
    showResult(false);
    el('hr',right,'ruleline');
    el('h2',right,'',tr('Подключить к Codex','Connect to Codex'));
    el('p',right,'hint',tr('Для Windows открой PowerShell в папке исходников. Нужны Node.js 22+ и Codex CLI.',
      'Run in PowerShell from the source directory with Node.js 22+ and Codex CLI.'));
    const cmd = 'npm ci\nnpx playwright install chromium\nnpm run build\ncodex mcp add widthproof -- node "$PWD/dist/mcp.js" --demo';
    const snippet = el('pre',right,'',cmd);
    const buttons=el('div',right,'row');
    const copyBtn=btn(buttons,tr('Скопировать','Copy setup'),'btn primary',async()=>{
      try { await navigator.clipboard.writeText(cmd); copyBtn.textContent=tr('Скопировано','Copied'); }
      catch { const sel=window.getSelection();sel?.selectAllChildren(snippet);copyBtn.textContent=tr('Нажми Ctrl+C','Press Ctrl+C'); }
    });
    if (location.protocol!=='file:') {
      const source=el('a',buttons,'btn',tr('Исходники ZIP','Source ZIP'));
      source.href='./widthproof-src.zip';source.download='widthproof-src.zip';
    }
    const help=el('a',buttons,'link',tr('Инструкция','Documentation'));
    help.href='https://github.com/AntonRychagov/widthproof/blob/main/'+(ru?'README.ru.md':'README.md');
    el('p',right,'hint',tr('Для своей страницы замени --demo на --config и путь к JSON. Сервер работает локально. Файлы проекта меняет агент с доступом к редактору.',
      'For a project, replace --demo with --config and a JSON file path. The server runs locally. Only an agent with editor access can edit project CSS.'));
  }
  function howTo() {
    demoLinks();
    const view = el('div',root,'panel steps');
    el('h2',view,'',tr('Проверить свою страницу','Check your own page'));
    el('p',view,'',tr('Нужны Node.js 22+ и свой проект. Скачайте архив, распакуйте и откройте терминал в папке с package.json.',
        'Use Node.js 22+. Unpack the source archive and open a terminal beside package.json.'));
    if(demo && location.protocol !== 'file:') {
      const line = el('div',view,'row');
      const zip = el('a',line,'btn primary',tr('Скачать исходники','Download source'));
      zip.href='./widthproof-src.zip';zip.download='widthproof-src.zip';
      const pack = el('a',line,'btn',tr('Пакет .tgz','Package .tgz'));
      pack.href='./widthproof-0.2.0.tgz';pack.download='widthproof-0.2.0.tgz';
    }
    el('pre',view,'','npm ci\nnpx playwright install chromium\nnpm run demo');
    el('p',view,'',tr('Создайте проверку в файле checkout.json. Укажите адрес своего приложения и CSS-селектор элемента с текстом.',
      'Create checkout.json with your app URL and a CSS selector for a text-only element.'));
    el('pre',view,'',JSON.stringify({url:'http://localhost:5173',range:{from:320,to:420,step:4},variants:{long:{'#pay':'Подтвердить и оплатить заказ'}}},null,2));
    el('pre',view,'','node dist/cli.js checkout.json');
    el('p',view,'',tr('Откройте widthproof-report/index.html. Автотест лежит рядом в repro.spec.mjs. Используйте синтетические данные. Страница видит подстановки, а отчёт содержит тексты и снимки.',
      'Open widthproof-report/index.html. The repro.spec.mjs test sits beside it. Use synthetic data. Target scripts see replacements and reports retain text and screenshots.'));
    el('h2',view,'',tr('Запустить скачанный тест','Run the downloaded test'));
    el('p',view,'',demo
      ? tr('Для билета сохраните repro.spec.mjs в папке examples внутри распакованных исходников. Откройте терминал в examples. До исправления ожидаются три падения. Подключите fix.css в order.html и повторите тест.',
           'Save repro.spec.mjs in the examples folder of the source ZIP. Run these commands from examples. Expect three failures. Link fix.css in order.html and repeat the test.')
      : tr('Поместите repro.spec.mjs в папку с конфигурацией и запустите оттуда до и после исправления CSS. Для абсолютного пути укажите WIDTHPROOF_URL.',
           'Run repro.spec.mjs from the config directory before and after fixing CSS. For absolute file paths set WIDTHPROOF_URL.'));
    el('pre',view,'','npm install -D @playwright/test@1.66.1\nnpx playwright test repro.spec.mjs');
    el('p',view,'',tr('Тест сверяет одну показательную ширину для каждой ошибки. Для остальных ширин повторите полную проверку.',
      'Each case covers one witness width. Run the full scan again to cover every configured width.'));
  }
  function workshop() {
    if (!demo) return;
    el('h1',root,'',tr('Проверь свой текст','Test your own copy'));
    el('p',root,'lead',tr('Попробуй ширины 359 и 360 px с длинной надписью. Включи исправление CSS и сравни результат.',
         'Compare the long label at 359 and 360 px. Then apply the CSS patch and check the same widths again.'));
    demoLinks();
    const grid=el('div',root,'mainrow');
    const left=el('div',grid,'panel');
    const right=el('div',grid,'panel');
    const modes=el('div',left,'modes');
    ['#pay','#code','#fare'].forEach((key,i)=>{
      const labels=ru?['Кнопка','Код','Тариф']:['Button','Code','Fare'];
      btn(modes,labels[i],'',()=>{
        demoKey=key;copy=entries.find(([k])=>k===key)![1];demoWidth=i?320:360;render();
      },key===demoKey);
    });
    const label=el('label',left,'field',tr('Текст','Text')+' · '+demoKey);label.htmlFor='copy';
    const input=el('textarea',left);input.id='copy';input.rows=3;input.value=copy;input.maxLength=300;
    const rangeLabel=el('label',left,'field');rangeLabel.htmlFor='width';
    const slider=el('input',left);slider.type='range';slider.min='280';slider.max='560';slider.id='width';slider.value=String(demoWidth);
    const check=el('label',left,'checkbox',tr('Применить исправление CSS','Apply CSS patch'));
    const toggle=el('input',check);toggle.type='checkbox';toggle.checked=patched;check.prepend(toggle);
    const fix=el('pre',left,'',demo.fix);
    btn(left,tr('Сбросить','Reset'),'btn',()=>{ demoWidth=demoKey==='#pay'?360:320;copy=entries.find(([k])=>k===demoKey)![1];patched=false;render(); });
    const live=el('div',right);
    live.setAttribute('aria-live','polite');
    const stage=el('div',right,'stage');
    const viewport=el('div',stage);viewport.id='sandbox';
    const frame=el('iframe',viewport);
    frame.setAttribute('sandbox','allow-scripts');frame.title=tr('Тестовый билет','Test ticket');frame.tabIndex=-1;
    frame.height='480';
    let revision=0;
    function size() {
      const ratio=Math.max(0.1,Math.min(1, (stage.clientWidth-40)/demoWidth));
      viewport.style.width=(demoWidth*ratio)+'px';viewport.style.height=(Number(frame.height)*ratio)+'px';
      frame.style.transform='scale('+ratio+')';
    }
    function send() {
      rangeLabel.textContent=tr('Ширина','Width')+' · '+demoWidth+' px';
      frame.width=String(demoWidth);size();fix.hidden=!patched;
      frame.contentWindow?.postMessage({key:demoKey,copy,patched,revision:++revision},'*');
    }
    function receive(e: MessageEvent) {
      if(e.source!==frame.contentWindow || !e.data || e.data.revision!==revision || !Array.isArray(e.data.findings)) return;
      const all=e.data.findings as Finding[];
      frame.height=String(Math.min(1800,Math.max(480, Number(e.data.height)||480)));
      size();
      live.replaceChildren();
      el('span',live,'tag '+(all.length?'bad':'good'),all.length?tr('Есть проблемы','Issues found'):tr('Проблем не найдено','No issues detected'));
      for(const f of all) el('p',live,'hint',note(f));
    }
    window.addEventListener('message',receive);
    const observer=new ResizeObserver(size);observer.observe(stage);
    dispose=()=>{window.removeEventListener('message',receive);observer.disconnect();};
    input.oninput=()=>{copy=input.value;send();};
    slider.oninput=()=>{demoWidth=Number(slider.value);send();};
    toggle.onchange=()=>{patched=toggle.checked;send();};
    frame.onload=send;
    frame.srcdoc=demo.frame;
    el('p',right,'small',tr('Проверка работает локально. Отчёт снят в Chromium, поэтому размеры шрифта в вашем браузере могут отличаться.',
          'Runs locally. Fonts in your browser may differ from the recorded Chromium report.'));
  }
  function render() {
    dispose();dispose=()=>{};
    document.documentElement.lang=ru?'ru':'en';
    root.replaceChildren();
    head();
    if(tab===0)showReport(); else if(tab===1)workshop(); else if(tab===3)mcpView(); else howTo();
    el('footer',root,'','WidthProof · 0.2.0   /   '+tr('Без загрузки данных на сервер','No data uploaded'));
  }
  render();
}
