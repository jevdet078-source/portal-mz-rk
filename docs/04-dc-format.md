# Формат `.dc.html` — как устроены прототипы

Claude Design хранит прототип как один HTML-файл с разметкой-шаблоном и логикой на React.
Рендерит его `support.js` (dc-runtime), который на лету подтягивает
React 18 + ReactDOM + Babel standalone с unpkg.

## Скелет файла

```html
<!DOCTYPE html>
<html><head>
  <meta charset="utf-8">
  <script src="./support.js"></script>   <!-- рантайм -->
</head><body>
<x-dc>                                   <!-- ← разметка -->
  <helmet>
    <link href="…Inter…" rel="stylesheet">
    <link href="…remixicon@4.5.0…" rel="stylesheet">
    <style> :root{ --primary:#4D42E9; … } </style>
  </helmet>

  <div>…вёрстка с плейсхолдерами {{ … }}…</div>

  <template id="__bundler_thumbnail" data-bg-color="#4D42E9">…</template>
</x-dc>

<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":70}}'>
class Component extends DCLogic {          // ← логика
  state = { tab: 'overview' };
  renderVals(){ return { /* ключи → {{ ключ }} в разметке */ }; }
}
</script>
</body></html>
```

## Шаблонизация

| Конструкция | Смысл |
|---|---|
| `{{ имя }}` | подстановка значения из объекта, который вернул `renderVals()` |
| `<sc-if value="{{ flag }}">…</sc-if>` | условный рендер; `hint-placeholder-val="{{ true }}"` — что показать в редакторе |
| `<sc-for list="{{ arr }}" as="x">…{{ x.label }}…</sc-for>` | цикл; `hint-placeholder-count="3"` — сколько элементов рисовать в редакторе |
| `<dc-import name="Header" hint-size="100%,70px">` | вставка компонента из соседнего `Header.dc.html` |
| `onClick="{{ handler }}"` | функция из `renderVals()` |
| `style="{{ t.style }}"` | стиль строкой, собранной в JS |
| `<image-slot>` | слот под изображение (рантайм `image-slot.js`, состояние в `.image-slots.state.json`) |

## Логика

`class Component extends DCLogic` — обычный React-компонент:
`state`, `setState`, `componentDidMount`, `React.createRef()` доступны.
Две особенности рантайма: `setState` меняет `this.state` сразу (синхронно), а
`componentDidUpdate` получает только `prevProps` — прошлое состояние, если оно нужно,
храните сами (см. `snapUi()` в `Пользователи.dc.html`).
Главное отличие — вместо `render()` пишется **`renderVals()`**, возвращающий плоский объект.
Всё, что должно попасть в разметку (значения, массивы, строки стилей, обработчики),
собирается там.

Типичный приём — вычислять инлайн-стили в JS, потому что CSS-классов почти нет:

```js
const tabs = data.map(t => ({
  ...t,
  onClick: () => this.setState({ tab: t.id }),
  style: `padding:9px 18px;border-radius:9px;${s.tab===t.id
    ? 'background:#4D42E9;color:#fff;'
    : 'background:transparent;color:#525866;'}`,
}));
```

## Состояние между страницами

Отдельного роутера нет — переходы это обычные `<a href="Другая страница.dc.html">`.
Общее состояние живёт в `localStorage`:

