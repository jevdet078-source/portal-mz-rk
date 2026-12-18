# Откуда что взято

Ресерч 18.12.2026. Скилл написан заново под проект; чужой код не копировался, приёмы пересказаны.
Обновлять раз в полгода или когда меняются правила Apple и Android.

## Скиллы: прочитаны целиком или по ключевым файлам

| Скилл (GitHub) | Взяли | Не взяли и почему |
|---|---|---|
| `kaankiziltug/logo-design-skill` (MIT, 9,6 тыс. звёзд) — самый полный | карта из 10 критериев, остановка на концепциях, проверки букв и стыков, библиотека знаков | показ заказчику в сером: здесь ждут готовый вид, серое остаётся внутренним шлюзом; Python-скрипты |
| `fatihaydost/brand-identity-skill`, `shadowtor/BrandDesign` (MIT) | «предложил бы я то же другому?», одна правка за круг, независимый рецензент без подсказки | подбор интерфейсных палитр и шрифтов: конфликт с AlignUI и Inter |
| `amos-neon-nidus/fusion-logo-design-skill` (MIT) | сколько смыслов влезает в знак, проверка «разбери на части» | работа от картинок-силуэтов |
| `Evian115/logo-design-skill` (лицензии нет — только идеи) | семь приёмов слияния, «можно снять, как наклейку» | тексты и примеры |
| `deserteaglemj/logo-creation-skill` (MIT) | поиск чужих чтений, размытие, «подставь на чужую вывеску» | три фиксированных пути, психология фигур |
| `neonwatty/logo-designer-skill` (MIT) | версии рядом, а не поверх | живой текст в SVG, параллельные рисовальщики без прав: отсюда берутся одинаковые знаки |

Плагины из каталога Claude (Icons8, Streamline, Supericons, Icon Creator, SVG.new, AI Logo Maker) **не
ставим**: готовые иконки и растровая генерация — источник шаблонности, а сервисы ещё и отправляют
эскизы наружу. Иконки для всех платформ собирает `variants.mjs`.

## Практика и числа

| Что | Источник |
|---|---|
| Уместный, отличимый, простой; работа в силуэте; цвет потом | Саги Хавив: https://logogeek.uk/podcast/sagi-haviv/ |
| Не показывать варианты, в которые не веришь | Том Гайсмар: https://logogeek.uk/podcast/tom-geismar |
| Три направления: осторожное, смелое, страшное | johnson banks: https://www.logodesignlove.com/how-many-options |
| Матрица идей, карта слов | https://logogeek.uk/podcast/idea-generation-techniques |
| Вертикаль толще на 5,4 % | исследование: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6802759/ |
| Круг = квадрат × 1,128 | https://bjango.com/articles/opticaladjustments/ |
| Вынос круглых и острых форм | https://en.wikipedia.org/wiki/Overshoot_(typography) |
| Гладкие углы, сглаживание 0,6 | https://www.figma.com/blog/desperately-seeking-squircles/ |
| Узлы и ручки | https://glyphsapp.com/learn/drawing-good-paths |
| Негатив — отдельный рисунок | IBM: https://www.ibm.com/design/language/ibm-logos/8-bar/ |
| Отдельная малая версия, система от одного модуля | GOV.UK: https://brand.design-system.service.gov.uk/logo-system/logo-elements |
| Просвет на 16 px | https://design.gitlab.com/product-foundations/iconography |
| iOS, Android, PWA | developer.apple.com (HIG, App icons), developer.android.com (adaptive icons), https://web.dev/articles/maskable-icon |
| Safari и тёмная тема фавикона | https://bugs.webkit.org/show_bug.cgi?id=309949 |
| Тренды | https://www.logolounge.com/trend/2026-logo-trend-report |
| Провалы госзнаков: читался как вирус, приняли за смену флага | https://mumbrella.com.au/australias-new-wattle-logo-is-a-design-storytelling-and-timing-failure-633611, https://www.creativebloq.com/news/portugal-logo-controversy |
| Казахские буквы | https://type.today/en/journal/kazakh |

**Не подтверждено источником** (практика или вывод): утоньшение негатива на 3–6 %, разрядка прописных,
отношение высоты знака к слову, порог 36 из 50 (опирается на один прогон, см. `review.md`).

## Калибровка инструментов

- `audit.mjs`: 99 образцовых одноцветных и плоских символов из библиотеки. На 24 px у 95 % исчезает ≤ 3,7 % рисунка,
  слипается ≤ 8,2 %. Узлы: медиана 31, 95 % — 112.
- `shelf.mjs`: первый раунд МЗ («всё одинаковое») — 97–100 %, второй — не выше 57 %. У 33 случайных
  чужих знаков выше 72 % — 2 % пар. Порог 72 %.
- Плотные блоки `shelf.mjs` сравнивает и по просветам: иначе любой квадрат «похож» на любой. Два сплошных круга
  всё равно дают около 80–90 % — это правда, они одинаковы.
- Проба 18.12.2026: свежий исполнитель сделал учебный знак только по скиллу. Найдено 14 неточностей, исправлены.
- Метрика не видит смысла: сердце сплошное и сердце линией для неё разные. Смотреть лист.
