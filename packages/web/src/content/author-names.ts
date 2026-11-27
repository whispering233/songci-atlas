/**
 * 22 家词人的常用名，仅按 textbase 文件名列出（`data/textbase/*.json` 只有词与底本，没有作者名），
 * 词牌页要跨作者列名，词人页要标题。`data/compiled/authors.json` 目前只有苏轼一家。
 * TODO(T9)：authors.json 补齐 22 家后删掉本表，改从数据读（含生卒与 bio_short）。
 */
export const AUTHOR_NAMES: Record<string, string | undefined> = {
  baishi: "姜夔",
  chenyuyi: "陈与义",
  huangtingjian: "黄庭坚",
  jiangjie: "蒋捷",
  jiaxuan: "辛弃疾",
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
  yanjidao: "晏几道",
  yanshu: "晏殊",
  yemengde: "叶梦得",
  zhangxian: "张先",
  zhangxiaoxiang: "张孝祥",
  zhoubangyan: "周邦彦",
};
