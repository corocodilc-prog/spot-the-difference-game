/* Shiraz, Hafezieh on a rainy spring day: the octagonal Godard pavilion over the
   Tomb of Hafez, wet paved courtyard, potted topiary and flower rows, orange
   trees, pines and cypresses, the sandstone jali arcade and the Zagros foothills.
   0-345    Overcast grey sky | Zagros ridges | Distant Shiraz rooftops
   20-476   Hero pavilion (Y-sorted sprite): slate-blue ribbed dome, frieze, 8 columns
   330-472  Sandstone arcade wall with lattice arches and blue tile verse panels
   470-590  Five broad wet terrace steps up to the tomb plinth
   470-720  Rain-soaked courtyard, lawn bed (left), potted hedge row (right) */
(function (global) {
  'use strict';

  const PC = global.PixelCity;
  const { zone, story, guests } = PC.WorldLayout;

  const palette = {
    outline: '#1a1c20',
    lampGlow: '#ffe7a8',
    light: '#f4efe3',
    shade: '#6f6556',
    stone: '#ddd0b4',
    stucco: '#e6dcc4',
    roof: '#3a4656',
    copper: '#2f3a49',
    paving: '#948e84',
    tile: '#aea99f',
    grout: '#655f57',
    glass: '#20262c',
    leaves: ['#203a22', '#2f5a2c', '#4c7d36', '#7aa847', '#b2cf5e'],
    flowers: ['#2f5a2c', '#4c7d36', '#d8434f', '#f2f0ea', '#f0b8d0']
  };

  const walkableZones = [
    zone('courtyard', 'Hafezieh Rain-Soaked Courtyard', 150, 586, 950, 126),
    zone('courtyard_west', 'Orange Grove Walk', 20, 640, 220, 72),
    zone('terrace_steps', 'Tomb Terrace Steps', 500, 480, 590, 110),
    zone('west_walk', 'West Garden Walk beside the Arcade', 180, 476, 330, 112),
    zone('east_walk', 'East Garden Walk beside the Arcade', 1080, 476, 120, 104)
  ];

  const config = {
    width: 1280,
    height: 720,
    zoomLevels: [1],
    defaultZoomIndex: 0,
    defaultZoneName: 'Hafezieh, Tomb of Hafez, Shiraz',
    palette,
    spawn: { x: 760, y: 660, dir: 'up' },
    perspective: { minY: 470, maxY: 712, minScale: 1.4, maxScale: 2.15 },
    regionMaskMode: 'compiled',
    extraSkins: [
      // 9: Black chador
      { hair: '#141318', hairHi: '#2b2932', skin: '#e2b48e', shirt: '#18171c', shirtHi: '#2d2b34',
        shirtShade: '#0e0d11', accent: '#18171c', pants: '#18171c', boots: '#0c0b0e' },
      // 10: Green headscarf and green manteau
      { hair: '#2e7046', hairHi: '#4f9a63', skin: '#e8be98', shirt: '#3d8452', shirtHi: '#5aa56b',
        shirtShade: '#285c39', accent: '#2e7046', pants: '#22252b', boots: '#1a1a1c' },
      // 11: Pink manteau with a patterned red-and-gold scarf
      { hair: '#c73b38', hairHi: '#e8b43c', skin: '#ecc4a0', shirt: '#e597a6', shirtHi: '#f4bcc6',
        shirtShade: '#bd6f80', accent: '#3c8a4a', pack: '#7a3b3b', pants: '#e597a6', boots: '#3a2a26' },
      // 12: Beige trench coat with white scarf
      { hair: '#efe9dd', hairHi: '#ffffff', skin: '#efc8a4', shirt: '#d7c3a0', shirtHi: '#ead9ba',
        shirtShade: '#ad9a78', accent: '#efe9dd', pants: '#2a2c33', boots: '#ece6da' },
      // 13: Man in a black zip jacket and grey trousers
      { hair: '#1c1816', hairHi: '#3a312c', skin: '#d9a982', shirt: '#24262b', shirtHi: '#3b3f47',
        shirtShade: '#16171a', accent: '#d8dade', pants: '#55575d', boots: '#1d1d20' },
      // 14: Young man in a red hooded jacket and jeans
      { hair: '#231b17', hairHi: '#43352d', skin: '#e0b089', shirt: '#c93530', shirtHi: '#e85d52',
        shirtShade: '#8f2421', accent: '#f2f2f2', pants: '#3b5683', boots: '#e8e8e8' },
      // 15: Boy in a white-and-blue jacket
      { hair: '#2a1f1a', hairHi: '#4a3a30', skin: '#efc6a0', shirt: '#e9edf2', shirtHi: '#ffffff',
        shirtShade: '#b9c0ca', accent: '#2f63b0', pack: '#2f63b0', pants: '#3e5d90', boots: '#2b2b30' },
      // 16: Man in a grey suit jacket
      { hair: '#3b3633', hairHi: '#6b625c', skin: '#d8a882', shirt: '#4c5059', shirtHi: '#6a707b',
        shirtShade: '#33363d', accent: '#e6e6e6', pants: '#33363d', boots: '#141416' },
      // 17: Woman in a navy scarf and long black coat with red bag
      { hair: '#283a66', hairHi: '#41598f', skin: '#eac19c', shirt: '#22232a', shirtHi: '#3a3c46',
        shirtShade: '#141519', accent: '#283a66', pack: '#b52c2c', pants: '#22232a', boots: '#141416' },
      // 18: Girl in a red coat
      { hair: '#3a2a22', hairHi: '#5c4335', skin: '#f0c8a4', shirt: '#d8323a', shirtHi: '#f2626a',
        shirtShade: '#9e2229', accent: '#f4d24a', pants: '#3e5d90', boots: '#d8323a' }
    ],
    walkableZones,
    colliders: [],
    foregroundProps: [],
    regions: [
      { tag: 'building', rect: [0, 0, 1280, 470] },
      ...walkableZones.map(z => ({ tag: 'plaza', polygon: z.polygon }))
    ],
    placements: [
      // Hero pavilion standing on its circular plinth above the terrace steps
      ['pavilion', 792, 478],
      // Garden lamp at the west walk
      ['gardenLamp', 226, 506],
      // Potted topiary on the courtyard and steps
      ['shrubPotS', 872, 520],
      ['shrubPot', 694, 640],
      ['shrubPot', 606, 704],
      ['shrubPotS', 478, 718],
      ['shrubPotS', 1012, 704],
      // Flower pot row along the west lawn bed
      ['flowerPot', 206, 626], ['flowerPot', 230, 622], ['flowerPot', 254, 618],
      ['flowerPot', 278, 614], ['flowerPot', 302, 610], ['flowerPot', 326, 606],
      // Flower pot and hedge row along the east bed
      ['flowerPot', 1108, 572], ['flowerPot', 1126, 586], ['flowerPot', 1144, 600],
      ['flowerPot', 1162, 614], ['flowerPot', 1180, 628], ['flowerPot', 1198, 642],
      ['flowerPot', 1216, 656], ['flowerPot', 1234, 670], ['flowerPot', 1252, 684],
      // Foreground orange trees framing the corners
      ['orangeTree', 60, 628],
      ['orangeTree', 1238, 560]
    ],
    landmarks: [
      story('tomb_of_hafez', 'آرامگاه حافظ', 792, 496,
        'خواجه شمس‌الدین محمد حافظ، غزل‌سرای بزرگ شیراز در سده هشتم هجری (حدود ۷۱۵ تا ۷۹۲)، زیر سنگ مرمرین روی پنج پله گرد آرمیده است.',
        'این سنگ از یادبود کریم‌خان زند در سال ۱۱۸۷ قمری مانده و غزل‌های حافظ به خط نستعلیق رویش کنده شده. زائرها دست روی سنگ می‌گذارند و بیتی از او می‌خوانند.', 44),
      story('godard_pavilion', 'کلاه‌فرنگی هشت‌ستونی آندره گدار', 640, 520,
        'این کلاه‌فرنگی را آندره گدار، معمار و باستان‌شناس فرانسوی، در سال ۱۳۱۴ خورشیدی طراحی کرد: هشت ستون سنگی باریک با سرستون‌های مقرنس.',
        'ستون‌ها کتیبه‌ای هشت‌ضلعی با کاشی‌های شعر را نگه داشته‌اند و گنبدی مسی به شکل کلاه درویشان، که زیر باران بهاری آبی‌خاکستری می‌درخشد.'),
      story('fal_e_hafez', 'فال حافظ', 980, 600,
        'ایرانی‌ها دیوان حافظ را بی‌هوا باز می‌کنند تا فال بگیرند. اول نیت کن، بعد بگذار شاعر با غزلی که زیر انگشتت آمده جوابت را بدهد.',
        'می‌گویند شاه عباس و نادرشاه پس از فال گرفتن از دیوان، این آرامگاه را مرمت کردند. هنوز دم در، فال‌فروش‌ها بیت‌های چاپی فال به رهگذرها می‌دهند.'),
      story('orange_grove', 'نارنجستان باغ مصلی', 150, 668,
        'آرامگاه در باغ مصلای قدیم است که حافظ در شعرهایش ستوده، و از دیرباز درخت‌های نارنج باغ جلوی آرامگاه را پر کرده‌اند.',
        'شیراز شهر باغ‌هاست. بهار که می‌رسد، نارنج‌ها بهارنارنج می‌دهند و عطر شکوفه‌های سفیدش در همه شهر می‌پیچد.'),
      story('jali_arcade', 'رواق سنگی و کاشی‌های شعر', 360, 500,
        'دیوارهای سنگ کرم‌رنگ با طاق‌های جناغی و پنجره‌های مشبک سنگی دور باغ را گرفته‌اند، انگار حیاط اتاقی آرام است رو به آسمان.',
        'کاشی‌های آبی بالای دیوارها بیت‌های شعر دارند و تالار ستون‌دار زندی دم ورودی، اولین منظره گنبد را قاب می‌گیرد.'),
      story('spring_rain', 'باران بهاری و زاگرس', 1140, 540,
        'شیراز در دره‌ای سرسبز میان کوه‌های زاگرس است. یک باران بهاری سنگفرش‌ها را آینه می‌کند و ستون‌ها و آسمان خاکستری را در خودش نگه می‌دارد.',
        'باران باشد یا نه، خانواده‌ها، دانشجوها و زوج‌ها می‌آیند: کنار گنبد عکس یادگاری می‌گیرند، چتر شریک می‌شوند و کنار آرامگاه شعر بلند می‌خوانند.')
    ],
    npcSpawns: guests({
      // Visitors standing and walking on the terrace steps around the tomb
      steps: [
        [560, 500, null, [[700, 500], [700, 540]]],
        [600, 560],
        [652, 520, 'photographer'],
        [720, 498],
        [744, 548, null, [[906, 548]]],
        [790, 504, null, [[840, 492], [930, 500]]],
        [830, 560, 'photographer'],
        [950, 500],
        [968, 540, null, [[1060, 540], [1060, 500]]],
        [1030, 576],
        [684, 576, null, [[560, 576]]],
        [900, 580]
      ],
      // West walk beside the arcade and the lawn bed
      west: [
        [200, 560, 'umbrella', [[200, 488], [320, 488]]],
        [260, 530],
        [300, 490, null, [[460, 490]]],
        [372, 540, 'photographer'],
        [420, 570, null, [[420, 500], [480, 520]]],
        [470, 548],
        [340, 576, 'umbrella']
      ],
      // Main courtyard crowd
      courtyard: [
        [180, 660, null, [[420, 660]]],
        [236, 690, 'photographer'],
        [300, 650],
        [380, 700, null, [[380, 620], [540, 610]]],
        [430, 640],
        [540, 650, null, [[540, 600], [620, 600]]],
        [560, 690],
        [760, 690, null, [[760, 600], [900, 600]]],
        [800, 640, 'photographer'],
        [840, 700],
        [904, 666, null, [[1060, 666]]],
        [960, 640],
        [1050, 620, 'umbrella', [[930, 620]]],
        [880, 620],
        [1080, 684, null, [[920, 684]]],
        [640, 600, null, [[480, 600]]]
      ],
      // East walk between the arcade and the hedge row
      east: [
        [1110, 500, null, [[1180, 500], [1180, 540]]],
        [1150, 520],
        [1100, 550, 'photographer']
      ]
    }, [9, 13, 10, 14, 12, 16, 11, 15, 17, 0, 9, 13, 18, 3, 10, 5, 12, 14, 9, 16, 1, 17, 11, 6]),
    birds: [0, 1, 2, 3, 4].map(i => ({
      x: 60 + i * 190,
      y: 48 + (i % 3) * 22,
      speed: 18 + (i % 3) * 4,
      amp: 5,
      phase: i * 1.3
    })),
    effects: {
      outline: palette.outline,
      weather: { type: 'rain', count: 190, speed: 1.15, alpha: 0.42, color: '#e2e8ee', wind: -26 }
    }
  };

  PC.registerWorld('shiraz-hafezieh', {
    config,
    theme: { '--ui-accent': '#7fa4c8' }
  });
})(window);
