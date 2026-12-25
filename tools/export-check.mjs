/**
 * Проверка выгрузки для коллег так, как её откроют: двойным кликом (file://), без интернета.
 *
 *   node tools/export-check.mjs                       → проверяет exports/portal-mz-rk
 *   node tools/export-check.mjs "<распакованная папка>" → например, после распаковки .zip
 *
 * Для каждой страницы: нет ошибок JS, страница отрисовалась (есть текст), нет запросов в интернет.
 * Плюс сценарии: главная J (опросник до результата, календарь), раздел «Здоровье на каждом этапе жизни».
 */
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from 'puppeteer-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(process.argv[2] || join(root, 'exports', 'portal-mz-rk'));
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  join(process.env.LOCALAPPDATA ?? '', 'Google/Chrome/Application/chrome.exe')].find((p) => p && existsSync(p));
if (!chrome) { console.error('Не нашёл Chrome (CHROME_PATH)'); process.exit(1); }

// «?query» не часть имени файла: pathToFileURL закодировал бы «?» как %3F
const url = (f) => { const [file, q] = f.split('?'); return pathToFileURL(join(dir, file)).href + (q ? '?' + q : ''); };
const browser = await launch({ executablePath: chrome, headless: true, args: ['--allow-file-access-from-files'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];

async function open(file, { hash = '', w = 1440, h = 900, ls = null } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  const errors = [], online = [];
  page.on('pageerror', (e) => errors.push(String(e.message || e).slice(0, 160)));
  // запрос шаблонной заготовки «{{ photo }}» до подстановки значения — не ошибка
  page.on('console', (m) => { const loc = (m.location() && m.location().url) || ''; if (m.type() === 'error' && !/favicon/i.test(m.text()) && !/%7B%7B/.test(loc)) errors.push(m.text().slice(0, 160)); });
  await page.setRequestInterception(true);
  page.on('request', (r) => { const u = r.url(); if (/^https?:/.test(u)) { online.push(u.slice(0, 100)); r.abort(); } else r.continue(); });
  await page.evaluateOnNewDocument(() => { try { localStorage.setItem('mp-splash', 'off'); } catch (e) {} });
  if (ls) await page.evaluateOnNewDocument((ls) => { try { Object.entries(ls).forEach(([k, v]) => v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v)); } catch (e) {} }, ls);
  await page.goto(url(file) + hash, { waitUntil: 'load', timeout: 60000 });
  return { page, errors, online };
}

// 1) все страницы и компоненты
const files = readdirSync(dir).filter((f) => f.endsWith('.dc.html')).sort((a, b) => a.localeCompare(b, 'ru'));
// невизуальные и всплывающие компоненты: открытые сами по себе пустые, внутри страниц работают
const NONVISUAL = /^(HomeData|HomeArt|LifeStagesData|OrgRepData|RepFormsSchema|RepFormsData|RepFormsUi|RepRoute|RepNav|EdData|FamilyData|ChildEpzData|AttachData|Splash|ThemeKit|AiPanel|Toast|ServiceKinds|Assistant|EcpPicker|EdArm|XlsxKit|EdDocView|EdSign|HomeBanners|SearchBox|CitizenBell|AppCard|TileGrid|GosReestrData|GrArmCard|HcData|PriceCardData|AuthArt\d)\.dc\.html$/;
// PART=1/4 … 4/4 — страницы частями, в параллельных процессах; сценарии тогда отдельно: SKIP_PAGES=1
const part = process.env.PART ? process.env.PART.split('/').map(Number) : null;
let ok = 0, seen = 0;
for (const f of (process.env.SKIP_PAGES ? [] : files.filter((_, i) => !part || i % part[1] === part[0] - 1))) {
  seen++;
  const { page, errors, online } = await open(f);
  await wait(2500);
  const text = await page.evaluate(() => (document.body.innerText || '').trim().length);
  const bad = [];
  if (errors.length) bad.push('ошибки: ' + errors.slice(0, 2).join(' | '));
  if (online.length) bad.push('интернет: ' + online.slice(0, 2).join(' | '));
  if (text < 20 && !NONVISUAL.test(f)) bad.push('пустая страница');
  if (bad.length) fails.push(f + ' — ' + bad.join('; ')); else ok++;
  await page.close();
}
console.log(`Страницы: ${ok} из ${seen} без ошибок${part ? ` (часть ${part.join(' из ')}, всего ${files.length})` : ''}`);

// 2) сценарии
async function scenario(name, fn) {
  if (part) return;
  try { const r = await fn(); console.log('✓', name, r ? '— ' + r : ''); }
  catch (e) { fails.push('Сценарий «' + name + '»: ' + e.message); console.log('✗', name, '—', e.message); }
}
const clickOpt = (page, t) => page.evaluate((t) => { const b = [...document.querySelectorAll('.hr-opt')].find((x) => x.innerText.trim().startsWith(t)); if (!b) throw new Error('нет варианта «' + t + '»'); b.click(); }, t);

await scenario('Главная J: опросник → результат → календарь', async () => {
  const { page, errors } = await open('Главная J - Итоговый.dc.html');
  await page.waitForSelector('.hr-opt', { timeout: 30000 });
  for (const t of ['Для себя', 'Женский', '30', 'Да', 'II']) { await clickOpt(page, t); await wait(500); }
  const title = await page.$eval('.hr-res h3', (e) => e.innerText);
  if (!/Второй триместр/.test(title)) throw new Error('результат: ' + title);
  await page.evaluate(() => [...document.querySelectorAll('.hr-acts a')].find((a) => /Скрининговые/.test(a.innerText)).click());
  await wait(800);
  const tab = await page.$eval('.lp-tab[aria-selected="true"]', (e) => e.innerText.replace(/\s+/g, ' '));
  const dirs = await page.$$eval('.vj-dir', (l) => l.length);
  if (errors.length) throw new Error(errors[0]);
  await page.close();
  return `«${title}», календарь: ${tab}, направлений: ${dirs}`;
});

await scenario('Здоровье на каждом этапе жизни: направления → подраздел → статья', async () => {
  const { page, errors } = await open('Здоровье на каждом этапе жизни.dc.html');
  await page.waitForSelector('.ls-card', { timeout: 30000 });
  const cards = await page.$$eval('.ls-card', (l) => l.length);
  await page.evaluate(() => { location.hash = 'growth'; }); await wait(600);
  const subs = await page.$$eval('.ls-sub-card', (l) => l.length);
  await page.evaluate(() => { location.hash = 'growth/fizicheskoe-razvitie'; }); await wait(800);
  const art = await page.$eval('.ls-art', (e) => ({ h: e.querySelectorAll('h2').length, t: e.querySelectorAll('table').length, len: e.innerText.length }));
  if (cards !== 6 || subs < 5 || art.len < 500) throw new Error(`карточек ${cards}, подразделов ${subs}, текста ${art.len}`);
  if (errors.length) throw new Error(errors[0]);
  await page.close();
  return `карточек ${cards}, подразделов «Рост и развитие» ${subs}, в статье таблиц ${art.t}`;
});

await scenario('ЭПЗ гражданина → Диспансерный учёт → «Дневник наблюдения»: давление → график → добавить измерение → запись в истории', async () => {
  const { page, errors } = await open('Просмотр ЭПЗ.dc.html', { hash: '#dispensary/diary' });
  await page.waitForSelector('.dg-dir', { timeout: 30000 });
  const tab = await page.$eval('.epz-dtab[aria-selected="true"]', (e) => e.innerText);
  const cards = await page.$$eval('.dg-dir', (l) => l.length);
  await page.evaluate(() => document.querySelectorAll('.dg-dir')[1].click()); await wait(500);
  const lines = await page.$$eval('.dg-plot svg path[stroke-width="2.2"]', (l) => l.length);
  // дневник зависит от диагноза: давление ↔ случай I10, случай I50.0 → дневник ХСН
  const caseOn = await page.$eval('.epz-case[aria-pressed="true"]', (e) => e.innerText.split('\n')[0].trim());
  await page.evaluate(() => document.querySelectorAll('.epz-case')[2].click()); await wait(500);
  const dirOn = await page.$eval('.dg-dir[aria-pressed="true"] .dg-dir-name', (e) => e.innerText);
  if (caseOn !== 'I10' || dirOn !== 'Наблюдение при ХСН') throw new Error(`связь случая и дневника: случай «${caseOn}», направление «${dirOn}»`);
  await page.evaluate(() => document.querySelectorAll('.epz-case')[1].click()); await wait(500);
  const before = await page.$$eval('.dg-row', (l) => l.length);
  await page.evaluate(() => document.querySelector('[data-diary-add]').click()); await wait(400);
  await page.type('#f-sys', '124'); await page.type('#f-dia', '81');
  await page.evaluate(() => [...document.querySelectorAll('.dg-df .dg-btn')].pop().click()); await wait(1500);
  const r = await page.evaluate(() => ({ dlg: !!document.querySelector('.dg-dlg'), toast: (document.querySelector('.dg-toast') || {}).innerText || '', row: (document.querySelector('.dg-row.new') || {}).innerText || '' }));
  if (tab !== 'Дневник наблюдения' || cards !== 3 || lines !== 2 || r.dlg || !/Запись сохранена/.test(r.toast) || !/124/.test(r.row)) throw new Error(`вкладка «${tab}», карточек ${cards}, линий АД ${lines}, окно ${r.dlg}, тост «${r.toast}»`);
  if (errors.length) throw new Error(errors[0]);
  await page.close();
  return `карточек ${cards}, линий АД ${lines}, давление ↔ I10, I50.0 → ХСН, записей было ${before}, новая — в истории`;
});

// доработки после демо министру (03.12.2026)
const bodyText = (page) => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
const need = (text, words, where) => { const miss = words.filter((w) => !text.includes(w)); if (miss.length) throw new Error(where + ': нет «' + miss.join('», «') + '»'); };

await scenario('Кабинет бизнеса: главная → «Мои заявки» → карточка → «Процесс»; «Мои процессы» ведут в «Мои заявки»', async () => {
  const errs = [];
  let { page, errors } = await open('Кабинет бизнеса.dc.html'); await wait(3000);
  need(await bodyText(page), ['Требуют вашего действия', 'Услуги'], 'главная'); errs.push(...errors); await page.close();
  ({ page, errors } = await open('Мои заявки.dc.html')); await wait(3000);
  const list = await bodyText(page);
  need(list, ['Требуют действия', 'Черновики', 'Завершённые', 'Текущий этап', 'Требуемое действие'], 'Мои заявки');
  if (/Мои процессы/.test(list)) throw new Error('в «Моих заявках» осталось «Мои процессы»');
  errs.push(...errors); await page.close();
  ({ page, errors } = await open('Карточка заявки ЕД.dc.html?n=0000129')); await wait(3000);
  need(await bodyText(page), ['Шаги', 'Данные заявки', 'Документы', 'Таймер заявителя', 'Нулевая экспертиза'], 'карточка 0000129'); errs.push(...errors); await page.close();
  ({ page, errors } = await open('Процесс.dc.html', { hash: '#ls' })); await wait(3000);
  need(await bodyText(page), ['Шаги', 'Документы', '7040547'], 'Процесс'); errs.push(...errors); await page.close();
  ({ page, errors } = await open('Мои процессы.dc.html')); await wait(3000);
  const to = decodeURIComponent(page.url()); errs.push(...errors); await page.close();
  if (!/Мои заявки\.dc\.html/.test(to)) throw new Error('«Мои процессы» не перенаправили: ' + to);
  if (errs.length) throw new Error(errs[0]);
  return 'главная, реестр с вкладками, карточка с вкладками, «Процесс», перенаправление';
});

await scenario('ЭПЗ гражданина: «Последние измерения» и «История измерений»; госпитализация → страница эпикриза', async () => {
  let { page, errors } = await open('Просмотр ЭПЗ.dc.html', { hash: '#vitals' }); await wait(3500);
  need(await bodyText(page), ['Последние измерения', 'История измерений'], 'Измерения');
  const errs = [...errors]; await page.close();
  ({ page, errors } = await open('Эпикриз.dc.html?h=h4', { hash: '#hospital' })); await wait(3500);
  need(await bodyText(page), ['Выписной', 'Этапный', 'Переводной', 'Сформировать PDF', 'Скачать PDF', 'К госпитализациям'], 'Эпикриз');
  errs.push(...errors); await page.close();
  if (errs.length) throw new Error(errs[0]);
  return 'измерения, эпикриз с видами и кнопками PDF';
});

await scenario('Путеводитель «Доработки после демо министру»: все кнопки ведут на существующие страницы', async () => {
  const guide = readdirSync(dir).find((f) => /^01 — Доработки после демо/.test(f));
  if (!guide) throw new Error('нет файла путеводителя');
  const page = await browser.newPage();
  await page.goto(url(guide), { waitUntil: 'load' });
  const hrefs = await page.$$eval('a.btn', (l) => l.map((a) => decodeURIComponent(a.getAttribute('href'))));
  await page.close();
  const bad = hrefs.map((h) => h.split(/[?#]/)[0]).filter((f) => !existsSync(join(dir, f)));
  if (bad.length) throw new Error('нет страниц: ' + [...new Set(bad)].join(', '));
  return `ссылок ${hrefs.length}`;
});

await scenario('Отчётные формы: таблица 17/1000 → «Заполнить примером» → «Проверить»; печатный бланк', async () => {
  const { page, errors } = await open('Таблица формы.dc.html?form=17&t=1000&year=2026', { ls: { 'mp-profile': 'medical', 'mp-repforms-role': 'exec', 'mp-repforms-db': null } });
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((x) => x.textContent.trim() === 'Проверить'), { timeout: 30000 }).catch(() => {});
  const btn = (re) => page.evaluate((s) => { const r = new RegExp(s); const b = [...document.querySelectorAll('button')].find((x) => r.test(x.textContent.trim()) || r.test(x.getAttribute('aria-label') || '')); if (!b) throw new Error('нет кнопки ' + s + ' среди: ' + [...document.querySelectorAll('button')].map((x) => x.textContent.trim() || x.getAttribute('aria-label')).join(' · ').slice(0, 400)); b.click(); }, re);
  await btn('Заполнить примером'); await wait(500);
  await btn('^Заменить$').catch(() => {}); await wait(500);
  await btn('^Проверить$'); await wait(1800);
  const res = await page.evaluate(() => (document.body.innerText.match(/Ошибок: \d+, предупреждений: \d+/) || [''])[0]);
  if (res !== 'Ошибок: 1, предупреждений: 1') throw new Error('проверка: ' + (res || 'нет результатов'));
  if (errors.length) throw new Error(errors[0]);
  await page.close();
  const pb = await open('Печатный бланк.dc.html?form=17&year=2026', { ls: { 'mp-profile': 'medical' } });
  await pb.page.waitForSelector('.pb-sheet table', { timeout: 30000 });
  const tables = await pb.page.$$eval('.pb-sheet table', (l) => l.length);
  if (pb.errors.length) throw new Error(pb.errors[0]);
  await pb.page.close();
  return `${res}, в бланке 17 таблиц: ${tables}`;
});

await scenario('Госреестр ЛС и МИ: открытый реестр → карточка РУ по ссылке; АРМ КФ → журнал → карточка с историей', async () => {
  const ls = { 'mp-gr-db': null, 'mp-gr-pub-scn': null, 'mp-gr-arm-scn': null };
  let { page, errors } = await open('Государственный реестр.dc.html', { hash: '#ls', ls });
  await page.waitForSelector('tbody tr .nm', { timeout: 30000 });
  const rows = await page.$$eval('tbody tr', (l) => l.length);
  const errs = [...errors]; await page.close();
  ({ page, errors } = await open('Государственный реестр.dc.html', { hash: '#ru=' + encodeURIComponent('РК-ЛС-5№025022'), ls }));
  await page.waitForSelector('[role=dialog]', { timeout: 30000 }); await wait(800);
  const pub = await page.$eval('[role=dialog]', (d) => d.innerText.replace(/\s+/g, ' '));
  need(pub, ['Калквенс', 'Документы', 'Регистрационное удостоверение'], 'карточка открытого реестра');
  if (/НИКАД|История изменений/.test(pub)) throw new Error('в открытой карточке служебные сведения');
  errs.push(...errors); await page.close();
  ({ page, errors } = await open('АРМ КФ.dc.html', { hash: '#ls/' + encodeURIComponent('РК-ЛС-5№025022'), ls }));
  await page.waitForSelector('[role=dialog]', { timeout: 30000 }); await wait(800);
  need(await bodyText(page), ['Лекарственные средства', 'Действия', 'Регистрационные сведения', 'История изменений'], 'АРМ КФ');
  errs.push(...errors); await page.close();
  if (rows < 5) throw new Error('в открытом реестре строк: ' + rows);
  if (errs.length) throw new Error(errs[0]);
  return `строк на странице ${rows}, открытая карточка без служебных полей, карточка АРМ КФ`;
});

await scenario('Проверка здоровья: старт → «Начать» → шаг «О себе»; результат «Срочная помощь» с плашкой 103', async () => {
  const { page, errors } = await open('Проверка здоровья.dc.html', { hash: '?demo=f52', ls: { 'mp-profile': 'citizen' } });
  // чистое хранилище раздела: ls-ключи ставятся при каждой загрузке, поэтому сброс — один раз, через mpHc
  await page.waitForFunction(() => !!window.mpHc, { timeout: 30000 }).catch(async () => { throw new Error("шаг 1: " + (await bodyText(page)).slice(0, 300)); });
  await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 30000 }), page.evaluate(() => { window.mpHc.reset(); location.reload(); })]);
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((x) => x.textContent.trim().startsWith('Начать')), { timeout: 30000 }).catch(async () => { throw new Error("шаг 2: " + (await bodyText(page)).slice(0, 300)); });
  await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Начать')).click());
  await page.waitForFunction(() => /Шаг 1 из 5/.test(document.body.innerText) && /О себе/.test(document.body.innerText), { timeout: 15000 }).catch(async () => { throw new Error("шаг 3: " + (await bodyText(page)).slice(0, 300)); });
  const id = await page.evaluate(() => { const H = window.mpHc; const p = H.person(); return H.finish(H.preset('urgent', p), p).id; });
  await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 30000 }), page.evaluate((id) => { location.search = '?r=' + id; }, id)]);
  await page.waitForFunction(() => /Общий итог: Срочная помощь/.test(document.body.innerText), { timeout: 30000 }).catch(async () => { throw new Error("шаг 4: " + (await bodyText(page)).slice(0, 300)); });
  need(await bodyText(page), ['Вызовите 103 сейчас', 'Сердце и сосуды', 'Глаукома', 'Лёгкие', 'Это не диагноз'], 'результат');
  if (errors.length) throw new Error(errors[0]);
  await page.close();
  return 'шаг 1 из 5 у 52-летней, результат с плашкой 103 и тремя направлениями';
});

