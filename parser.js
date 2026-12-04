// Разбор фразы по простым правилам, без AI: тип, сумма, категория.
// Новые слова можно дописывать в списки ниже.
(function (root) {
  'use strict';

  var CATEGORIES = {
    expense: ['Продукты', 'Хозтовары', 'Кафе', 'Транспорт', 'Дом', 'Услуги', 'Кредиты и долги', 'Здоровье и красота', 'Одежда', 'Развлечения', 'Другое'],
    income: ['Зарплата', 'Подработка', 'Возврат', 'Подарок', 'Другое']
  };

  // Ключи — начала слов. Знак "=" в конце означает «только слово целиком».
  // Ключ из нескольких слов — слова подряд, он важнее одиночных.
  var KEYWORDS = {
    expense: {
      'Продукты': [
        'продукт', 'еда=', 'еду=', 'еды=', 'хлеб', 'батон', 'булк', 'булоч', 'молок', 'молоч', 'кефир',
        'йогурт', 'сметан', 'творог', 'творож', 'сыр=', 'сыра=', 'сырок', 'сырк', 'масло=', 'яйц', 'яиц',
        'яйк', 'мясо=', 'мяса=', 'фарш', 'говядин', 'свинин', 'индейк', 'куриц', 'курин', 'курочк',
        'колбас', 'сосис', 'сардель', 'рыба=', 'рыбу=', 'рыбы=', 'селедк', 'пельмен', 'макарон', 'греч',
        'крупа=', 'крупу=', 'крупы=', 'рис=', 'риса=', 'мука=', 'муку=', 'муки=', 'сахар', 'соль=',
        'соли=', 'перец=', 'перца=', 'чай=', 'чая=', 'чаю=', 'печень', 'конфет', 'шоколад', 'торт=',
        'торта=', 'тортик', 'пирож', 'морожен', 'сладост', 'варень', 'овощ', 'фрукт', 'ягод', 'яблок',
        'банан', 'апельсин', 'мандарин', 'лимон=', 'лимоны=', 'лимонов=', 'виноград', 'груш', 'клубник',
        'арбуз', 'дыня=', 'дыню=', 'картош', 'картоф', 'морков', 'свекл', 'капуст', 'лук=', 'лука=',
        'чеснок', 'помидор', 'томат', 'огурец', 'огурц', 'огурчик', 'зелень=', 'салат', 'гриб=', 'грибы=',
        'грибов=', 'орех', 'сок=', 'сока=', 'соки=', 'вода=', 'воду=', 'воды=', 'минерал', 'лимонад', 'газиров', 'напиток=', 'напитки=', 'напитков=', 'компот', 'газиров',
        'пиво=', 'пива=', 'вино=', 'вина=', 'алкогол', 'снек', 'чипс', 'кофе молот', 'кофе в зерн',
        'кофе растворим', 'растворим кофе', 'молот кофе', 'плитк шоколад', 'заправк для салат',
        'детск питан', 'масло сливочн', 'масло подсолнечн'
      ],
      'Хозтовары': [
        'хозтовар', 'хозяйствен', 'порошок=', 'порошка=', 'порошки=', 'мыло=', 'мыла=', 'губка=', 'губку=',
        'губки=', 'губок=', 'салфет', 'шампун', 'гель=', 'отбеливат', 'доместос', 'фейри', 'чистящ',
        'моющ', 'средство=', 'средства=', 'швабр', 'тряпк', 'веник', 'фольг', 'освежит', 'прокладки=',
        'подгузник', 'памперс', 'дезодорант', 'бритв', 'батарейк', 'пакет=', 'пакеты=', 'пакетов=',
        'ватные=', 'хоз товар', 'бытов хими', 'быт хими', 'туалетн бумаг', 'зубн паст', 'зубн щет',
        'бумажн полотенц', 'бумажн салфет', 'мусорн пакет', 'пакет для мусор', 'стиральн порош',
        'порош стиральн', 'средств для', 'для мытья', 'для посуды=', 'таблет для посуд', 'капсул для',
        'кондиционер для', 'резинов перчат', 'хозяйствен перчат'
      ],
      'Кафе': [
        'кафе=', 'кофе=', 'кофейн', 'капучино=', 'латте=', 'ресторан', 'обед', 'ужин', 'завтрак', 'ланч',
        'пицц', 'суши=', 'ролл=', 'роллы=', 'столовая=', 'столовой=', 'столовую=', 'бургер', 'шаурм',
        'шаверм', 'фастфуд', 'макдон', 'бар=', 'баре=', 'вкусно и точка', 'доставк еды', 'бизнес ланч'
      ],
      'Транспорт': [
        // поездки
        'такси=', 'таксист', 'метро=', 'автобус', 'проезд', 'транспорт', 'поезд', 'трамва', 'троллейбус',
        'маршрутк', 'электричк', 'аэроэкспресс', 'самолет', 'авиабилет', 'каршер', 'самокат', 'паром=', 'ржд=',
        'яндекс такси', 'билет на поезд', 'билет на самолет', 'билет на автобус', 'проездн билет',
        'аренд машин', 'аренд авто', 'прокат авто', 'прокат машин', 'аренд самокат',
        // топливо
        'гсм=', 'г с м=', 'гэсээм=', 'бензин', 'топлив', 'солярк', 'дизел', 'дизтоплив', 'пропан', 'метан=',
        'газ=', 'газа=', 'газом=', 'азс=', 'агзс=', 'заправк', 'заправил', 'заправит', 'лукойл', 'роснефт',
        'газпромнефт', 'татнефт', 'газ для авто', 'газ для машин', 'газ в машин', 'газов заправк', 'автогаз',
        'заправк газ', 'заправк машин', 'заправк авто', 'заправил газ',
        // обслуживание и ремонт
        'авто=', 'автомоб', 'автоуслуг', 'машина=', 'машину=', 'машины=', 'машине=', 'машиной=', 'техосмотр', 'техобслуж', 'тех осмотр', 'технич осмотр',
        'тех обслуж', 'технич обслуж', 'диагностическ карт', 'прохожден то=', 'за то=', 'на то=', 'плановое то=',
        'сто=', 'автосервис', 'сервис=', 'сервиса=', 'сервисе=', 'услуг сервис', 'услуг авто', 'авто сервис',
        'автосалон', 'автомастерск', 'автослесар', 'автоэлектрик', 'шиномонтаж', 'шинк', 'шин монтаж', 'шиномонт',
        'шина=', 'шины=', 'шину=', 'шин=', 'резина=', 'резину=', 'резины=', 'зимн резин', 'летн резин',
        'замен резин', 'замен колес', 'замен шин', 'колесо=', 'колеса=', 'колес=', 'диски=', 'балансировк',
        'сход развал', 'развал схожд', 'автомойк', 'мойк', 'авто мойк', 'мойк машин', 'мойк авто', 'помыл машин',
        'помыть машин', 'мойк кузов', 'химчистк салон', 'химчистк авто', 'химчистк машин', 'полировк',
        'тонировк', 'ремонт машин', 'ремонт авто', 'ремонт двигател', 'ремонт подвеск', 'ремонт коробк',
        'кузовн ремонт', 'покраск машин', 'покраск авто', 'эвакуатор', 'диагностик авто', 'диагностик машин',
        'диагностик двигател',
        // запчасти и жидкости
        'автозапчаст', 'запчаст', 'запчаст для машин', 'аккумулятор', 'масло моторн', 'моторн масло',
        'масло в двигател', 'масло для двигател', 'масло в машин', 'масло для машин', 'масло в коробк',
        'замен масла', 'замен масло', 'масло трансмисс', 'трансмисс масло', 'масло машин', 'антифриз', 'тосол',
        'омывайк', 'незамерзайк', 'незамерзающ', 'омывател', 'тормозн', 'тормоз', 'колодк', 'свеч зажиган',
        'фильтр масл', 'маслян фильтр', 'воздушн фильтр', 'топливн фильтр', 'салонн фильтр', 'фильтр салон',
        'амортизатор', 'подшипник', 'ремень грм=', 'грм=', 'сцеплен', 'дворники=', 'щетк стеклоочист', 'стеклоочист',
        'глушител', 'карбюратор', 'генератор=', 'стартер=', 'фара=', 'фары=', 'бампер', 'лобов', 'автостекл',
        'автохим', 'автотовар', 'автомагазин', 'автоключ', 'автосигнал', 'сигнализац на авто', 'сигнализац на машин',
        'видеорегистратор', 'автокресл', 'автомобильн кресл', 'чехл на машин', 'чехл для машин', 'коврик в машин',
        'коврик для машин', 'коврик в авто', 'ламп для машин', 'ламп в машин', 'краск для машин', 'ароматизатор',
        'провер развал',
        // документы, дороги, стоянка
        'осаго=', 'каско=', 'страховк машин', 'страховк авто', 'страховк на машин', 'страховк на авто',
        'страхован авто', 'страхован машин', 'автострах', 'штраф', 'гибдд=', 'гаи=', 'госномер', 'автокредит',
        'транспортн налог', 'налог на машин', 'налог на авто', 'платон=', 'транспондер', 'платн дорог',
        'платн трасс', 'проезд по платн', 'парковк', 'паркинг', 'стоянк', 'автостоянк', 'гараж', 'автошкол',
        'водительск прав', 'замен прав', 'мотоцикл', 'скутер', 'мопед', 'велосипед', 'ремонт велосипед'
      ],
      'Дом': [
        'дом=', 'дома=', 'мебел', 'ремонт', 'квартир', 'аренд', 'стройматериал', 'строител', 'обустройств',
        'благоустройств', 'сад=', 'сада=', 'садов', 'дача=', 'дачу=', 'дачи=', 'рассад', 'саженц',
        'семена=', 'грунт=', 'удобрен', 'диван', 'кроват', 'шкаф', 'комод', 'стол=', 'стола=', 'стулья=',
        'стул=', 'кресл', 'матрас', 'подушк', 'одеял', 'плед', 'постельн', 'полотенц', 'штор', 'занавес',
        'ковер', 'ковр', 'зеркал', 'полка=', 'полку=', 'полки=', 'люстр', 'ламп', 'светильник', 'посуда=',
        'посуду=', 'посудомо', 'кастрюл', 'сковород', 'тарелк', 'чашк', 'чайник', 'кофеварк', 'кофемаш',
        'мясоруб', 'миксер', 'блендер', 'утюг', 'пылесос', 'микроволнов', 'холодильник', 'телевизор',
        'стиральн', 'кондиционер', 'обогреват', 'инструмент', 'дрель=', 'гвозд', 'шуруп', 'саморез',
        'клей=', 'обои=', 'обоев=', 'краска=', 'краску=', 'шпаклев', 'штукатур', 'цемент', 'ламинат',
        'линолеум', 'плитк', 'кафель', 'доска=', 'доски=', 'дверь=', 'двери=', 'кран=', 'крана=',
        'смеситель', 'розетк', 'выключател', 'строит материал', 'постельн бель', 'стиральн машин',
        'посудомоечн машин', 'бытов техник'
      ],
      'Услуги': [
        // просто «газ» — топливо (Транспорт); газ с бытовой подсказкой — сюда
        'услуг', 'жкх=', 'коммунал', 'квартплат', 'электрич', 'электроэнерг', 'свет=', 'света=',
        'газ дом=', 'газ дома=', 'газ в дом', 'газ для дом', 'газ квартир', 'газ в квартир', 'газ за квартир', 'газ жкх=',
        'газ по счетчик', 'счетчик газ', 'счетчик', 'бытов газ', 'квитанц', 'межрегионгаз', 'свет газ', 'газ свет',
        'вода газ', 'воду газ', 'газ вода=', 'газ воду=', 'газ и вод', 'газ и свет', 'свет и газ', 'вод и газ', 'жкх газ',
        'газов плит', 'отоплен', 'водоснаб', 'капремонт', 'домофон', 'интернет', 'телевиден', 'телефон',
        'связь=', 'связи=', 'мобильн', 'мтс=', 'билайн', 'мегафон', 'теле2', 'йота=', 'ростелеком',
        'подписк', 'кион=', 'иви=', 'окко=', 'кинопоиск', 'нетфликс', 'вывоз', 'за воду=', 'оплат вод',
        'горяч вод', 'холодн вод', 'за свет=', 'за газ=', 'озон премиум', 'озон подписк', 'яндекс плюс',
        'вай фай', 'детск сад', 'детсад', 'садик', 'ясл', 'кружок', 'секци', 'репетитор', 'итв=', 'кабельн',
        'ремонт телефон', 'ремонт холодильник', 'ремонт стиральн'
      ],
      'Кредиты и долги': [
        'кредит', 'займ', 'заем', 'микрозайм', 'рассрочк', 'ипотек', 'долг=', 'долга=', 'долги=', 'кредитк',
        'втб=', 'сбер=', 'сбербанк', 'альфа банк', 'альфабанк', 'альфа=', 'тинькоф', 'т банк', 'тбанк', 'совкомбанк',
        'газпромбанк', 'почта банк', 'хоум кредит', 'ренессанс', 'мтс банк', 'озон банк', 'райффайзен', 'открытие=',
        'росбанк', 'уралсиб', 'отп банк', 'платеж по кредит', 'погашен'
      ],
      'Здоровье и красота': [
        // красота
        'стрижк', 'подстриг', 'постриг', 'окраск', 'покраск волос', 'краск для волос', 'краска для волос', 'мелирован',
        'укладк', 'прическ', 'парикмахер', 'барбер', 'салон красот', 'маникюр', 'педикюр', 'ногт', 'гель лак',
        'наращив', 'ресниц', 'бров', 'визаж', 'макияж', 'косметик', 'косметолог', 'крем=', 'крема=', 'кремы=',
        'тушь', 'помад', 'пудр', 'тональн', 'духи=', 'духов=', 'парфюм', 'туалетн вод', 'эпиляц', 'депиляц',
        'шугаринг', 'солярий', 'спа=', 'пилинг', 'ботокс', 'красот', 'лак для ногт', 'маск для лиц', 'маск для волос',
        // здоровье
        'аптек', 'лекарств', 'врач', 'стоматолог', 'клиник', 'поликлиник', 'больниц', 'анализ', 'таблет',
        'витамин', 'линз', 'массаж', 'прививк', 'узи=', 'мрт=', 'градусник', 'бинт', 'пластыр', 'мазь=',
        'зуб=', 'зубы=', 'фитнес', 'спортзал'
      ],
      'Одежда': [
        'одежд', 'обув', 'куртк', 'джинс', 'плать', 'кроссовк', 'футболк', 'пижам', 'брюк', 'штан',
        'рубашк', 'свитер', 'кофт', 'юбк', 'ботин', 'сапог', 'туфл', 'тапк', 'тапоч', 'носки=', 'носков=',
        'колгот', 'шапк', 'шарф', 'перчат', 'пальто=', 'пуховик', 'костюм', 'сумк', 'халат', 'трус',
        'лифчик', 'бюстгальт', 'сандал', 'кеды=', 'блуз', 'майк', 'шорт', 'купальник', 'нижн бель'
      ],
      'Развлечения': [
        'кино=', 'кинотеатр', 'театр', 'концерт', 'музей', 'выставк', 'игра=', 'игру=', 'игры=', 'игрушк',
        'развлеч', 'отдых', 'боулинг', 'бильярд', 'аттракцион', 'квест', 'караоке', 'зоопарк', 'цирк',
        'книга=', 'книгу=', 'книги='
      ]
    },
    income: {
      'Зарплата': ['зарплат', 'зп=', 'аванс', 'оклад', 'премия=', 'премию=', 'премии=', 'премиальн'],
      'Подработка': ['подработ', 'халтур', 'фриланс', 'заказ', 'клиент'],
      'Возврат': ['возврат', 'вернули=', 'вернулся=', 'вернулось=', 'вернулись=', 'кэшбэк', 'кешбек', 'кешбэк'],
      'Подарок': ['подарок', 'подарил', 'подарили']
    }
  };

  // Магазины: учитываются, только если других подсказок во фразе нет.
  var SHOPS = {
    'Продукты': ['пятерочк', 'магнит', 'перекрест', 'ашан', 'дикси=', 'вкусвилл', 'супермаркет', 'гипермаркет'],
    'Хозтовары': ['фикспрайс', 'фикс прайс'],
    'Дом': ['леруа=', 'икеа=']
  };

  var INCOME_WORDS = ['получил', 'получен', 'получка', 'приход', 'поступил', 'поступлен', 'зачисл', 'перевод от', 'получен', 'доход', 'зарплат', 'зп=', 'заработ', 'аванс', 'премия=', 'премию=', 'премии=',
    'премиальн', 'пришл', 'пришел', 'поступил', 'поступлен', 'перевели', 'внес=', 'внесла=', 'внесли=', 'пополни',
    'подарили', 'продал', 'подработ', 'оклад', 'вернулся=', 'вернулось=', 'вернулись=', 'кэшбэк', 'кешбек', 'кешбэк'];
  // Эти слова означают доход, даже если во фразе есть «оплатил» или «купил».
  var STRONG_INCOME_WORDS = ['возврат', 'вернули='];
  var EXPENSE_WORDS = ['потрат', 'расход', 'купил', 'заплатил', 'оплат', 'отдал'];

  var UNITS = {
    'ноль': 0, 'один': 1, 'одна': 1, 'одну': 1, 'два': 2, 'две': 2, 'три': 3, 'четыре': 4, 'пять': 5,
    'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10, 'одиннадцать': 11, 'двенадцать': 12,
    'тринадцать': 13, 'четырнадцать': 14, 'пятнадцать': 15, 'шестнадцать': 16, 'семнадцать': 17,
    'восемнадцать': 18, 'девятнадцать': 19, 'двадцать': 20, 'тридцать': 30, 'сорок': 40, 'пятьдесят': 50,
    'шестьдесят': 60, 'семьдесят': 70, 'восемьдесят': 80, 'девяносто': 90, 'сто': 100, 'двести': 200,
    'триста': 300, 'четыреста': 400, 'пятьсот': 500, 'шестьсот': 600, 'семьсот': 700, 'восемьсот': 800,
    'девятьсот': 900, 'полтора': 1.5, 'полторы': 1.5
  };

  function has(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  function multiplier(word) {
    if (/^(тысяч[аиу]?|тыщ[аиу]?|тыс|к)$/.test(word)) return 1000;
    if (/^(миллион(а|ов)?|млн)$/.test(word)) return 1000000;
    return 0;
  }

  function matches(word, key) {
    return key.slice(-1) === '=' ? word === key.slice(0, -1) : word.indexOf(key) === 0;
  }

  function anyMatch(words, keys) {
    return words.some(function (w) { return keys.some(function (k) { return matches(w, k); }); });
  }

  // Лучший ключ во фразе: сначала из нескольких слов, потом тот, что сказан раньше, потом самый длинный.
  function findCategory(words, dictionary) {
    var best = null;
    Object.keys(dictionary).forEach(function (name) {
      dictionary[name].forEach(function (key) {
        var parts = key.split(' ');
        for (var i = 0; i + parts.length <= words.length; i++) {
          if (!parts.every(function (part, j) { return matches(words[i + j], part); })) continue;
          var found = { name: name, multi: parts.length > 1, at: i, length: key.length };
          if (!best || (found.multi !== best.multi ? found.multi
            : found.at !== best.at ? found.at < best.at : found.length > best.length)) best = found;
          break;
        }
      });
    });
    return best && best.name;
  }

  function categoryOfWords(words, type) {
    return findCategory(words, KEYWORDS[type]) || (type === 'expense' && findCategory(words, SHOPS)) || 'Другое';
  }

  function tokenize(text) {
    var s = text.toLowerCase().replace(/ё/g, 'е')
      .replace(/(^|[^а-я])(з[ .\/-]п|зэ ?пэ|зе ?пе)(?![а-я])/g, '$1зп') // «З/П», «зэ пэ»
      .replace(/(^|[^а-я])т\. ?р(?![а-я])/g, '$1тысяч руб')            // «15 т.р.»
      .replace(/\+/g, ' плюс ')
      .replace(/(\d)[   ](?=\d{3}(?!\d))/g, '$1') // "10 000" -> "10000"
      .replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1')            // "15.000" -> "15000"
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/₽/g, ' руб ')
      .replace(/(\d)([a-zа-я])/g, '$1 $2');
    return s.split(/[^a-zа-я0-9.]+/)
      .map(function (w) { return w.replace(/^\.+|\.+$/g, ''); })
      .filter(Boolean);
  }

  // Находит все числа во фразе, записанные цифрами или словами.
  function findNumbers(words) {
    var found = [];
    var i = 0;
    while (i < words.length) {
      var total = 0, group = 0, start = i, used = false, lastRank = Infinity;
      while (i < words.length) {
        var w = words[i];
        var mult = multiplier(w);
        if (/^\d+(\.\d+)?$/.test(w)) {
          // после "5 тысяч" можно добавить "500", а два числа подряд — это разные суммы
          if (used && !(lastRank >= 1000 && Number(w) < lastRank)) break;
          group += Number(w); lastRank = 1;
        } else if (has(UNITS, w)) {
          var v = UNITS[w];
          var rank = v >= 100 ? 100 : (v >= 20 ? 10 : 1);
          if (used && rank >= lastRank) break;
          group += v; lastRank = rank;
        } else if (mult && (used || /^(тысяч|тыщ)[ау]$/.test(w))) {
          total += (group || 1) * mult; group = 0; lastRank = mult;
        } else {
          break;
        }
        used = true;
        i++;
      }
      if (used) found.push({ value: total + group, start: start, end: i });
      else i++;
    }
    return found;
  }

  function findAmount(words) {
    var numbers = findNumbers(words);
    var kopecks = 0;

    // "50 копеек" — это добавка к рублям, а не отдельная сумма
    numbers = numbers.filter(function (n) {
      if (/^(копе|коп$)/.test(words[n.end] || '')) { kopecks = n.value / 100; return false; }
      return true;
    });

    if (!numbers.length) return { amount: kopecks || null, several: false };

    var withCurrency = numbers.filter(function (n) { return /^(руб|р$)/.test(words[n.end] || ''); });
    var afterZa = numbers.filter(function (n) { return words[n.start - 1] === 'за'; });
    var pool = withCurrency.length ? withCurrency : (afterZa.length ? afterZa : numbers);
    var best = pool.reduce(function (a, b) { return b.value > a.value ? b : a; });

    return {
      amount: Math.round((best.value + kopecks) * 100) / 100,
      several: numbers.length > 1
    };
  }

  function detectType(words) {
    if (words[0] === 'плюс') return 'income';
    if (words[0] === 'минус') return 'expense';
    if (anyMatch(words, STRONG_INCOME_WORDS)) return 'income';
    if (anyMatch(words, EXPENSE_WORDS)) return 'expense';
    if (anyMatch(words, INCOME_WORDS)) return 'income';

    // «плюс» в середине фразы: «15 тысяч плюс» — доход, «хлеб плюс молоко» — нет
    var knownExpense = categoryOfWords(words, 'expense') !== 'Другое';
    var plus = words.some(function (w, i) {
      if (w !== 'плюс') return false;
      var next = words[i + 1];
      return next === undefined || /^\d/.test(next) || has(UNITS, next);
    });
    return plus && !knownExpense ? 'income' : 'expense';
  }

  function parsePhrase(text) {
    var words = tokenize(String(text || ''));
    var type = detectType(words);

    var sum = findAmount(words);
    return { type: type, amount: sum.amount, category: categoryOfWords(words, type), severalNumbers: sum.several };
  }

  function categoryOf(text, type) { return categoryOfWords(tokenize(String(text || '')), type); }

  // Название покупки без сумм и служебных слов: по нему приложение вспоминает выбранную категорию.
  function nameKey(text) {
    return tokenize(String(text || '')).filter(function (w) {
      return !/^\d/.test(w) && !has(UNITS, w) && !multiplier(w) && !/^(руб|р$|копе|коп$)/.test(w) &&
        !/^(потрат|купил|заплатил|оплат|отдал|расход|доход|получил|плюс$|минус$|на$|за$|в$|и$)/.test(w);
    }).join(' ');
  }

  // ---------- Несколько трат в одной фразе ----------

  var CONNECTORS = /^(и|плюс|еще|а|также|потом|затем|да|ну|минус)$/;
  var UNIT_WORDS = /^(шт|штук|кг|килограм|грамм|гр$|г$|л$|литр|пачк|упаков|бутыл|банк[аиу]?$|мешк|рулон|пар[ау]?$|раз[а]?$|процент|мл$|см$|метр|дн|недел|месяц|час|минут|лет$|года?$)/;
  var CURRENCY = /^(руб|р$)/;
  var KOPECKS = /^(копе|коп$)/;

  function isVerb(w) { return anyMatch([w], EXPENSE_WORDS) || anyMatch([w], INCOME_WORDS) || anyMatch([w], STRONG_INCOME_WORDS); }

  // Суммы во фразе. Количество («10 яиц», «2 кг») суммой не считается.
  function findAmounts(words) {
    var amounts = [];
    findNumbers(words).forEach(function (n) {
      var next = words[n.end] || '';
      var last = amounts[amounts.length - 1];
      if (KOPECKS.test(next)) {
        if (last && (last.end === n.start || (CURRENCY.test(words[last.end] || '') && last.end + 1 === n.start))) {
          last.value = Math.round(last.value * 100 + n.value) / 100;
          last.end = n.end + 1;
          last.kop = true;
        } else amounts.push({ value: n.value / 100, start: n.start, end: n.end + 1, money: true });
        return;
      }
      if (UNIT_WORDS.test(next)) return;
      var money = CURRENCY.test(next);
      var before = words[n.start - 1];
      var startsPart = before === undefined || CONNECTORS.test(before) || isVerb(before) || CURRENCY.test(before);
      // «10 яиц 109 рублей»: число, слово и сразу сумма — это количество
      if (!money && before !== 'за' && startsPart && next && !/^\d/.test(next) && !has(UNITS, next) &&
        findNumbers(words.slice(n.end + 1, n.end + 2)).length) return;
      amounts.push({ value: n.value, start: n.start, end: money ? n.end + 1 : n.end, money: money });
    });
    return amounts;
  }

  function hasTypeWord(words) {
    return words[0] === 'плюс' || words[0] === 'минус' || anyMatch(words, STRONG_INCOME_WORDS) ||
      anyMatch(words, EXPENSE_WORDS) || anyMatch(words, INCOME_WORDS);
  }

  function trimConnectors(words, keepPlus) {
    var a = 0, b = words.length;
    while (a < b && (CONNECTORS.test(words[a]) || words[a] === 'на') && !(keepPlus && a === 0 && words[a] === 'плюс')) a++;
    while (b > a && CONNECTORS.test(words[b - 1])) b--;
    return words.slice(a, b);
  }

  // Каждая трата отдельно: [{ type, amount, category, text }]. Одна сумма — одна запись, как в parsePhrase.
  function parseMany(text) {
    var source = String(text || '').replace(/[,;]\s+/g, ' и ').replace(/\s+-\s+/g, ' ');
    var words = tokenize(source);
    var amounts = findAmounts(words);
    if (amounts.length < 2) {
      var one = parsePhrase(text);
      return one.amount === null ? [] : [{ type: one.type, amount: one.amount, category: one.category, text: String(text).trim() }];
    }
    // где кончается одна трата и начинается другая
    var numberFirst = words.slice(0, amounts[0].start).every(function (w) { return CONNECTORS.test(w) || isVerb(w) || w === 'на'; });
    var cuts = [0];
    for (var i = 0; i + 1 < amounts.length; i++) {
      var from = amounts[i].end, to = amounts[i + 1].start, cut = -1;
      for (var j = to - 1; j >= from; j--) if (CONNECTORS.test(words[j])) { cut = j; break; }
      if (cut < 0) cut = numberFirst ? to : from;
      cuts.push(cut);
    }
    cuts.push(words.length);
    var previousType = null;
    var phraseType = detectType(words);
    return amounts.map(function (a, k) {
      var raw = words.slice(cuts[k], cuts[k + 1]);
      var part = trimConnectors(raw, k === 0);
      if (!part.length) part = words.slice(a.start, a.end);
      var type;
      // у первой части без своего слова о доходе: если это узнаваемая трата — это расход,
      // иначе тип берём по всей фразе («получила 5000 и 3000»)
      if (k === 0) type = hasTypeWord(part) ? detectType(part) : (categoryOfWords(part, 'expense') !== 'Другое' ? 'expense' : phraseType);
      else {
        var own = part;
        if (raw[0] === 'минус') type = 'expense';
        else type = hasTypeWord(own) ? detectType(own) : (categoryOfWords(own, 'expense') !== 'Другое' ? 'expense' : previousType);
      }
      previousType = type;
      return { type: type, amount: a.value, category: categoryOfWords(part, type), text: part.join(' ') };
    });
  }

  // ---------- Долг голосом ----------

  var MONTHS = ['январ', 'феврал', 'март', 'апрел', 'ма[йя]', 'июн', 'июл', 'август', 'сентябр', 'октябр', 'ноябр', 'декабр'];

  function iso(y, m, d) {
    var date = new Date(y, m - 1, d);
    if (date.getMonth() !== m - 1 || date.getDate() !== d) return '';
    return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  function fullYear(y, m, d, today) {
    if (y) return y < 100 ? 2000 + y : y;
    var year = +today.slice(0, 4);
    return iso(year, m, d) && iso(year, m, d) < today ? year + 1 : year;
  }

  function smallNumber(text) {
    var w = tokenize(text);
    if (/^\d+$/.test(w[0])) return +w[0];
    var n = findNumbers(w)[0];
    return n ? n.value : null;
  }

  // «ВТБ 2200 рублей платёж по кредиту 20.12.2026 ежемесячно сроком на 6 месяцев»
  function parseDebt(text, today) {
    var s = ' ' + String(text || '').replace(/ё/gi, 'е') + ' ';
    var low = s.toLowerCase();
    var r = { direction: null, who: '', comment: '', currency: null, date: '', monthly: false, count: null, endless: false, sum: null, payment: null };
    function cut(re, check) {
      var m = null, all = new RegExp(re.source, 'g'), x;
      while ((x = all.exec(low))) {
        if (!check || check(x)) { m = x; break; }
        all.lastIndex = x.index + 1;
      }
      if (!m) return null;
      s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
      low = s.toLowerCase();
      return m;
    }
    today = today || '2000-01-01';

    var m = cut(/(?:^|\s)(?:до\s+|на\s+|с\s+)?(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2,4}))?\s*(?:г\.?|года?)?(?=\s)/);
    if (m) r.date = iso(fullYear(+m[3] || 0, +m[2], +m[1], today), +m[2], +m[1]);
    if (!m) {
      m = cut(new RegExp('(?:^|\\s)(?:до\\s+|на\\s+|с\\s+)?(\\d{1,2}|[а-я]+(?:\\s[а-я]+)?)\\s+(' + MONTHS.join('|') + ')[а-я]*(?:\\s+(\\d{4})\\s*(?:г\\.?|года?)?)?(?=\\s)'));
      if (m) {
        var day = smallNumber(m[1]), month = MONTHS.indexOf(MONTHS.filter(function (x) { return new RegExp('^' + x).test(m[2]); })[0]) + 1;
        if (day) r.date = iso(fullYear(+m[3] || 0, month, day, today), month, day);
      }
    }
    if (!r.date && (m = cut(/(?:^|\s)(\d{1,2})\s*(?:-?го\s+)?числа(?=\s)/))) {
      var d = +m[1], next = today.slice(0, 8) + String(d).padStart(2, '0');
      if (iso(+today.slice(0, 4), +today.slice(5, 7), d)) {
        if (next < today) { var t = new Date(+today.slice(0, 4), +today.slice(5, 7), d); next = iso(t.getFullYear(), t.getMonth() + 1, d) || next; }
        r.date = next;
      }
    }

    if (cut(/\s(?:бессрочно|без срока|постоянно|бесконечно)(?=\s)/)) r.endless = true;
    function months(m) { var n = smallNumber(m[1]); return n > 0 && n <= 600; }
    m = cut(/\s(?:сроком\s+)?(?:на\s+)?(\d+|[а-я]+(?:\s[а-я]+)?)\s+(?:месяц[а-я]*|мес\.?|платеж[а-я]*)(?=\s)/, months);
    if (m) { r.count = smallNumber(m[1]); r.monthly = true; }
    else if ((m = cut(/\s(?:сроком\s+)?на\s+(полгода|год|два года|три года|1 год|2 года|3 года)(?=\s)/))) {
      r.count = { 'полгода': 6, 'год': 12, '1 год': 12, 'два года': 24, '2 года': 24, 'три года': 36, '3 года': 36 }[m[1]];
      r.monthly = true;
    }
    if (cut(/\s(?:ежемесячн[а-я]*|каждый месяц|в месяц|помесячно|раз в месяц)(?=\s)/)) r.monthly = true;
    if (r.endless && r.monthly) r.count = null;
    if (r.monthly && !r.count) r.endless = true; // «каждый месяц» без срока — бессрочный счёт

    if (/мне\s+долж|долж[а-я]*\s+мне|дал[аи]?\s+в\s+долг|одолжил|занял[аи]?\s+(ему|ей|им)|верн[а-я]*\s+мне|\s(вернет|вернут|отдаст|отдадут)[\s,.]/.test(low)) r.direction = 'lent';
    else if (/(^|\s)я\s+долж|должна?\s|взял[аи]?\s+в\s+долг|занял[аи]?\s+у|кредит|займ|рассрочк|ипотек|оплат|платеж|счет|квартплат/.test(low)) r.direction = 'owe';
    cut(/\s(?:мне\s+должн?[а-я]*|я\s+должн?[а-я]*|должн?[а-я]*\s+мне|должн?[а-я]*)(?=\s)/);
    cut(/\s(?:дал[аи]?\s+в\s+долг|одолжил[аи]?|занял[аи]?\s+(?:ему|ей|им))(?=\s)/);

    if (/доллар|\$|usd/.test(low)) r.currency = 'USD';
    else if (/евро|€|eur/.test(low)) r.currency = 'EUR';
    else if (/руб|₽/.test(low)) r.currency = 'RUB';

    // слова в исходном написании, чтобы сохранить «ВТБ», «Иван»
    var raw = s.trim().split(/\s+/).filter(Boolean);
    var norm = raw.map(function (w) { return tokenize(w).join(' '); });
    var first = -1, last = -1, payNext = false, total = 0;
    var amounts = [];
    for (var i = 0; i < raw.length; i++) {
      var piece = norm.slice(i).join(' ').split(' ').filter(Boolean);
      if (!piece.length) continue;
      var found = findNumbers(piece)[0];
      if (!found || found.start !== 0) continue;
      // сколько исходных слов заняло число
      var used = 0, k = i;
      while (k < raw.length && used < found.end) { used += norm[k].split(' ').filter(Boolean).length; k++; }
      var value = found.value;
      if (/^(копе|коп)/.test(norm[k] || '')) { k++; }
      while (k < raw.length && /^(руб|р$|₽|доллар|долл|евро|\$|€|usd|eur)/i.test(norm[k] || raw[k])) k++;
      var label = (norm[i - 1] || '') + ' ' + (norm[i - 2] || '');
      amounts.push({ value: value, from: i, to: k, payment: /платеж|по$|взнос/.test(label), whole: /долг|всего|сумм|итого/.test(label) });
      if (first < 0) first = i;
      last = k;
      i = k - 1;
    }
    if (amounts.length) {
      var pay = amounts.filter(function (a) { return a.payment; })[0];
      var whole = amounts.filter(function (a) { return a.whole && a !== pay; })[0];
      var rest = amounts.filter(function (a) { return a !== pay && a !== whole; });
      if (r.monthly) {
        r.payment = (pay || (whole ? rest[0] : rest[0]) || amounts[0]).value;
        if (whole) r.sum = whole.value;
        else if (pay && rest[0]) r.sum = rest[0].value;
      } else r.sum = (whole || amounts[0]).value;
    }
    var stop = /^(платеж[а-я]*|по|на|за|в|от|и)$/i;
    var who = raw.slice(0, first < 0 ? raw.length : first).filter(function (w, n, list) {
      return !(n === list.length - 1 && stop.test(w)) && !/^(долг|сумм[аы]?|всего|итого)$/i.test(w);
    });
    var comment = first < 0 ? [] : raw.filter(function (w, n) {
      if (n < first) return false;
      return !amounts.some(function (a) { return n >= a.from && n < a.to; }) && !/^(долг|сумм[аы]?|всего|итого)$/i.test(w);
    });
    // «платёж по кредиту» оставляем, одиночное «по» в конце убираем
    while (comment.length && /^(и|на|до|с|по|в|вернет,?|вернут,?|отдаст,?|отдадут,?|вернуть,?|отдать,?)$/i.test(comment[comment.length - 1].replace(/[,.]$/, ''))) comment.pop();
    while (comment.length && /^(и|до|с)$/i.test(comment[0])) comment.shift();
    r.who = who.join(' ').replace(/^[,.\s]+|[,.\s]+$/g, '');
    r.who = r.who.charAt(0).toUpperCase() + r.who.slice(1);
    r.comment = comment.join(' ').replace(/^[,.\s]+|[,.\s]+$/g, '');
    if (/^платеж[а-я]*$/i.test(r.comment)) r.comment = '';
    return r;
  }

  // ---------- Накопления голосом ----------

  var PLACES = [
    [/^(в банк|банк|на сч[её]т|на счет|сч[её]т|сберегат|сбер)/, 'Банк'], [/^(налич|кэш|кеш|дома|в конверт|под подушк)/, 'Наличные'],
    [/^(под процент|на вклад|вклад|депозит|под %)/, 'Под проценты'], [/^(на карт|карт)/, 'На карте'],
    [/^(у мам|мам)/, 'У мамы'], [/^(в копилк|копилк)/, 'Копилка'], [/^(у пап|пап)/, 'У папы']
  ];

  // Название места: знакомое слово в любом месте куска, иначе первые слова.
  function placeName(words) {
    var list = words.filter(function (w) { return !/^(руб|р$|рублей|тысяч|тыс)/.test(w); });
    for (var at = 0; at < list.length; at++) {
      var text = list.slice(at).join(' ');
      for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(text)) return PLACES[i][1];
    }
    var rest = list.filter(function (w) { return !/^(из|них|а|и|еще|ещ[её]|плюс|лежит|лежат|храню|хранится|остальн[а-я]*|в|на|с|со|это)$/.test(w); });
    var name = rest.slice(0, 3).join(' ');
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
  }

  // Где изменилось: место может стоять до суммы или после неё («с карты сняла 5000», «5000 наличные сняла»).
  var NOT_PLACE = /^(снял|сняла|сняли|забрал|потратил|отдал|вынул|взял|минус|убавил|ушло|добавил|положил|пополнил|отложил|прибавил|докинул|плюс|внес|еще|ещ[её]|я$|меня$|руб|р$|теперь$|сегодня$|вчера$)/;

  function placeOf(words, amount) {
    var before = words.slice(0, amount.start).filter(function (w) { return !NOT_PLACE.test(w); });
    var after = words.slice(amount.end).filter(function (w) { return !NOT_PLACE.test(w); });
    var all = before.concat(['|'], after);
    for (var at = 0; at < all.length; at++) {
      var text = all.slice(at).join(' ').split(' | ')[0].replace(/ \|$/, '');
      for (var i = 0; i < PLACES.length; i++) if (PLACES[i][0].test(text)) return PLACES[i][1];
    }
    return placeName(after) || placeName(before);
  }

  // «У меня накоплено триста тысяч, из них сто пятьдесят в банке и сто пятьдесят наличными»
  function parseSavings(text) {
    var low = ' ' + String(text || '').toLowerCase().replace(/ё/g, 'е') + ' ';
    var mode = /\s(снял|сняла|сняли|забрал|потратил|отдал|вынул|взял[аи]?|минус|убавил|ушло)/.test(low) ? 'sub'
      : /\s(добавил|положил|пополнил|отложил|прибавил|докинул|плюс|внес|еще|ещ[её])/.test(low) ? 'add' : 'set';
    var head = low, tail = '';
    var at = low.search(/\sиз (них|которых)\s|\sв том числе\s|\s(?:а )?именно\s|:/);
    if (at >= 0) { head = low.slice(0, at); tail = low.slice(at).replace(/^\s*(из (них|которых)|в том числе|(а )?именно|:)\s*/, ''); }
    var headWords = tokenize(head);
    var headAmounts = findNumbers(headWords);
    function scale(n, words) {
      var bare = !words.slice(n.start, n.end).some(function (w) { return multiplier(w); }) && !/^(руб|р$)/.test(words[n.end] || '');
      return bare && n.value < 1000 ? n.value * 1000 : n.value; // «сто пятьдесят» в разговоре о накоплениях — тысячи
    }
    var places = [];
    function readPlaces(words) {
      var nums = findNumbers(words);
      nums.forEach(function (n, i) {
        var nextStart = i + 1 < nums.length ? nums[i + 1].start : words.length;
        var prevEnd = i > 0 ? nums[i - 1].end : 0;
        var after = words.slice(n.end, nextStart).filter(function (w) { return !/^(руб|р$|рублей)/.test(w); });
        var connector = after.indexOf('и') >= 0 ? after.indexOf('и') : after.indexOf('а');
        if (connector >= 0) after = after.slice(0, connector);
        var name = placeName(after);
        if (!name) name = placeName(words.slice(prevEnd, n.start).filter(function (w) { return w !== 'и' && w !== 'а'; }));
        places.push({ name: name || 'Другое', kopecks: Math.round(scale(n, words) * 100) });
      });
    }
    if (tail) readPlaces(tokenize(tail));
    var total = null;
    if (headAmounts.length === 1 || (headAmounts.length && tail)) total = Math.round(scale(headAmounts[0], headWords) * 100);
    else if (headAmounts.length > 1) {
      readPlaces(headWords);
      total = places.reduce(function (s, p) { return s + p.kopecks; }, 0);
    }
    // «200 тысяч на вкладе» — одно место
    if (headAmounts.length === 1 && !tail && mode === 'set') {
      var after = placeName(headWords.slice(headAmounts[0].end).filter(function (w) { return !/^(руб|р$)/.test(w); }));
      if (PLACES.some(function (p) { return p[1] === after; })) places.push({ name: after, kopecks: total });
    }
    if (total === null && places.length) total = places.reduce(function (s, p) { return s + p.kopecks; }, 0);
    // «…остальные лежат наличными»: остаток общей суммы — в названное место
    var inPlaces = places.reduce(function (s, p) { return s + p.kopecks; }, 0);
    if (places.length && total > inPlaces) {
      var other = low.match(/остальн[а-я]*\s+((?:[а-я]+\s*){1,3})/);
      var otherName = other ? placeName(tokenize(other[1])) : '';
      var same = places.filter(function (p) { return p.name === (otherName || 'Другое'); })[0];
      if (same) same.kopecks += total - inPlaces;
      else places.push({ name: otherName || 'Другое', kopecks: total - inPlaces });
    }
    // «сняла 20 тысяч с карты»: где изменилось
    var place = '';
    if (!places.length && headAmounts.length === 1 && mode !== 'set') place = placeOf(headWords, headAmounts[0]);
    return { mode: places.length ? 'set' : mode, total: total, places: places, place: place };
  }

  var api = { CATEGORIES: CATEGORIES, parsePhrase: parsePhrase, parseMany: parseMany, parseDebt: parseDebt,
    parseSavings: parseSavings, categoryOf: categoryOf, nameKey: nameKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Parser = api;
})(this);
