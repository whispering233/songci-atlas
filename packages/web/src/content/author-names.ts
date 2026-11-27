/**
 * 22 家词人的常用名，按 `authors.id` 列出。
 *
 * `data/compiled/authors.json` 目前只有苏轼、李清照、姜夔、辛弃疾四家（有编年系地数据），
 * 其余 18 家只有文本层，没有 compiled 行——生卒、传略、站点就留空，不编；
 * 但页面标题与词牌页的跨作者列名需要常用名，所以这张表按 id 补齐 22 家。
 * 新增词集时同步补这里（`resolveTextbaseAuthors` 会校验 id 有名字）。
 */
export const AUTHOR_NAMES: Record<string, string | undefined> = {
  chenyuyi: "陈与义",
  huangtingjian: "黄庭坚",
  jiangjie: "蒋捷",
  jiangkui: "姜夔",
  liqingzhao: "李清照",
  liuguo: "刘过",
  liuyong: "柳永",
  luyou: "陆游",
  maopang: "毛滂",
  ouyangxiu: "欧阳修",
  qinguan: "秦观",
  shidazu: "史达祖",
  sushi: "苏轼",
  wuwenying: "吴文英",
  xiangziyin: "向子諲",
  xinqiji: "辛弃疾",
  yanjidao: "晏几道",
  yanshu: "晏殊",
  yemengde: "叶梦得",
  zhangxian: "张先",
  zhangxiaoxiang: "张孝祥",
  zhoubangyan: "周邦彦",
};
