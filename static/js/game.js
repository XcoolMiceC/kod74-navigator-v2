/* ============================================================
   КОД 74: КИБЕРЩИТ ЮЖНОГО УРАЛА — ИГРОВОЙ ДВИЖОК (v2 · game.js)
   Чистая карточная стратегия:
   - 6 ролей команды со способностями
   - Интерактивная карта 8 локаций Челябинской области
   - 2 командные шкалы: Кибербезопасность (0..10) и Культурный код (0..10)
   - 8 уральских киберугроз (6 случайных раундов в партии, каждый запуск свежий)
   - 24-карточный арсенал из 4 мастей и 6 исторических серий
   - Формула сочетаний: Обычный (+0), Связка (+3),
     Комплексная защита (+8), Культурная серия (+10* + 2 к коду)
   - Разбор хода 1-в-1 по карточке: Решение, Культурный код, Запомни
   ============================================================ */
(function () {
  'use strict';

  var mount = document.getElementById('gameApp');
  if (!mount) return;

  var catalog = window.KOD74_CATALOG || { candidates: [], suits: [], series: [] };
  var candMap = {};
  (catalog.candidates || []).forEach(function (c) { candMap[c.id] = c; });
  var seriesMap = {};
  (catalog.series || []).forEach(function (s) { seriesMap[s.id] = s; });

  var SUIT_META = {
    history: { name: 'История и цивилизация', short: 'История', color: 'var(--suit-history)' },
    industry: { name: 'Индустрия и технологии', short: 'Индустрия', color: 'var(--suit-industry)' },
    culture: { name: 'Культура и наследие', short: 'Культура', color: 'var(--suit-culture)' },
    nature: { name: 'Природа и стихия', short: 'Природа', color: 'var(--suit-nature)' }
  };

  var FUNC_META = {
    detect: 'Обнаружение',
    verify: 'Проверка подлинности',
    prevent: 'Предотвращение',
    recover: 'Восстановление'
  };

  /* ---------- 6 Ролей команды ---------- */
  var ROLES = [
    {
      id: 'soc',
      name: 'Аналитик SOC',
      img: './static/assets/cards/role-soc.jpg',
      summary: 'Отслеживает угрозы и анализирует инциденты.',
      abilityTitle: 'Разведка угроз',
      abilityDesc: 'Раз в раунд открывает следующую карту угрозы в колоде и подсказывает ключевую функцию защиты.'
    },
    {
      id: 'soceng',
      name: 'Спец. по соц. инженерии',
      img: './static/assets/cards/role-soceng.jpg',
      summary: 'Выявляет обман, фишинг и мошеннические схемы.',
      abilityTitle: 'Антифишинг (+2)',
      abilityDesc: 'Пассивно даёт +2 к силе защиты против угроз, связанных с людьми (фишинг, QR, фальшивые сайты).'
    },
    {
      id: 'pentest',
      name: 'Пентестер',
      img: './static/assets/cards/role-pentest.jpg',
      summary: 'Находит и устраняет уязвимости до атаки.',
      abilityTitle: 'Аудит узла (-2)',
      abilityDesc: 'Раз в раунд проводит аудит атакуемой локации и снижает порог сложности угрозы на 2.'
    },
    {
      id: 'crypto',
      name: 'Криптограф / Админ',
      img: './static/assets/cards/role-crypto.jpg',
      summary: 'Настраивает защиту, шифрование и резервное копирование.',
      abilityTitle: 'Резервная копия',
      abilityDesc: 'Раз в раунд страхует шкалу Кибербезопасности: при провале раунда данные и очки не будут потеряны.'
    },
    {
      id: 'lead',
      name: 'Руководитель операций',
      img: './static/assets/cards/role-lead.jpg',
      summary: 'Координирует команду и распределяет ресурсы.',
      abilityTitle: '+1 карта в руке',
      abilityDesc: 'Пассивно увеличивает руку с 5 до 6 карт каждый раунд — легче собирать комплексные защиты и серии.'
    },
    {
      id: 'historian',
      name: 'Краевед-эксперт',
      img: './static/assets/cards/role-historian.jpg',
      summary: 'Отвечает за культурную часть и знания о регионе.',
      abilityTitle: 'Второй шанс и +1 код',
      abilityDesc: 'Позволяет пересдать вопрос карточки угрозы раз в раунд и даёт +1 к Культурному коду за каждую серию.'
    }
  ];

  /* ---------- 8 Локаций на карте Челябинской области ---------- */
  var NODES = [
    { id: 'taganay', name: 'ТАГАНАЙ', x: 250, y: 52 },
    { id: 'miass', name: 'МИАСС / ИЛЬМЕНЫ', x: 108, y: 112 },
    { id: 'zlatoust', name: 'ЗЛАТОУСТ', x: 392, y: 106 },
    { id: 'chelyabinsk', name: 'ЧЕЛЯБИНСК', x: 250, y: 162 },
    { id: 'turgoyak', name: 'ТУРГОЯК', x: 86, y: 214 },
    { id: 'kasli', name: 'КАСЛИ', x: 412, y: 214 },
    { id: 'magnitogorsk', name: 'МАГНИТОГОРСК', x: 146, y: 300 },
    { id: 'arkaim', name: 'АРКАИМ', x: 332, y: 300 }
  ];
  var EDGES = [
    ['taganay', 'chelyabinsk'], ['miass', 'chelyabinsk'], ['zlatoust', 'chelyabinsk'],
    ['turgoyak', 'chelyabinsk'], ['kasli', 'chelyabinsk'], ['magnitogorsk', 'chelyabinsk'],
    ['arkaim', 'chelyabinsk'], ['taganay', 'zlatoust'], ['miass', 'turgoyak'],
    ['turgoyak', 'magnitogorsk'], ['magnitogorsk', 'arkaim'], ['kasli', 'zlatoust']
  ];

  /* ---------- 24-карточный игровой арсенал (4 масти × 6 карт) ---------- */
  var ARSENAL = [
    { id: 'c04', candId: 4, suit: 'history', weight: 3, fn: 'prevent', series: null, title: 'Двойные стены Аркаима', action: 'Включить двухфакторную аутентификацию (2FA) и закрыть несанкционированный вход.' },
    { id: 'c07', candId: 7, suit: 'history', weight: 2, fn: 'prevent', series: 'chelyabinsk-hub', title: 'Челябинская крепость', action: 'Периметровая фильтрация и ограничение лавинных запросов (WAF).' },
    { id: 'c11', candId: 11, suit: 'history', weight: 2, fn: 'detect', series: 'chelyabinsk-hub', title: 'Великий Сибирский путь', action: 'Мониторинг маршрутов трафика и выявление подменённых узлов.' },
    { id: 'c10', candId: 10, suit: 'history', weight: 1, fn: 'verify', series: 'ural-europe', title: 'Уральская Европа', action: 'Проверка подлинности адресата и точного домена перед переходом.' },
    { id: 'c02', candId: 2, suit: 'history', weight: 2, fn: 'recover', series: 'turgoyak-link', title: 'Мегалиты острова Веры', action: 'Изолированный холодный архив критически важных данных.' },
    { id: 'c08', candId: 8, suit: 'history', weight: 1, fn: 'verify', series: null, title: 'Троицкая ярмарка', action: 'Проверка реквизитов продавца и защищённого платёжного шлюза до оплаты.' },

    { id: 'c14', candId: 14, suit: 'industry', weight: 3, fn: 'prevent', series: 'zlatoust-craft', title: 'Златоустовская сталь', action: 'Надёжный уникальный пароль от 12 символов с разными регистрами и символами.' },
    { id: 'c21', candId: 21, suit: 'industry', weight: 3, fn: 'prevent', series: 'industrial-rear', title: 'Броня Танкограда', action: 'Своевременная установка обновлений системы и закрытие уязвимостей ПО.' },
    { id: 'c20', candId: 20, suit: 'industry', weight: 2, fn: 'recover', series: 'industrial-rear', title: 'Сталинец-60', action: 'Аварийное восстановление сервисов и резервный план работы узла.' },
    { id: 'c17', candId: 17, suit: 'industry', weight: 2, fn: 'detect', series: null, title: 'Энергия Порогов', action: 'Непрерывный аудит сетевой нагрузки и раннее обнаружение перегрузок.' },
    { id: 'c23', candId: 23, suit: 'industry', weight: 1, fn: 'detect', series: null, title: 'Часы «Молния»', action: 'Журналирование событий по точному времени для расследования атаки.' },
    { id: 'c26', candId: 26, suit: 'industry', weight: 4, fn: 'prevent', series: null, title: 'Ракетный центр Макеева', action: 'Многослойная защита, контроль целостности и проверка обновлений ПО.' },

    { id: 'c27', candId: 27, suit: 'culture', weight: 2, fn: 'verify', series: 'chelyabinsk-hub', title: 'Челябинский верблюд', action: 'Проверка цифрового следа и подлинности финансовых реквизитов.' },
    { id: 'c28', candId: 28, suit: 'culture', weight: 2, fn: 'verify', series: 'zlatoust-craft', title: 'Крылатый конь Бушуева', action: 'Контроль цифровой подписи вложений и писем до их открытия.' },
    { id: 'c30', candId: 30, suit: 'culture', weight: 1, fn: 'detect', series: 'ural-europe', title: 'Традиция нагайбаков', action: 'Взаимовыручка и перепроверка тревожных сообщений по независимому каналу.' },
    { id: 'c39', candId: 39, suit: 'culture', weight: 2, fn: 'detect', series: 'ural-europe', title: 'Башня в селе Париж', action: 'Проверка официального канала связи, Wi-Fi точки и QR-кода.' },
    { id: 'c36', candId: 36, suit: 'culture', weight: 2, fn: 'recover', series: 'industrial-rear', title: 'Театр, ставший заводом', action: 'Быстрый перевод критических сервисов на резервную инфраструктуру.' },
    { id: 'c29', candId: 29, suit: 'culture', weight: 3, fn: 'verify', series: null, title: 'Каслинский павильон', action: 'Эталонная проверка хэш-сумм обновлений и официальных источников ПО.' },

    { id: 'c48', candId: 48, suit: 'nature', weight: 2, fn: 'verify', series: null, title: 'Маршрут Таганая', action: 'Переход только по официальным доменам (.ru, .gov.ru) без подозрительных ссылок.' },
    { id: 'c45', candId: 45, suit: 'nature', weight: 2, fn: 'detect', series: 'turgoyak-link', title: 'Прозрачность Тургояка', action: 'Анализ разрешений приложений, скрытых макросов и сетевых соединений.' },
    { id: 'c46', candId: 46, suit: 'nature', weight: 2, fn: 'prevent', series: 'zyuratkul-high', title: 'Высокогорье Зюраткуля', action: 'Изоляция сомнительных файлов и ограничение прав администратора.' },
    { id: 'c47', candId: 47, suit: 'nature', weight: 3, fn: 'detect', series: 'zyuratkul-high', title: 'Вершина Большой Нургуш', action: 'Полный обзор угроз (SOC) и раннее оповещение команды об атаке.' },
    { id: 'c41', candId: 41, suit: 'nature', weight: 3, fn: 'prevent', series: null, title: 'Щит Южного Урала', action: 'Антивирус и защитные программы, блокирующие вредоносные файлы и сайты.' },
    { id: 'c52', candId: 52, suit: 'nature', weight: 4, fn: 'recover', series: null, title: 'Урок метеорита', action: 'Аварийный протокол реагирования и быстрое восстановление узла.' }
  ];

  /* ---------- Пул из 8 уральских угроз (6 раундов в каждой партии) ---------- */
  var THREAT_POOL = [
    {
      id: 't-kirovka',
      title: 'Опасный QR на Кировке',
      category: 'Фишинг (Quishing)',
      node: 'chelyabinsk',
      art: './static/assets/art/art-thr-kirovka.jpg',
      humanFactor: true,
      power: 11,
      effectiveFns: ['verify', 'detect'],
      event: { title: 'День города на Кировке', desc: 'Повышенная активность в публичных сетях: все QR-угрозы получают +1 к сложности.', delta: 1 },
      desc: 'На афише в пешеходной зоне Кировки размещён QR-код с «выгодной акцией», но он ведёт на фишинговый сайт.',
      question: 'Как правильно распознать и остановить QR-фишинг?',
      options: [
        'Сразу авторизоваться на открывшейся странице, пока акция действует',
        'Проверить наклейку на переклейку, прочитать реальный домен в предпросмотре и закрыть поддельный сайт',
        'Ввести только SMS-код подтверждения без номера карты'
      ],
      correct: 1,
      cyberExplain: 'QR-код лишь маскирует ссылку. Предварительный просмотр URL сразу раскрывает поддельный домен, а отказ от ввода паролей и кодов полностью срывает атаку.',
      remember: 'QR-код на уличной афише — это та же ссылка: проверяй адрес сайта до перехода и никогда не вводи на нём пароли и SMS-коды.',
      candRef: 33
    },
    {
      id: 't-arkaim',
      title: 'Открытые ворота Аркаима',
      category: 'Слабая защита учётной записи',
      node: 'arkaim',
      art: './static/assets/art/art-thr-arkaim-open.jpg',
      humanFactor: false,
      power: 11,
      effectiveFns: ['prevent', 'verify'],
      event: null,
      desc: 'Доступ к важной системе защищён слабым паролем, а двухфакторная аутентификация (2FA) выключена.',
      question: 'Что защитит аккаунт, даже если пароль утёк на другом сайте?',
      options: [
        'Использование одного простого пароля на всех сервисах',
        'Уникальный пароль от 12 символов плюс двухфакторная аутентификация (2FA)',
        'Хранение пароля в открытых заметках без блокировки экрана'
      ],
      correct: 1,
      cyberExplain: 'Двойной контур защиты (уникальный сложный пароль + второй фактор из приложения-аутентификатора или ключа) останавливает вход по украденным базам.',
      remember: 'Двойные стены Аркаима: один пароль — это незапертые ворота, а 2FA превращает аккаунт в неприступную крепость.',
      candRef: 4
    },
    {
      id: 't-meteorite',
      title: 'Атака Челябинского метеорита',
      category: 'Сетевые атаки (DDoS)',
      node: 'chelyabinsk',
      art: './static/assets/art/art-thr-meteorite.jpg',
      humanFactor: false,
      power: 12,
      effectiveFns: ['detect', 'prevent'],
      event: null,
      desc: 'На ваши онлайн-сервисы обрушился лавинный поток запросов — система на грани отказа. Помните: одна резервная копия DDoS не предотвращает!',
      question: 'Что это за атака — DDoS (Distributed Denial of Service)?',
      options: [
        'Вирусное заражение одного файла на флешке',
        'Массовая отправка запросов на сервер, чтобы перегрузить его и сделать недоступным для реальных пользователей',
        'Плановая перезагрузка после обновления'
      ],
      correct: 1,
      cyberExplain: 'Против DDoS нужны обнаружение аномального трафика и фильтрация/сдерживание запросов (WAF, защита канала), а не только бэкап.',
      remember: 'DDoS — это цифровой «метеоритный дождь» запросов: от него спасают раннее обнаружение и фильтрация трафика.',
      candRef: 52
    },
    {
      id: 't-taganay',
      title: 'Фальшивый приют Таганая',
      category: 'Мошеннические сайты',
      node: 'taganay',
      art: './static/assets/art/art-thr-taganay-fake.jpg',
      humanFactor: true,
      power: 12,
      effectiveFns: ['verify', 'prevent'],
      event: { title: 'Туристический пик на Таганае', desc: 'Волна сайтов-двойников бронирования: сложность +1.', delta: 1 },
      desc: 'Вы нашли сайт `taganay-tur.ru` для бронирования приюта на Таганае, но это поддельный ресурс, созданный для кражи ваших данных.',
      question: 'Как проверить подлинность сайта бронирования перед оплатой?',
      options: [
        'Быстрее оплатить по скидке 50%, пока не разобрали места',
        'Сверить официальный домен нацпарка, проверить HTTPS-сертификат и реквизиты организации',
        'Перевести половину суммы на личную карту «администратора» для проверки'
      ],
      correct: 1,
      cyberExplain: 'Сайты-клоны имитируют дизайн и подставляют похожий домен. Проверка официального маршрута и реквизитов отсекает ловушку до ввода карты.',
      remember: 'Маршрут Таганая: сверяй адрес сайта по буквам, пользуйся официальными порталами и не переводи предоплату на незнакомые карты.',
      candRef: 48
    },
    {
      id: 't-zlatoust',
      title: 'Письмо от Музея Златоуста',
      category: 'Таргетированный фишинг',
      node: 'zlatoust',
      art: './static/assets/art/art-thr-zlatoust-mail.jpg',
      humanFactor: true,
      power: 13,
      effectiveFns: ['verify', 'detect', 'prevent'],
      event: null,
      desc: 'Пришло письмо якобы от «Музея Златоуста» с предложением сотрудничества и файлом `Презентация.docx (3,2 МБ)`, который просит включить макросы.',
      question: 'Что нужно сделать при получении неожиданного документа с запросом макросов?',
      options: [
        'Включить макросы — документ же пришёл от музея',
        'Проверить точный адрес отправителя, не включать макросы, просканировать файл антивирусом и уточнить по официальному контакту',
        'Переслать вложение коллегам, чтобы проверили на своих компьютерах'
      ],
      correct: 1,
      cyberExplain: 'Таргетированный фишинг маскируется под интересные приглашения. Отключённые макросы, проверка домена отправителя и антивирус блокируют заражение.',
      remember: 'Не доверяй красивой теме письма: проверяй домен отправителя и никогда не включай макросы в присланных документах.',
      candRef: 28
    },
    {
      id: 't-kasli',
      title: 'Трещина в форме Касли',
      category: 'Компрометация поставок ПО',
      node: 'kasli',
      art: './static/assets/art/art-thr-kasli.jpg',
      humanFactor: false,
      power: 13,
      effectiveFns: ['prevent', 'recover', 'verify'],
      event: { title: 'Волна неофициальных сборок', desc: 'Подменённые плагины и активаторы в сети: сложность +1.', delta: 1 },
      desc: 'Обновление v2.4.1 от внешнего поставщика содержит скрытые изменения, нарушающие работу системы и открывающие доступ злоумышленникам.',
      question: 'Как защитить устройства от компрометации через обновление ПО?',
      options: [
        'Отключить антивирус, чтобы «активатор» не блокировался',
        'Устанавливать обновления только из официальных источников, проверять подпись/хэш и иметь резервную копию',
        'Никогда не устанавливать никакие обновления системы'
      ],
      correct: 1,
      cyberExplain: 'Контроль официального источника обновления, цифровая подпись пакета и готовая резервная копия сводят ущерб от supply-chain атаки к нулю.',
      remember: 'Как в каслинском литье важна чистота формы, так в ПО важна чистота источника: никаких сторонних «кряков» и всегда свежий бэкап.',
      candRef: 29
    },
    {
      id: 't-turgoyak',
      title: 'Двойник Wi-Fi у Тургояка',
      category: 'Перехват в публичной сети',
      node: 'turgoyak',
      art: './static/assets/art/art-taganay.jpg',
      humanFactor: true,
      power: 11,
      effectiveFns: ['detect', 'verify', 'prevent'],
      event: null,
      desc: 'В зоне отдыха у озера появилась открытая сеть `Turgoyak_Free_VIP` без пароля, требующая «авторизацию через банковское приложение или соцсеть».',
      question: 'Как безопасно вести себя в открытой публичной Wi-Fi сети?',
      options: [
        'Зайти в онлайн-банк и ввести пароль — интернет же бесплатный',
        'Не вводить пароли и платёжные данные в открытых Wi-Fi, использовать мобильный интернет или шифрованное соединение',
        'Выключить блокировку экрана, чтобы быстрее подключиться'
      ],
      correct: 1,
      cyberExplain: 'Злоумышленники поднимают поддельные точки доступа (Evil Twin) для перехвата трафика и кражи логинов на странице авторизации.',
      remember: 'Прозрачность Тургояка: бесплатный Wi-Fi без пароля прозрачен для чужих глаз — платёжные сервисы открывай только через мобильную сеть.',
      candRef: 45
    },
    {
      id: 't-magnitka',
      title: 'Сбой контура Магнитки',
      category: 'Устаревшее ПО и уязвимость',
      node: 'magnitogorsk',
      art: './static/assets/art/art-tankograd.jpg',
      humanFactor: false,
      power: 12,
      effectiveFns: ['prevent', 'recover'],
      event: null,
      desc: 'На рабочем узле месяцами откладывались критические патчи ОС и браузера — автоматический сканер нашёл открытую уязвимость и пытается зашифровать файлы.',
      question: 'Какая связка мер лучше всего закрывает риск программ-вымогателей?',
      options: [
        'Отложить обновления ещё на полгода, чтобы «ничего не сломалось»',
        'Регулярные обновления безопасности (патчи), антивирус и изолированная резервная копия данных',
        'Удалить все программы и не пользоваться интернетом'
      ],
      correct: 1,
      cyberExplain: 'Обновления закрывают «дыры» до атаки, а изолированный бэкап гарантирует возврат файлов без уплаты выкупа.',
      remember: 'Броня Танкограда: своевременные обновления закрывают уязвимости раньше, чем до них доберутся боты.',
      candRef: 19
    }
  ];

  /* ---------- Состояние партии ---------- */
  var state = {
    phase: 'pick-role',
    roleId: 'soc',
    matchThreats: THREAT_POOL.slice(0, 6),
    round: 0,
    cyber: 5,
    culture: 4,
    nodeStatus: {},
    hand: [],
    selectedIds: [],
    quizAnswer: null,
    quizRetryUsed: false,
    abilityUsedThisRound: false,
    auditDiscount: 0,
    backupActive: false,
    scoutRevealed: false,
    lastDebrief: null,
    wins: 0,
    combosHit: 0
  };

  function getRole() {
    for (var i = 0; i < ROLES.length; i++) {
      if (ROLES[i].id === state.roleId) return ROLES[i];
    }
    return ROLES[0];
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function buildMatchDeck() {
    /* Всегда стартуем с одной из 6 иллюстрированных карточек угроз, затем перемешиваем остальные */
    var first = THREAT_POOL[0];
    var rest = shuffle(THREAT_POOL.slice(1)).slice(0, 5);
    return [first].concat(rest);
  }

  function dealHand(threat) {
    var handSize = state.roleId === 'lead' ? 6 : 5;
    var effective = ARSENAL.filter(function (c) {
      return threat.effectiveFns.indexOf(c.fn) !== -1;
    });

    var picked = [];
    var usedIds = {};
    function addCard(card) {
      if (card && !usedIds[card.id] && picked.length < handSize) {
        usedIds[card.id] = true;
        picked.push(card);
      }
    }

    var withSeries = shuffle(effective.filter(function (c) { return !!c.series; }));
    if (withSeries.length) {
      var anchor = withSeries[0];
      addCard(anchor);
      var mates = ARSENAL.filter(function (c) { return c.series === anchor.series && c.id !== anchor.id; });
      if (mates.length) addCard(mates[0]);
    }

    var suitsPresent = {};
    picked.forEach(function (c) { suitsPresent[c.suit] = true; });
    shuffle(effective).forEach(function (c) {
      if (Object.keys(suitsPresent).length < 3 && !suitsPresent[c.suit]) {
        suitsPresent[c.suit] = true;
        addCard(c);
      }
    });

    shuffle(ARSENAL).forEach(function (c) { addCard(c); });
    return shuffle(picked);
  }

  function evaluateSelection(cards, threat) {
    var baseSum = cards.reduce(function (acc, c) { return acc + c.weight; }, 0);
    if (!cards.length) {
      return {
        baseSum: 0, bonus: 0, comboName: 'Выберите 1–3 карты',
        cultureBonus: 0, roleBonus: 0, quizBonus: 0, total: 0,
        matchesThreat: true
      };
    }

    var matchesThreat = cards.some(function (c) {
      return threat.effectiveFns.indexOf(c.fn) !== -1;
    });

    var seriesCounts = {};
    cards.forEach(function (c) {
      if (c.series) seriesCounts[c.series] = (seriesCounts[c.series] || 0) + 1;
    });
    var matchedSeriesId = null;
    Object.keys(seriesCounts).forEach(function (sid) {
      if (seriesCounts[sid] >= 2) matchedSeriesId = sid;
    });

    var uniqueSuits = {};
    var uniqueFns = {};
    cards.forEach(function (c) { uniqueSuits[c.suit] = true; uniqueFns[c.fn] = true; });
    var isComplex = cards.length === 3 && Object.keys(uniqueSuits).length === 3 && Object.keys(uniqueFns).length >= 2;

    var bySuit = {};
    cards.forEach(function (c) {
      if (!bySuit[c.suit]) bySuit[c.suit] = {};
      bySuit[c.suit][c.fn] = true;
    });
    var isLink = false;
    Object.keys(bySuit).forEach(function (s) {
      if (Object.keys(bySuit[s]).length >= 2) isLink = true;
    });

    var bonus = 0;
    var comboName = 'Обычный набор (+0)';
    var cultureBonus = 0;

    if (matchesThreat) {
      if (matchedSeriesId) {
        bonus = 10;
        var sObj = seriesMap[matchedSeriesId];
        comboName = 'Культурная серия «' + (sObj ? sObj.name : matchedSeriesId) + '» (+10)';
        cultureBonus = 2 + (state.roleId === 'historian' ? 1 : 0);
      } else if (isComplex) {
        bonus = 8;
        comboName = 'Комплексная защита — 3 разные масти (+8)';
        cultureBonus = 1;
      } else if (isLink) {
        bonus = 3;
        comboName = 'Связка — 2 функции одной масти (+3)';
      }
    } else {
      comboName = 'Функция не соответствует угрозе (+0)';
    }

    var roleBonus = (state.roleId === 'soceng' && threat.humanFactor) ? 2 : 0;
    var quizBonus = (state.quizAnswer === threat.correct) ? 1 : 0;
    var effectiveBase = matchesThreat ? baseSum : Math.max(1, Math.floor(baseSum / 2));

    return {
      baseSum: effectiveBase,
      bonus: bonus,
      comboName: comboName,
      cultureBonus: cultureBonus,
      roleBonus: roleBonus,
      quizBonus: quizBonus,
      total: effectiveBase + bonus + roleBonus + quizBonus,
      matchesThreat: matchesThreat
    };
  }

  function currentThreat() {
    return state.matchThreats[state.round];
  }

  function effectiveThreshold(threat) {
    var evDelta = threat.event ? threat.event.delta : 0;
    return Math.max(4, threat.power + evDelta - state.auditDiscount);
  }

  function scrollToArena() {
    var top = mount.getBoundingClientRect().top + window.scrollY - 82;
    if (window.scrollY > top + 40) {
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
  }

  function startMatch() {
    state.phase = 'play';
    state.matchThreats = buildMatchDeck();
    state.round = 0;
    state.cyber = 5;
    state.culture = 4;
    state.nodeStatus = {};
    state.wins = 0;
    state.combosHit = 0;
    prepareRound();
    render();
    scrollToArena();
  }

  function prepareRound() {
    var t = currentThreat();
    state.hand = dealHand(t);
    state.selectedIds = [];
    state.quizAnswer = null;
    state.quizRetryUsed = false;
    state.abilityUsedThisRound = false;
    state.auditDiscount = 0;
    state.backupActive = false;
    state.scoutRevealed = false;
    state.lastDebrief = null;
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderScalePips(val, cls) {
    var html = '';
    for (var i = 1; i <= 10; i++) {
      html += '<span class="scale-pip ' + cls + (i <= val ? ' is-filled' : '') + '"></span>';
    }
    return html;
  }

  function renderMapSVG(activeNodeId) {
    var pos = {};
    NODES.forEach(function (n) { pos[n.id] = n; });

    var edgesSvg = EDGES.map(function (pair) {
      var a = pos[pair[0]], b = pos[pair[1]];
      return '<line class="map-edge" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"></line>';
    }).join('');

    var nodesSvg = NODES.map(function (n) {
      var st = state.nodeStatus[n.id] || [];
      var cls = 'map-node';
      if (n.id === activeNodeId) cls += ' is-target';
      else if (st.length && st[st.length - 1] === 'ok') cls += ' is-defended';

      var pips = '';
      for (var i = 0; i < 3; i++) {
        var pCls = 'map-pip' + (st[i] === 'ok' ? ' is-ok' : (st[i] === 'bad' ? ' is-bad' : ''));
        pips += '<rect class="' + pCls + '" x="' + (n.x - 16 + i * 12) + '" y="' + (n.y + 5) + '" width="8" height="8" rx="2"></rect>';
      }

      return (
        '<g class="' + cls + '">' +
          '<rect x="' + (n.x - 56) + '" y="' + (n.y - 22) + '" width="112" height="42" rx="11"></rect>' +
          '<text x="' + n.x + '" y="' + (n.y - 4) + '">' + esc(n.name) + '</text>' +
          pips +
        '</g>'
      );
    }).join('');

    return (
      '<svg class="ural-map" viewBox="0 0 500 348" role="img" aria-label="Карта 8 узлов Челябинской области">' +
        edgesSvg + nodesSvg +
      '</svg>'
    );
  }

  function renderHUD() {
    var role = getRole();
    var abilityBtn = '';
    if (state.phase === 'play') {
      if (role.id === 'soc') {
        abilityBtn = '<button class="btn btn--secondary btn--sm" type="button" data-use-ability' + (state.abilityUsedThisRound ? ' disabled' : '') + '>' + (state.scoutRevealed ? 'Разведка выполнена ✓' : 'Разведка SOC') + '</button>';
      } else if (role.id === 'pentest') {
        abilityBtn = '<button class="btn btn--secondary btn--sm" type="button" data-use-ability' + (state.abilityUsedThisRound ? ' disabled' : '') + '>' + (state.auditDiscount ? 'Аудит (-2) активен ✓' : 'Аудит узла (-2)') + '</button>';
      } else if (role.id === 'crypto') {
        abilityBtn = '<button class="btn btn--secondary btn--sm" type="button" data-use-ability' + (state.abilityUsedThisRound ? ' disabled' : '') + '>' + (state.backupActive ? 'Бэкап активен ✓' : 'Установить бэкап') + '</button>';
      } else {
        abilityBtn = '<span class="badge badge--accent">Пассив: ' + esc(role.abilityTitle) + '</span>';
      }
    }

    return (
      '<div class="game-hud">' +
        '<div class="hud-role">' +
          '<div class="hud-role__top">' +
            '<span class="badge badge--accent">Раунд ' + Math.min(state.round + 1, state.matchThreats.length) + ' / ' + state.matchThreats.length + '</span>' +
            '<span class="hud-role__name">' + esc(role.name) + '</span>' +
          '</div>' +
          '<p class="hud-role__desc">' + esc(role.abilityDesc) + '</p>' +
        '</div>' +
        '<div class="hud-scale">' +
          '<div class="hud-scale__head"><span>Кибербезопасность</span><b>' + state.cyber + ' / 10</b></div>' +
          '<div class="scale-pips">' + renderScalePips(state.cyber, 'scale-pip--cyber') + '</div>' +
        '</div>' +
        '<div class="hud-scale">' +
          '<div class="hud-scale__head"><span>Культурный код 74</span><b>' + state.culture + ' / 10</b></div>' +
          '<div class="scale-pips">' + renderScalePips(state.culture, 'scale-pip--culture') + '</div>' +
        '</div>' +
        '<div class="hud-actions">' +
          abilityBtn +
          '<button class="btn btn--ghost btn--sm" type="button" data-open-roles>Сменить роль</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderRolePicker() {
    var best = null;
    try { best = JSON.parse(localStorage.getItem('kod74-v2-best') || 'null'); } catch (e) {}
    return (
      '<div class="role-picker">' +
        '<div class="section__head section__head--split" style="margin-bottom:20px">' +
          '<div>' +
            '<p class="overline">Выбор роли перед партией</p>' +
            '<h2 style="margin:0">Кто возглавит <em class="serif-accent">Киберщит 74?</em></h2>' +
          '</div>' +
          (best ? '<span class="badge badge--success">Рекорд: Щит ' + best.cyber + '/10 · Код ' + best.culture + '/10</span>' : '<span class="mono-tag">[ 6 РОЛЕЙ · 6 РАУНДОВ ]</span>') +
        '</div>' +
        '<div class="role-grid">' +
          ROLES.map(function (r) {
            return (
              '<button class="role-card' + (r.id === state.roleId ? ' is-selected' : '') + '" type="button" data-pick-role="' + r.id + '">' +
                '<img src="' + r.img + '" alt="' + esc(r.name) + '" width="74" height="98">' +
                '<div>' +
                  '<div class="role-card__title">' + esc(r.name) + '</div>' +
                  '<div class="role-card__ability">' + esc(r.abilityDesc) + '</div>' +
                '</div>' +
              '</button>'
            );
          }).join('') +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:24px">' +
          '<button class="btn btn--primary" type="button" data-start-match>' +
            '<span class="btn__roll"><span>Начать операцию «КОД 74» ↗</span><span aria-hidden="true">Начать операцию «КОД 74» ↗</span></span>' +
          '</button>' +
          '<span class="mono-tag">Собирайте Связки (+3), Комплексную защиту (+8) и Культурные серии (+10)</span>' +
        '</div>' +
      '</div>'
    );
  }

  function renderPlay() {
    var threat = currentThreat();
    var threshold = effectiveThreshold(threat);
    var selectedCards = state.hand.filter(function (c) { return state.selectedIds.indexOf(c.id) !== -1; });
    var evalRes = evaluateSelection(selectedCards, threat);
    var nextThreat = state.matchThreats[state.round + 1];

    var scoutHtml = '';
    if (state.scoutRevealed) {
      scoutHtml =
        '<div class="event-banner" style="border-color:var(--primary);background:color-mix(in srgb, var(--primary) 10%, transparent)">' +
          '<b>Разведка SOC:</b> Эффективные функции сейчас — ' +
          threat.effectiveFns.map(function (f) { return FUNC_META[f]; }).join(', ') + '.' +
          (nextThreat ? ' Следующая угроза: «' + esc(nextThreat.title) + '» (узел ' + esc(nextThreat.node.toUpperCase()) + ').' : ' Это финальный раунд операции!') +
        '</div>';
    }

    var quizHtml =
      '<div class="quiz-block">' +
        '<div class="quiz-block__q">Шаг 1 · Вопрос карточки угрозы (+1 к защите и +1 к коду): ' + esc(threat.question) + '</div>' +
        '<div class="quiz-opts">' +
          threat.options.map(function (opt, idx) {
            var cls = 'quiz-opt';
            var locked = state.quizAnswer !== null;
            if (locked) {
              if (idx === threat.correct) cls += ' is-correct';
              else if (idx === state.quizAnswer) cls += ' is-wrong';
            }
            return (
              '<button class="' + cls + '" type="button" data-quiz-opt="' + idx + '"' + (locked ? ' disabled' : '') + '>' +
                '<span class="quiz-opt__key">' + ['А', 'Б', 'В'][idx] + '</span>' +
                '<span>' + esc(opt) + '</span>' +
              '</button>'
            );
          }).join('') +
        '</div>' +
        (state.quizAnswer !== null ? (
          '<div class="quiz-feedback">' +
            (state.quizAnswer === threat.correct
              ? '<b style="color:var(--success)">Верно!</b> Получен бонус +1 к силе ответа и +1 к Культурному коду.'
              : '<b style="color:var(--threat-coral)">Неточно.</b> Верный вариант — ' + ['А', 'Б', 'В'][threat.correct] + '.' +
                (state.roleId === 'historian' && !state.quizRetryUsed
                  ? ' <button class="btn btn--secondary btn--sm" type="button" data-historian-retry style="margin-left:8px">Пересдать (Краевед)</button>'
                  : '')) +
          '</div>'
        ) : '') +
      '</div>';

    var handHtml = state.hand.map(function (card) {
      var suit = SUIT_META[card.suit];
      var isSel = state.selectedIds.indexOf(card.id) !== -1;
      var fnMatches = threat.effectiveFns.indexOf(card.fn) !== -1;
      var seriesObj = card.series ? seriesMap[card.series] : null;
      return (
        '<button class="play-card' + (isSel ? ' is-selected' : '') + '" type="button" data-toggle-card="' + card.id + '" style="--card-suit-color:' + suit.color + '">' +
          '<div class="play-card__top">' +
            '<span class="play-card__suit">' + esc(suit.short) + '</span>' +
            '<span class="play-card__weight">Вес ' + card.weight + '</span>' +
          '</div>' +
          '<div class="play-card__title">' + esc(card.title) + '</div>' +
          '<div class="play-card__action">' + esc(card.action) + '</div>' +
          '<div class="play-card__foot">' +
            '<span class="badge' + (fnMatches ? ' badge--success' : '') + '">' + esc(FUNC_META[card.fn]) + (fnMatches ? ' ✓' : '') + '</span>' +
            (seriesObj ? '<span class="badge badge--accent">Серия: ' + esc(seriesObj.name.split(':')[0]) + '</span>' : '') +
          '</div>' +
        '</button>'
      );
    }).join('');

    var formulaParts = [];
    if (selectedCards.length) {
      formulaParts.push('карты ' + evalRes.baseSum);
      if (evalRes.bonus) formulaParts.push('сочетание +' + evalRes.bonus);
      if (evalRes.roleBonus) formulaParts.push('роль +' + evalRes.roleBonus);
      if (evalRes.quizBonus) formulaParts.push('вопрос +' + evalRes.quizBonus);
    }

    return (
      renderHUD() +
      '<div class="game-arena">' +
        '<div class="game-col">' +
          '<div class="threat-panel">' +
            '<div class="threat-panel__art">' +
              '<img src="' + threat.art + '" alt="' + esc(threat.title) + '">' +
              '<div class="threat-panel__scrim"></div>' +
              '<div class="threat-panel__art-meta">' +
                '<span class="badge badge--danger">Угроза · ' + esc(threat.category) + '</span>' +
                '<span class="badge">Сила угрозы: ' + threshold + '</span>' +
              '</div>' +
              '<div class="threat-panel__art-title"><h2>' + esc(threat.title) + '</h2></div>' +
            '</div>' +
            '<div class="threat-panel__body">' +
              '<p style="margin:0;color:var(--text-2);font-size:15px">' + esc(threat.desc) + '</p>' +
              (threat.event ? '<div class="event-banner"><b>Событие раунда — ' + esc(threat.event.title) + ':</b> ' + esc(threat.event.desc) + '</div>' : '') +
              scoutHtml +
              '<div class="threat-reqs">' +
                '<span class="mono-tag">Нужные функции защиты:</span>' +
                threat.effectiveFns.map(function (f) { return '<span class="badge badge--accent">' + esc(FUNC_META[f]) + '</span>'; }).join('') +
              '</div>' +
              quizHtml +
            '</div>' +
          '</div>' +

          '<div class="map-panel">' +
            '<div class="map-panel__head">' +
              '<span class="mono-tag">Карта Челябинской области · 8 узлов</span>' +
              '<span class="badge badge--danger">Атакован узел: ' + esc(threat.node.toUpperCase()) + '</span>' +
            '</div>' +
            renderMapSVG(threat.node) +
          '</div>' +
        '</div>' +

        '<div class="game-col">' +
          '<div class="combo-panel">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px">' +
              '<div>' +
                '<p class="overline" style="margin-bottom:4px">Шаг 2 · Соберите ответ (до 3 карт)</p>' +
                '<h3 style="margin:0">Рука команды (' + state.selectedIds.length + ' / 3 выбрано)</h3>' +
              '</div>' +
              '<button class="btn btn--ghost btn--sm" type="button" data-clear-cards>Сбросить выбор</button>' +
            '</div>' +

            '<div class="combo-bar">' +
              '<div>' +
                '<div class="combo-bar__power" style="color:' + (evalRes.total >= threshold ? 'var(--success)' : 'var(--text-1)') + '">' +
                  evalRes.total + ' <span style="font-size:14px;color:var(--text-3)">/ нужно ' + threshold + '</span>' +
                '</div>' +
                '<div class="combo-bar__formula">' + esc(evalRes.comboName) + (formulaParts.length ? ' · ' + formulaParts.join(' + ') : '') + '</div>' +
              '</div>' +
              (evalRes.total >= threshold
                ? '<span class="badge badge--success">Щит пробивает порог ✓</span>'
                : '<span class="badge">Ищите сочетание мастей / серий</span>') +
            '</div>' +

            (!evalRes.matchesThreat && selectedCards.length ? (
              '<div class="combo-warning">Ни одна из выбранных карт не закрывает требуемую функцию этой угрозы — бонус сочетания не активируется. Добавьте карту с пометкой «✓».</div>'
            ) : '') +

            '<div class="hand-grid">' + handHtml + '</div>' +

            '<div class="combo-actions">' +
              '<span class="mono-tag">3 разные масти = +8 · Культурная серия = +10</span>' +
              '<button class="btn btn--primary" type="button" data-resolve-round' + (selectedCards.length === 0 ? ' disabled' : '') + '>' +
                '<span class="btn__roll"><span>Применить защиту ↗</span><span aria-hidden="true">Применить защиту ↗</span></span>' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderDebrief() {
    var d = state.lastDebrief;
    var threat = currentThreat();
    var cand = candMap[threat.candRef];
    var isLast = state.round + 1 >= state.matchThreats.length;

    return (
      renderHUD() +
      '<div class="debrief-panel ' + (d.win ? 'debrief-panel--win' : 'debrief-panel--fail') + '">' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px">' +
          '<div>' +
            '<span class="badge ' + (d.win ? 'badge--success' : 'badge--danger') + '" style="margin-bottom:8px">' +
              (d.win ? 'Угроза отражена · Узел защищён' : (d.backupSaved ? 'Сработала Резервная копия Криптографа' : 'Угроза пробила контур')) +
            '</span>' +
            '<h2 style="margin:0">' + esc(threat.title) + ' — Итог раунда ' + (state.round + 1) + '</h2>' +
          '</div>' +
          '<div class="mono-tag" style="font-size:13px;color:var(--text-1)">Ваш ответ: <b>' + d.total + '</b> vs порог <b>' + d.threshold + '</b> (' + esc(d.comboName) + ')</div>' +
        '</div>' +

        '<div class="debrief-grid">' +
          '<div class="debrief-box">' +
            '<h4>01 · Решение и объяснение</h4>' +
            '<p>' + esc(threat.cyberExplain) + '</p>' +
            '<p style="color:var(--text-1)"><b>Комбинация хода:</b> ' + esc(d.comboName) + '.</p>' +
          '</div>' +
          '<div class="debrief-box">' +
            '<h4>02 · Культурный код 74</h4>' +
            (cand ? (
              '<p><b style="color:var(--suit-history)">#' + esc(cand.code) + ' ' + esc(cand.title) + '</b></p>' +
              '<p>' + esc(cand.fact) + '</p>' +
              (cand.sources && cand.sources[0]
                ? '<a href="' + esc(cand.sources[0].url) + '" target="_blank" rel="noopener">Источник: ' + esc(cand.sources[0].label) + ' ↗</a>'
                : '')
            ) : '<p>Историко-культурный сюжет Южного Урала.</p>') +
          '</div>' +
          '<div class="debrief-box">' +
            '<h4>03 · Запомни и награда</h4>' +
            '<p style="color:var(--text-1)">' + esc(threat.remember) + '</p>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">' +
              '<span class="badge ' + (d.cyberDelta >= 0 ? 'badge--success' : 'badge--danger') + '">Щит ' + (d.cyberDelta >= 0 ? '+' : '') + d.cyberDelta + '</span>' +
              '<span class="badge badge--accent">Культурный код +' + d.cultureDelta + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px">' +
          '<span class="mono-tag">Состояние карты Южного Урала обновлено</span>' +
          '<button class="btn btn--primary" type="button" data-next-round>' +
            (isLast ? 'Завершить операцию и увидеть ранг ↗' : 'Перейти к раунду ' + (state.round + 2) + ' →') +
          '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderFinish() {
    var rank = state.cyber >= 8 && state.culture >= 7
      ? 'Архитектор Киберщита 74'
      : (state.cyber >= 6 ? 'Хранитель Южного Урала' : 'Стажёр SOC · Попробуй ещё раз');

    try {
      var prev = JSON.parse(localStorage.getItem('kod74-v2-best') || 'null');
      if (!prev || (state.cyber + state.culture) >= (prev.cyber + prev.culture)) {
        localStorage.setItem('kod74-v2-best', JSON.stringify({ cyber: state.cyber, culture: state.culture, rank: rank }));
      }
    } catch (e) {}

    return (
      renderHUD() +
      '<div class="debrief-panel debrief-panel--win" style="text-align:center;max-width:860px;margin-inline:auto">' +
        '<p class="overline" style="justify-content:center">Операция «КОД 74» завершена</p>' +
        '<h2 style="margin-bottom:10px">Ранг команды: <em class="serif-accent">' + esc(rank) + '</em></h2>' +
        '<p style="color:var(--text-2);max-width:56ch;margin:0 auto 24px">' +
          'Отражено угроз: ' + state.wins + ' из ' + state.matchThreats.length + ' · Собрано сильных сочетаний: ' + state.combosHit +
          ' · Кибербезопасность: ' + state.cyber + '/10 · Культурный код: ' + state.culture + '/10.' +
        '</p>' +
        '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px">' +
          '<button class="btn btn--primary" type="button" data-start-match>Сыграть новую партию ↗</button>' +
          '<button class="btn btn--secondary" type="button" data-open-roles>Сменить роль</button>' +
          '<a class="btn btn--secondary" href="#cards">Смотреть колоду 52 карт ↓</a>' +
        '</div>' +
      '</div>'
    );
  }

  function render() {
    if (state.phase === 'pick-role') mount.innerHTML = renderRolePicker();
    else if (state.phase === 'play') mount.innerHTML = renderPlay();
    else if (state.phase === 'debrief') mount.innerHTML = renderDebrief();
    else mount.innerHTML = renderFinish();
  }

  mount.addEventListener('click', function (e) {
    var roleBtn = e.target.closest && e.target.closest('[data-pick-role]');
    if (roleBtn) {
      state.roleId = roleBtn.getAttribute('data-pick-role');
      render();
      return;
    }
    if (e.target.closest && e.target.closest('[data-start-match]')) {
      startMatch();
      return;
    }
    if (e.target.closest && e.target.closest('[data-open-roles]')) {
      state.phase = 'pick-role';
      render();
      return;
    }
    var qBtn = e.target.closest && e.target.closest('[data-quiz-opt]');
    if (qBtn && state.quizAnswer === null) {
      state.quizAnswer = parseInt(qBtn.getAttribute('data-quiz-opt'), 10);
      render();
      return;
    }
    if (e.target.closest && e.target.closest('[data-historian-retry]')) {
      state.quizRetryUsed = true;
      state.quizAnswer = null;
      render();
      return;
    }
    if (e.target.closest && e.target.closest('[data-use-ability]')) {
      if (state.abilityUsedThisRound) return;
      state.abilityUsedThisRound = true;
      if (state.roleId === 'soc') state.scoutRevealed = true;
      else if (state.roleId === 'pentest') state.auditDiscount = 2;
      else if (state.roleId === 'crypto') state.backupActive = true;
      render();
      return;
    }
    var cardBtn = e.target.closest && e.target.closest('[data-toggle-card]');
    if (cardBtn) {
      var cid = cardBtn.getAttribute('data-toggle-card');
      var pos = state.selectedIds.indexOf(cid);
      if (pos !== -1) state.selectedIds.splice(pos, 1);
      else if (state.selectedIds.length < 3) state.selectedIds.push(cid);
      render();
      return;
    }
    if (e.target.closest && e.target.closest('[data-clear-cards]')) {
      state.selectedIds = [];
      render();
      return;
    }
    if (e.target.closest && e.target.closest('[data-resolve-round]')) {
      var threat = currentThreat();
      var threshold = effectiveThreshold(threat);
      var selectedCards = state.hand.filter(function (c) { return state.selectedIds.indexOf(c.id) !== -1; });
      if (!selectedCards.length) return;
      var ev = evaluateSelection(selectedCards, threat);
      var win = ev.total >= threshold;
      var backupSaved = false;
      var cyberDelta = 0;
      var cultureDelta = (state.quizAnswer === threat.correct ? 1 : 0) + (win ? ev.cultureBonus : 0);

      if (win) {
        state.wins += 1;
        if (ev.bonus >= 3) state.combosHit += 1;
        cyberDelta = 1;
      } else if (state.backupActive) {
        backupSaved = true;
        cyberDelta = 0;
      } else {
        cyberDelta = -1;
      }

      state.cyber = Math.max(0, Math.min(10, state.cyber + cyberDelta));
      state.culture = Math.max(0, Math.min(10, state.culture + cultureDelta));
      if (!state.nodeStatus[threat.node]) state.nodeStatus[threat.node] = [];
      state.nodeStatus[threat.node].push(win || backupSaved ? 'ok' : 'bad');

      state.lastDebrief = {
        win: win,
        backupSaved: backupSaved,
        total: ev.total,
        threshold: threshold,
        comboName: ev.comboName,
        cyberDelta: cyberDelta,
        cultureDelta: cultureDelta
      };
      state.phase = 'debrief';
      render();
      scrollToArena();
      return;
    }
    if (e.target.closest && e.target.closest('[data-next-round]')) {
      if (state.round + 1 >= state.matchThreats.length) {
        state.phase = 'finish';
      } else {
        state.round += 1;
        state.phase = 'play';
        prepareRound();
      }
      render();
      scrollToArena();
    }
  });

  render();
})();