| Ключ | Значение | Кто пишет / читает |
|---|---|---|
| `mp-role` | `citizens` / `business` / `medical` | `Header` ↔ главная; `Вход` выставляет по профилю |
| `mp-lang` | `ҚАЗ` / `РУС` / `ENG` | `Header`, `PortalHeader` → `UserProfile` (содержимое профиля на казахском при `ҚАЗ`; смена — событие `mp-lang-change`) |
| `mp-iin` | ИИН после входа | `Вход` |
| `mp-profile` | `citizen` / `business` / `medical` / `gov` | `Вход` |
| `mp-users` | тестовые учётные записи: ИИН → `{ status, password, profiles:[{ kind, bin, org, level, role, sign, consent }] }` | `EcpPicker` (заполняет, сбрасывает), `Регистрация` (пишет), `Вход` (читает) |
| `mp-ecp-handoff` (sessionStorage) | `{ cert, profile?, at }` — выбранный ключ ЭЦП, чтобы не выбирать его снова при переходе «Вход» ↔ «Регистрация»; живёт 10 минут | `Вход` ↔ `Регистрация` |
| `mp-biz-step` | `1` / `2` / `3` / `done` — шаг онбординга «Единого окна» | `Кабинет бизнеса` ↔ `BusinessNav` (событие `mp-biz-step-change`) |
| `mp-biz-role` | `applicant` / `admin` — роль в организации внутри кабинета бизнеса | `Header` (переключатель; на «Администратора» ведёт в `Дашборд`) ↔ `BusinessNav`, `Дашборд`, `Пользователи`, `Организации`, `Рабочий календарь` (событие `mp-biz-role-change`) |
| `mp-biz-org` | `''` — ТОО «Астана Групп» (право подписи), `alliance` — ТОО «Фарм Альянс Казахстан» (без права подписи, подписывает Ержанова Д. Б.) — организация, от имени которой работает пользователь | `Header` (раздел «Организация» в меню пользователя) ↔ `EdData` (`curOrg`, `me`, `mine`, `list`, `composites`), «Мои заявки», главная и карточки кабинета (событие `mp-biz-org-change`) |
| `mp-biz-req-ui2` (sessionStorage) | `{ f, tab, sort, page }` — поиск, фильтры, вкладка, сортировка и страница реестра «Мои заявки»; `?tab=action` открывает вкладку | `Мои заявки` |
| `mp-admin-db` | `{ v, orgs:[…], users:[…] }` — реестры админки; удаление организации деактивирует её пользователей. Демо-набор одинаковый в обеих страницах, сброс — панель «Прототип» | `Пользователи` ↔ `Организации` |
| `mp-admin-users-ui`, `mp-admin-orgs-ui` (sessionStorage) | вкладка, поиск, фильтры, сортировка, страница — переживают операции и перезагрузку | `Пользователи`, `Организации` |
| `mp-admin-dash-ui` (sessionStorage) | применённые фильтры дашборда: период, свои даты, тип профиля, тип субъекта, статус | `Дашборд` |
| `mp-pending-service` | `price-ls` / `price-mi` — услуга, ради которой организация начала подготовку (договор, платёж) | `Паспорт услуги` → `Кабинет бизнеса`, `Платежи`; сбрасывает `Заявка на регистрацию цены` |
| `mp-price-ls`, `mp-price-mi` | `pending` / `ok` / `no` — отправленная заявка на регистрацию цены (+ `mp-price-<id>-at` — дата отправки) | `Заявка на регистрацию цены` → `Услуги` |
| `mp-knf` | `pending` / `invoice` / `done` — этап отправленного заявления КНФ (+ `mp-knf-at` — дата отправки) | `Заявление КНФ` → `Услуги` |
| `mp-knf-draft` / `mp-price-draft-ls` / `mp-price-draft-mi` | Черновик мастера КНФ / цены ЛС / МИ (раздел, пройденные разделы, выборы) — «Сохранить черновик» остаётся в мастере, строка в «Мои заявки» → «Черновики» (05.12.2026) | `Заявление КНФ`, `Заявка на регистрацию цены` → `Мои заявки` |
| `mp-nc-dv` | АРМ НЦЭЛС: вид вкладки «Данные заявки» карточки цены — `now` (как на стенде) · `a` оглавление · `b` сводка · `c` лента (по умолчанию) · `d` с документом; событие `mp-nc-dv-change` (15.12.2026) | `АРМ НЦЭЛС`, `PriceCardData` |
| `mp-nc-dec` | АРМ НЦЭЛС: решения по заявкам `{ <№>: { code, dec, text, route:{ appr:[id…], sign:id }, log:[{ at, code, actor appr|sign|expert|app, who, comment }] } }` — маршрут согласования выбирает эксперт в окне «Маршрут согласования» (05.12.2026), без `route` — по умолчанию руководитель управления → ЗГД | `АРМ НЦЭЛС` |
| `mp-notif-read` | JSON-массив номеров прочитанных уведомлений | `Уведомления` ↔ `Header` (событие `mp-notif-change`) |
| `mp-proc-ls`, `mp-proc-mi` | `p1` / `p2` / `p3` / `p45` / `done` — этап сквозного процесса в прототипе | `Процесс` → `Мои процессы` |
| `mp-card-due` | `chip` (по умолчанию) / `note` / `block` — как показывать перенос срока завершения: маркер «+N дн.» с окном истории, пояснение под датой, раскрывающийся блок с таблицей | панель «Прототип» карточек → `AppCard` (событие `mp-card-due-change`) |
| `mp-ed-db` | `{ v, seq, apps:[…] }` — заявки услуги ЕД: черновики и поданные, шаги степпера, таймеры, внутренний процесс ННЦРЗ (`app.nn`: этап, статус, «Назначено на», решения и маршрут — ведёт EdArm; заявителю не показывается), хронология `app.log`, события заявителя для АРМ `app.outbox`; заявки других организаций — с `app.org`. Демо-набор и сброс — в EdData | `EdData` (window.mpEd) ↔ `Прочие услуги`, `Заявка ЕД`, `Карточка заявки ЕД` (событие `mp-ed-change`) |
| `mp-arm-user-nn`, `mp-arm-user-fk` | id сотрудника, от имени которого работает АРМ ННЦРЗ / ФК (переключатель «Работать от имени» в шапке АРМ) | `ArmHeader` ↔ `EdArm` (событие `mp-arm-change`) |
| `mp-arm-notifs` | `[{ id, n, to, kind (app / fk), ref, label, code, status, text, tone, at, read, readAt }]` — push-уведомления сотрудникам ННЦРЗ и ФК (UC01.13.3.2, UC01.13.4.4), одно на «заявка/комиссия + событие + получатель» | `EdArm` → `ArmHeader`, `ArmNav`, `ArmNotifications` |
| `mp-fk-db` | `{ v, seq, sid, list:[комиссии] }` — комиссии ФК: состав, таймеры, голоса, решение, подпись, итоги | `EdArm` ↔ `АРМ ФК`, `Создание комиссии`, `Комиссия ФК` |
| `mp-arm-seeded` | sid демо-набора EdData, для которого EdArm достроил внутреннюю историю и комиссии | `EdArm` |
| `mp-ed-fast` | `1` — «Сжатые сроки» тестового контура: новые сроки ЕД — 2 минуты, ознакомление ФК — 3, голосование — 2 | панель «Прототип» в АРМ → `EdData`, `EdArm` |
| `mp-arm-nn-ui`, `mp-arm-fk-ui` (sessionStorage) | фильтры, вкладка, страница реестров АРМ | `АРМ ННЦРЗ`, `АРМ ФК` |
| `mp-arm-nn-xcols` | `{ id:bool }` — столбцы файла «Выгрузить в Excel» реестра ННЦРЗ, выбор запоминается | `АРМ ННЦРЗ` |
| `mp-arm-nn-xscn` (sessionStorage) | сценарий показа выгрузки в Excel: `slow` (20 с, можно свернуть) / `fail` (сбой); нет ключа — обычный | панель «Прототип» `АРМ ННЦРЗ` |
| `mp-ed-notifs` | `[{ id, n, num, ok, at, read }]` — push-уведомления ЕД об итоговых решениях | `EdData` → `Header`, `Уведомления`, `Карточка заявки ЕД` (событие `mp-ed-notif-change`) |
| `mp-ed-session` (sessionStorage) | несохранённая сессия мастера ЕД: заявка, форма, шаг — переживает перезагрузку | `Заявка ЕД` |
| `mp-ed-fail` (sessionStorage) | `1` — сценарий «Техсбой» (кнопка в панели «Прототип») | страницы ЕД, `EdSign` |
| `mp-ed-reg-ui` (sessionStorage) | применённые фильтры и страница реестра «Прочие услуги» | `Прочие услуги` |
| `mp-sur-scn` (sessionStorage) | сценарий ответа СУР в прототипе: `ok` / `down` / `invalid` / `notfound` / `noWork` / `noBin` | `Профиль врача` (панель «Прототип») |
| `mp-kdp-scn` (sessionStorage) | ответ на запрос согласия (КДП) в прототипе: `yes` / `no` / `none` / `noPhone` / `down` | `Профиль врача` (панель «Прототип») |
| `mp-doc-sur` | сохранённый профиль из СУР (в прототипе вместо сервера): `{ stage:1|2, at, work:"ok"|"empty"|"error"|"notfound", noBin }` | `Профиль врача` |
| `mp-doc-sur-refresh` | время последнего нажатия «Обновить», мс — счётчик «Повторно через мм:сс» (на бою хранится на сервере) | `Профиль врача` |
| `mp-lmk-scn` (sessionStorage) | сценарий ответа `EH_GET_ALL_LMK` в прототипе: `ok` / `one` / `soon` / `no` / `partial` / `empty` / `slow` / `down` | `Личная медицинская карта` (панель «Прототип») |
| `mp-doc-photo` | фото профиля врача — data:URL JPEG 320×320 | `Профиль врача` → `Header` (событие `mp-doc-photo-change`) |
| `mp-doc-notif-read` | JSON-массив id прочитанных уведомлений врача | `Header` (`cabinet="medical"`) |
| `mp-attach-db` | `{ v, seq, list:[{ num, at, who, region, mo, doc, reason, status, upd, done }] }` — заявки на прикрепление к поликлинике (демо-набор + поданные), статусы IN_PROGRESS / APPROVED / REJECTED / ERROR | `AttachData` (window.mpAttach) ↔ `Прикрепление к поликлинике`, `Мои заявки гражданина`, `Заявка на прикрепление` (событие `mp-attach-change`) |
| `mp-attach-wiz` (sessionStorage) | незавершённая подача на прикрепление: шаг, выборы, загруженные списки | `Прикрепление к поликлинике`, `Паспорт услуги прикрепления` («Продолжить подачу») |
| `mp-attach-kids` (sessionStorage) | ответ сервисов о детях и подопечных в прототипе: `auto` / `none` | панель «Прототип» мастера → `AttachData` |
| `mp-attach-reqs-ui` (sessionStorage) | фильтры и сортировка «Моих заявок» гражданина | `Мои заявки гражданина` |
| `mp-attach-notifs` | `{ v:2, list:[…] }` — уведомления гражданина: `{ id, kind:'app', num, status, at, read }` — об изменении статуса заявок (демо из заявок + новые при подаче и смене статуса); `{ id, kind:'pd', ev:requested\|granted, org, bin, purpose, services, until, at, read }` — оповещения о доступе к персональным данным (25.11.2026). Общая отметка прочтения и счётчик | `AttachData` ↔ `Уведомления гражданина`, `CitizenBell` (колокольчик в шапке; событие `mp-attach-notif-change`) |
| `mp-cit-notif-scn` (sessionStorage) | демо-состояние уведомлений гражданина: `ok` / `empty` / `down` | панель «Прототип» `Уведомления гражданина` → `AttachData.unread()`, `CitizenBell` |
| `mp-cit-ses-scn` (sessionStorage) | демо-состояние журнала сессий гражданина: `ok` / `empty` / `down` | панель «Прототип» `Журнал сессий` |
| `mp-family` | `[{ iin, at }]` — дети, добавленные в «Мою семью» (родные из ГБД ФЛ и подопечные из РБДС) | `FamilyData` (window.mpFamily) ↔ `Моя семья`, `ЭПЗ ребёнка` (событие `mp-family-change`) |
| `mp-rbds-scn` (sessionStorage) | ответ РБДС в прототипе: `auto` / `down` / `fail` | `Моя семья` (панель «Прототип») → `FamilyData` |
| `mp-diary` | `[{ id, d (glu / bp / chf), ts, v, c, src:'manual' }]` — записи, добавленные гражданином в «Дневник наблюдения» (демо-записи строятся от текущей даты и не хранятся) | `EpzDiary` |
| `mp-diary-view` (sessionStorage) | `{ sel, per, cond }` — выбранное направление, период, условие глюкозы | `EpzDiary` |
| событие `mp-epz-nav` | смена раздела ЭПЗ гражданина без перехода (`history.replaceState`) | `EpzView` → `CitizenNav`, `Просмотр ЭПЗ` (крошки) |
| `mp-diary-scn` / `mp-diary-save` (sessionStorage) | ответ сервиса `ok` / `week` / `empty` / `slow` / `down`; сохранение `ok` / `fail` | панель «Прототип» `EpzDiary` (события `mp-diary-state` { ready, sel } → `EpzView`, `mp-diary-add` ← кнопка в шапке раздела ЭПЗ) |
| `mp-avatar` | фото профиля гражданина — data:URL JPEG 400×400; нет — инициалы | `CitizenNav` (окно «Изменение фото профиля») → `Header`, `Профиль гражданина`, `Услуги гражданина` (событие `mp-avatar-change`; открыть окно — событие `mp-avatar-edit`) |
| `mp-avatar-scn` (sessionStorage) | сохранение фото в прототипе: `ok` / `fail` | панель «Прототип» `Услуги гражданина`, `Профиль гражданина` → `CitizenNav` |
| `mp-home-page` | вариант главной, с которой пришёл пользователь (`Главная J - Итоговый.dc.html`, `Портал Минздрава - Главная.dc.html`…) | `PortalHeader`, `Header` на основной главной → «На главную», герб и «Выйти» в `Header` и `CitizenNav` |
| `mp-citizen-email` | электронная почта гражданина; нет ключа — демо-адрес, пустая строка — «Не указана» | `Профиль гражданина` |
| `mp-user-profile` | телефон и почта пользователя организации: `{ "<кабинет>[:<id сотрудника>]": { phone, email } }`, телефон — 10 цифр без «+7»; нет записи — демо-значения, пустая строка — «Не указан(а)» | `UserProfile` |
| `mp-user-photo:<кабинет>[:<id>]` | фото профиля пользователя организации (`biz`, `ncels`, `head`, `nn:<id>`, `fk:<id>`) — data:URL JPEG 400×400 | `UserProfile` → `Header` (бизнес), `BusinessNav`, `ArmHeader`, `ArmNav`, `АРМ НЦЭЛС`, `PortalHeader` (руководитель), `OrgReportsNav` (событие `mp-user-photo-change`) |
| `mp-user-save-scn` (sessionStorage) | сохранение в профиле пользователя организации: `ok` / `fail` (телефон, почта, фото) | панель «Прототип» `UserProfile` |
| `mp-citizen-fio` (sessionStorage) | `long` — длинное ФИО демо-гражданина для проверки переноса | панель «Прототип» `Профиль гражданина` → `Header`, `CitizenNav` (событие `mp-citizen-change`) |
| `mp-citizen-demo` (sessionStorage) | демо-персона кабинета гражданина: `f52` / `m45` / `m61` (нет ключа — Сейтжанова, вне возраста анкеты); важнее `mp-citizen-fio` | панель «Прототип» `Проверка здоровья`, `Профиль гражданина` → `Header`, `PortalHeader`, `CitizenNav`, `EpicrisisView`, `HcData` (событие `mp-citizen-change`) |
| `mp-hc-db` | `{ v:1, users:{ '<персона>': { draft:{ step, a, reach, at }, hist:[{ id, at, a, res, age, sex }] } } }` — черновик и история «Проверки здоровья» | `HcData` (window.mpHc, события `mp-hc-ready`, `mp-hc-change`) ↔ `Проверка здоровья`, `EpzView` (Скрининги, приглашение) |
| `mp-hc-profile` (sessionStorage) | сведения профиля для анкеты: `ok` / `nomo` (ПМСП не загрузилась — ввод вручную) / `fail` | панель «Прототип» `Проверка здоровья` → `HcData` |
| `mp-hc-save` (sessionStorage) | `fail` — сохранение черновика не проходит | панель «Прототип» `Проверка здоровья` → `HcData` |
| `mp-hc-slow` (sessionStorage) | `1` — медленная загрузка (скелет) | панель «Прототип» `Проверка здоровья` |
| `mp-hc-codes` (sessionStorage) | `1` — показывать номера вопросов из ПЗ (Б8.2, Л5…) | панель «Прототип» `Проверка здоровья` |
| `mp-org-head` | `{ iin, fio, post, bin, org }` — вошёл первый руководитель медорганизации (профиль с `firstHead`) | `Вход` → `PortalHeader`, `OrgRepData`, страницы отчётности руководителя |
| `mp-orgrep-db` | `{ v:3, forms:[id], resp:{ [formId]:{ exec, rev } } }` — формы организации, исполнитель и проверяющий по каждой (данные v2 сбрасываются на пример) | `OrgRepData` (window.mpOrgRep) ↔ `Администрирование отчётности`, `OrgReportsNav` (событие `mp-orgrep-change`) |
| `mp-gr-db` | `{ v:1, edits:{ '<№ РУ>': { set:{ поле:значение }, hist:[запись истории] } } }` — правки записей Государственного реестра ЛС и МИ (смена состояния РУ, внесение изменений, исправление технической ошибки) | `GosReestrData` (window.mpGr) ↔ `АРМ КФ` (пишет), `Государственный реестр` (читает; событие `mp-gr-change`) |
| `mp-gr-pub-scn` (sessionStorage) | `ok` / `loading` / `empty` / `down` — состояние открытого Госреестра для показа (сервис недоступен) | панель «Прототип» `Государственный реестр` |
| `mp-arm-user-kf` | id сотрудника КФ, от имени которого работает АРМ КФ («Работать от имени»: `akhmetov` — администратор, `rakhmanberdieva` — эксперт) | `АРМ КФ` ↔ `GrArmCard` (событие `mp-arm-change`) |
| `mp-gr-arm-ui` (sessionStorage) | поиск, фильтры, сортировка и страница журнала АРМ КФ по типу (ЛС / МИ) — сохраняются при возврате из карточки и профиля | `АРМ КФ` |
| `mp-gr-arm-scn` (sessionStorage) | `ok` / `loading` / `empty` / `down` / `denied` / `locked` — ответ реестра в АРМ КФ для показа (сбой, нет прав, запись заблокирована); «Сбросить данные» — `mpGr.reset()` | панель «Прототип» `АРМ КФ`, `GrArmCard` |
| `mp-repforms-db` | `{ v, items:{ '<форма>:<год>:<таблица>': экземпляр } }` — экземпляры таблиц статических форм 12, 17, 26: значения, статус, проверка, история | `RepFormsData` (window.mpRep) ↔ `Отчётные формы`, `Паспорт формы`, `Таблица формы`, `Печатный бланк` |
| `mp-repforms-role` | `exec` / `head` (медорганизация), `nnExec` / `nnHead` (ННЦРЗ), `uzExec` / `uzHead` (УЗ) — роль для показа | «Показ прототипа» страниц статических форм |
| `mp-repforms-scn` (sessionStorage) | `{ list, pass, table, save, excel }` — состояния для показа (загрузка, ошибка, недоступна, сбой сохранения, сценарии Excel) | «Показ прототипа» страниц статических форм |
| `mp-repforms-flash` (sessionStorage) | сообщение для следующей страницы (после удаления / создания отчёта) | `Таблица формы` → `Паспорт формы` |
| `mp-orgrep-scn` (sessionStorage) | состояние для показа: `ok` / `loading` / `error` / `noEmp` / `saveErr` | «Показ прототипа» на страницах отчётности руководителя |
| `mp-epz-child-scn` (sessionStorage) | ответ сервиса ЭПЗ ребёнка в прототипе: `data` / `partial` / `empty` / `slow` / `error` / `denied` | `ЭПЗ ребёнка` (панель «Прототип») |
| `mp-epz-child-flt` (sessionStorage) | `{ "<ИИН>:<подраздел>": { q, dd, page } }` — поиск, фильтры и страница реестров ЭПЗ ребёнка | `ЭПЗ ребёнка` |
| `mp-help-tab` (sessionStorage) | `help` / `npa` — последняя открытая вкладка панели «Материалы»; на страницах «Инструкции» и «Нормативная база» панель открывается на своей вкладке | `PortalHeader`, событие `mp-help-tab` от `HelpCenter` / `NpaBase` |

