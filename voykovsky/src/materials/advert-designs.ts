export type AdvertShape = 'wide' | 'tall'

/** What fills the picture beside the lettering */
export type AdvertScene = 'lawn' | 'portrait' | 'stripes' | 'skyline' | 'product' | 'plain' | 'stage' | 'sun' | 'room'

/** One invented poster: background, second colour, letters and accent */
export interface AdvertDesign { scene: AdvertScene; colours: [string, string, string, string]; title: string[]; line: string }

/** Size of the shared texture in pixels */
export const advertSheet = { width: 2048, height: 1024 }

/** Invented adverts without real brands; the first three have the colours of photo 880962516102003 */
export const advertDesigns: Record<AdvertShape, AdvertDesign[]> = {
  wide: [
    { scene: 'lawn', colours: ['#2f8f3a', '#1d5f2a', '#ffffff', '#f2d34a'], title: ['ОТДЫХАЙТЕ', 'НА ЗЕЛЁНОЙ', 'ТРАВЕ'], line: 'ВСЁ ДЛЯ САДА И ДАЧИ' },
    { scene: 'portrait', colours: ['#b8237c', '#7d1558', '#ffffff', '#f6c1dc'], title: ['ПОДАРКИ', 'К ПРАЗДНИКУ'], line: 'ЦВЕТЫ С ДОСТАВКОЙ' },
    { scene: 'stripes', colours: ['#c7261f', '#94150f', '#ffffff', '#ffd9a0'], title: ['СКИДКИ', 'ДО 40%'], line: 'ТОЛЬКО ДО КОНЦА МЕСЯЦА' },
    { scene: 'skyline', colours: ['#3f7fb5', '#bfdbea', '#ffffff', '#1f3d5c'], title: ['КВАРТИРЫ', 'У ПАРКА'], line: 'КЛЮЧИ В ЭТОМ ГОДУ' },
    { scene: 'product', colours: ['#f0bf2c', '#d99a12', '#2a2118', '#c7261f'], title: ['СВЕЖИЙ', 'ХЛЕБ'], line: 'КАЖДОЕ УТРО С 7:00' },
    { scene: 'plain', colours: ['#eceeee', '#d3d8da', '#2f4c70', '#c7261f'], title: ['МЕСТО ДЛЯ', 'РЕКЛАМЫ'], line: 'СДАЁТСЯ' },
    { scene: 'stage', colours: ['#1c1730', '#5a2c86', '#ffffff', '#ff7a3c'], title: ['ЛЕТНИЙ', 'КОНЦЕРТ'], line: '12 ИЮНЯ · НАЧАЛО В 19:00' },
    { scene: 'sun', colours: ['#f08a3c', '#f8d08a', '#ffffff', '#b8401c'], title: ['ДЕТСКИЙ', 'ЛАГЕРЬ'], line: 'ТРИ СМЕНЫ НА ОЗЕРЕ' },
    { scene: 'lawn', colours: ['#2a8c93', '#175a62', '#ffffff', '#e6f2c8'], title: ['ПЕШКОМ', 'ПО ГОРОДУ'], line: 'НОВЫЕ МАРШРУТЫ' },
    { scene: 'room', colours: ['#dcd2c0', '#a98f6d', '#43352a', '#7d8c6a'], title: ['МЕБЕЛЬ', 'НА ЗАКАЗ'], line: 'ЗАМЕР БЕСПЛАТНО' },
  ],
  tall: [
    { scene: 'sun', colours: ['#3aa0c8', '#bfe4ee', '#ffffff', '#f2c33c'], title: ['ЛЕТО', 'РЯДОМ'], line: 'ОТДЫХ ЗА ГОРОДОМ' },
    { scene: 'stage', colours: ['#3a1430', '#a3284e', '#ffffff', '#f7b23c'], title: ['ТЕАТР', 'НА ПЛОЩАДИ'], line: 'ВХОД СВОБОДНЫЙ' },
    { scene: 'product', colours: ['#ede6da', '#c9b48e', '#4a3324', '#8a4b2c'], title: ['КОФЕ', 'С СОБОЙ'], line: 'ЗА УГЛОМ' },
    { scene: 'skyline', colours: ['#24476b', '#8fb2c9', '#ffffff', '#122a40'], title: ['ДОМ', 'У МЕТРО'], line: 'ОДИН ШАГ ДО ПАРКА' },
    { scene: 'portrait', colours: ['#e06a5a', '#a33d3a', '#ffffff', '#f8d4c4'], title: ['НОВЫЙ', 'СЕЗОН'], line: 'ОДЕЖДА И ОБУВЬ' },
    { scene: 'lawn', colours: ['#7aa83c', '#46701f', '#ffffff', '#f4ecc0'], title: ['ЯРМАРКА', 'ОСЕНИ'], line: 'ОВОЩИ И МЁД' },
    { scene: 'stripes', colours: ['#2b57a0', '#1a3a72', '#ffffff', '#f2c33c'], title: ['БЕГОВОЙ', 'КЛУБ'], line: 'ПО СУББОТАМ В 9:00' },
    { scene: 'room', colours: ['#cfd6d2', '#8a9a94', '#2f3b38', '#c98a4a'], title: ['УЮТНЫЙ', 'СВЕТ'], line: 'ЛАМПЫ ДЛЯ ДОМА' },
  ],
}