await scenario('Администрирование отчётности: выбрать форму → назначить ответственных → заменить с подтверждением', async () => {
  const { page, errors } = await open('Администрирование отчётности.dc.html', { ls: { 'mp-profile': 'medical', 'mp-org-head': JSON.stringify({ iin: '720304450218', fio: 'Жакупова Гульмира Сапаровна' }) } });
  await page.waitForSelector('.ad-row[id]', { timeout: 30000 }); await wait(500);
  const tap = async (sel, t = '') => { const h = await page.evaluateHandle((s, t) => [...document.querySelectorAll(s)].find((x) => x.innerText.trim().startsWith(t)), sel, t); if (!h.asElement()) throw new Error('нет «' + (t || sel) + '»'); await h.asElement().click(); await wait(250); };
  const row = () => page.evaluate(() => (document.querySelector('#fr-f10') || { innerText: '' }).innerText);
  await tap('.ad-hero .ad-btn', 'Выбрать отчётные формы'); await tap('.ad-po', '10-Ново'); await tap('.ad-m-ft .pri', 'Сохранить'); await wait(900);
  await tap('#fr-f10 .ad-btn', 'Назначить ответственных');
  await tap('#ad-s-exec'); await tap('.ad-menu.fix .ad-opt', 'Кравченко'); await tap('#ad-s-rev'); await tap('.ad-menu.fix .ad-opt', 'Исмаилов'); await tap('.ad-m-ft .pri', 'Сохранить'); await wait(900);
  if (!/Кравченко[^]*Исмаилов/.test(await row())) throw new Error('ответственные не назначены');
  await tap('#fr-f10 .ad-ib'); await tap('#ad-s-exec'); await tap('.ad-menu.fix .ad-opt', 'Сарсенбаева'); await tap('.ad-m-ft .pri', 'Сохранить'); await tap('.ad-m-ft .pri', 'Подтвердить'); await wait(900);
  if (!/Сарсенбаева/.test(await row())) throw new Error('исполнитель не заменён');
  if (errors.length) throw new Error(errors[0]);
  await page.close();
  return 'форма добавлена, назначена, исполнитель заменён';
});

await scenario('Главная J на телефоне 375 px — без горизонтальной прокрутки', async () => {
  const { page } = await open('Главная J - Итоговый.dc.html', { w: 375, h: 812 });
  await page.waitForSelector('.hr-opt', { timeout: 30000 }); await wait(1000);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (over > 0) throw new Error('шире экрана на ' + over + ' px');
  await page.close();
  return 'ок';
});

await browser.close();

// Классы без префикса у страницы и общего компонента (белая плашка в полях окна «Создать отчёт», 07.12.2026)
{
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [join(root, 'tools', 'class-conflicts.mjs')], { encoding: 'utf8' });
  if (r.status === 0) console.log('✓ Конфликтов классов со стилями общих компонентов нет');
  else { console.log((r.stdout || r.stderr).trim()); fails.push('конфликт классов со стилями общих компонентов (tools/class-conflicts.mjs)'); }
}

if (fails.length) { console.log('\nПроблемы:\n' + fails.map((f) => '• ' + f).join('\n')); process.exit(1); }
console.log('\nВыгрузка работает: ошибок нет.');