Синхронно смена роли рассылается событием:
`window.dispatchEvent(new CustomEvent('mp-role-change', { detail: id }))`.

Внутристраничная навигация по разделам — через `location.hash`
(`Паспорт услуги.dc.html#cert-pharma`, `Клинические протоколы.dc.html#standards`)
с подпиской на `hashchange`.

### Модель единой карточки заявки (AppCard)

Страница карточки синхронно в `renderVals()` кладёт модель в `window.mpCard` и микрозадачей шлёт
`window` событие `mp-card` — части `AppCard` перерисовываются. `mp-card-due-change` — сменился вариант
показа переноса срока. `mp-card-block-open` — раскрыт / свёрнут блок «История изменения сроков»
(вариант `block`), чтобы все части держали одно состояние.

## Запуск

```bash
node tools/serve.mjs        # http://localhost:5173
```

`file://` не работает: `dc-import` подтягивает соседние файлы через `fetch()`.

## Выгрузка для коллег

```bash
node tools/export.mjs       # → exports/portal-mz-rk/ и exports/portal-mz-rk.zip
```

Сборка открывается двойным кликом («00 — Открыть прототип.html»), без сервера и интернета.
Все `.dc.html` кладутся в `runtime/files.js`, а `window.fetch` отдаёт их из памяти;
React, Inter и RemixIcon подключаются локально (скачиваются один раз в `tools/.cache`).
Имена страниц не меняются, поэтому ссылки, `?query` и `#hash` работают как на сервере.
Смотреть в Chrome / Edge: Firefox не делит `localStorage` между локальными файлами.

## Правила при доработке

- Новая страница = новый `project/<Название>.dc.html` рядом с остальными, **без подпапок**.
- Шапку/подвал/ассистента подключать через `dc-import`, не копировать вёрстку.
- Цвета брать из `:root`-блока (он есть в каждом файле) — руками хексы не вбивать.
- Иконки — `ri-*-line` / `ri-*-fill`, размеры 18 / 20 / 22–24 px.
- Ссылки между страницами — относительные, с русскими именами файлов как есть.
