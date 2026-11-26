import { describe, expect, it } from "vitest";
import { parseJuan, toWorks, type Book } from "../scripts/import-kanripo";

const dongpo: Book = { author: "sushi", repo: "KR4j0005", title: "東坡詞", juan: ["001"], headerIndent: 2 };
const baishi: Book = { author: "baishi", repo: "KR4j0047", title: "白石道人歌曲", juan: ["002"], headerIndent: 3 };
const liuyong: Book = { author: "liuyong", repo: "KR4j0003", title: "樂章集", juan: ["001"], headerIndent: 2 };
const zhangxian: Book = {
  author: "zhangxian",
  repo: "KR4j0004",
  title: "安陸集",
  juan: ["001"],
  headerIndent: 2,
  stopAt: ["詩"],
};
const zhangxiaoxiang: Book = {
  author: "zhangxiaoxiang",
  repo: "KR4j0033",
  title: "于湖詞",
  juan: ["001"],
  headerIndent: 2,
};

describe("parseJuan", () => {
  it("切出词牌/小序/正文，续行小序去括号与换行标记，又能沿用上一条词牌", () => {
    const raw = [
      "#+PROPERTY: JUAN 巻一",
      "<pb:KR4j0005_WYG_001-1a>¶",
      "欽定四庫全書¶",
      "　東坡詞¶",
      "　　陽關曲(中秋作夲名小秦/王入腔)¶",
      "暮雲収盡溢清寒¶",
      "　　如夢令(元豐十年戲作¶",
      "　　　(此曲本唐莊宗製)¶",
      "　　　(因取以為名/)¶",
      "水垢何曾相受¶",
      "　　又(同/前)¶",
      "自淨方能洗彼¶",
      "　詞句下半¶",
      "　稼軒詞巻一¶",
    ].join("\n");
    const { works } = toWorks(parseJuan(raw, dongpo).drafts, dongpo, "001");
    expect(works).toEqual([
      {
        rhythmic: "陽關曲",
        preface: "中秋作夲名小秦王入腔",
        text: "暮雲収盡溢清寒",
        juan: "001",
        source: "《東坡詞》四庫本 KR4j0005 卷1",
      },
      {
        rhythmic: "如夢令",
        preface: "元豐十年戲作此曲本唐莊宗製因取以為名",
        text: "水垢何曾相受",
        juan: "001",
        source: "《東坡詞》四庫本 KR4j0005 卷1",
      },
      {
        rhythmic: "如夢令",
        preface: "同前",
        // 单缩进是上下片之间，保留为全角空格；卷尾题名不算正文
        text: "自淨方能洗彼\u3000詞句下半",
        juan: "001",
        source: "《東坡詞》四庫本 KR4j0005 卷1",
      },
    ]);
  });

  it("白石的旁谱行与题注缩进不混进正文", () => {
    const raw = [
      "　慢¶",
      "　　　揚州慢(中吕宫/)¶",
      "　　　　淳熙丙申至日余過維揚¶",
      "□□□□一□□一□□¶",
      "淮左名都竹西佳處¶",
    ].join("\n");
    const { works } = toWorks(parseJuan(raw, baishi).drafts, baishi, "002");
    expect(works).toHaveLength(1);
    expect(works[0].preface).toBe("淳熙丙申至日余過維揚");
    expect(works[0].text).toBe("淮左名都竹西佳處");
  });

  it("词牌括注是宫调的拆进 mode，不进 preface", () => {
    const raw = [
      "　　　揚州慢(中吕宫/)¶",
      "　　　　淳熙丙申至日余過維揚¶",
      "淮左名都竹西佳處¶",
      "　　　淡黄柳(正平調近/)¶",
      "空城曉角吹入垂楊陌¶",
    ].join("\n");
    const { works } = toWorks(parseJuan(raw, baishi).drafts, baishi, "002");
    expect(works.map((work) => [work.rhythmic, work.mode, work.preface])).toEqual([
      ["揚州慢", "中吕宫", "淳熙丙申至日余過維揚"],
      ["淡黄柳", "正平調近", undefined],
    ]);
  });

  it("樂章集的独立宫调标题行记进 mode，承接给其后的词条", () => {
    const raw = [
      "　樂章集¶",
      "　正宫¶",
      "　　黄鶯兒(詠/鶯)¶",
      "園林晴晝誰為主¶",
      "　　又¶",
      "暖律潛催幽谷暄和¶",
      "　大石調¶",
      "　　鬭百花(亦名/夏州)¶",
      "颯颯霜飄鴛瓦¶",
    ].join("\n");
    const { works } = toWorks(parseJuan(raw, liuyong).drafts, liuyong, "001");
    expect(works.map((work) => [work.rhythmic, work.mode, work.preface])).toEqual([
      ["黄鶯兒", "正宫", "詠鶯"],
      ["黄鶯兒", "正宫", undefined],
      ["鬭百花", "大石調", "亦名夏州"],
    ]);
  });

  it("小序里从「○」起的校记丢掉，整段是校勘语的也丢掉", () => {
    const raw = [
      "　　陽關曲(李公擇○/舊刻重出)¶",
      "濟南春好雪初晴¶",
      "　　浣溪沙(舊刻十三闋攷青杏園林/煮酒香是永叔作今刪去)¶",
      "一曲新詞酒一杯¶",
    ].join("\n");
    const { works, stats } = toWorks(parseJuan(raw, dongpo).drafts, dongpo, "001");
    expect(works.map((work) => work.preface)).toEqual(["李公擇", undefined]);
    expect(stats.gloss).toBe(2);
  });

  it("正文里的小字夹注与缺字标记一律剥离，剥离后不留括号", () => {
    const raw = [
      "　　鶯聲繞紅樓¶",
      "十畝梅花作雪飛(平/聲)冷香下攜手¶",
      "近(闕/)前舞□絲囗絲¶",
    ].join("\n");
    const { works, stats } = toWorks(parseJuan(raw, dongpo).drafts, dongpo, "001");
    expect(works[0].text).toBe("十畝梅花作雪飛冷香下攜手近前舞絲絲");
    expect(stats.notes).toBe(4);
  });

  it("「詩」以下不再收词，页眉书名行也不进正文", () => {
    const raw = [
      "　安陸集¶",
      "　詞¶",
      "　　清平樂¶",
      "屏山斜展帳巻紅綃半泥淺曲池飛海燕¶",
      "　詩¶",
      "　　題西溪無相院¶",
      "積水涵虚上下清幾家門静岸痕平¶",
      "　安陸集¶",
    ].join("\n");
    const { works } = toWorks(parseJuan(raw, zhangxian).drafts, zhangxian, "001");
    expect(works.map((work) => work.rhythmic)).toEqual(["清平樂"]);
  });

  it("于湖詞下片末行与词牌同缩进，没跟出正文的候选词牌退回上一条", () => {
    const raw = [
      "　　憶秦娥(雪)¶",
      "　　雲垂幕隂風慘澹天花落¶",
      "　　水碧湘樓閣¶",
      "　　又(梅)¶",
      "梅花發寒梢挂著瑶臺月¶",
    ].join("\n");
    const { works } = toWorks(parseJuan(raw, zhangxiaoxiang).drafts, zhangxiaoxiang, "001");
    expect(works.map((work) => [work.rhythmic, work.preface, work.text])).toEqual([
      ["憶秦娥", "雪", "雲垂幕隂風慘澹天花落\u3000水碧湘樓閣"],
      ["憶秦娥", "梅", "梅花發寒梢挂著瑶臺月"],
    ]);
  });
});

describe("转踏拆分（《淮海詞》調笑令十首）", () => {
  // 用真实底本的《王昭君》一組作样板：詩 56 字、詞 38 字、顶针处「回顧回顧」
  const POEM =
    "漢宫選女適單于明妃歛袂登氊車玉容寂寞花無主顧影徘徊泣路隅行行漸入隂山路目斷征鴻入雲去獨抱琵琶恨更深漢宫不見空回顧";
  const CI = "回顧漢宫路捍撥檀槽鸞對舞玉容寂寞花無主顧影偷彈玉筯未央宫殿知何處目送征鴻南去";
  const names = ["王昭君", "樂昌公主", "崔徽", "無雙", "灼灼", "眄眄", "崔鶯鶯", "採蓮", "煙中怨", "離魂記"];

  const block = () =>
    [
      "\u3000\u3000調笑令¶",
      ...names.flatMap((name) => [
        ...[0, 1, 2, 3].map((i) => `\u3000${POEM.slice(i * 14, i * 14 + 14)}¶`),
        `${CI}¶`,
        `\u3000\u3000\u3000右${name}¶`,
      ]),
    ].join("\n");

  const qinguan: Book = { author: "qinguan", repo: "KR4j0008", title: "淮海詞", juan: ["001"], headerIndent: 2 };

  it("拆成 10 首，每首只留词、题作小序", () => {
    const { works } = toWorks(parseJuan(block(), qinguan).drafts, qinguan, "001");
    expect(works.map((w) => w.rhythmic)).toEqual(names.map(() => "調笑令"));
    expect(works.map((w) => w.preface)).toEqual(names);
    expect(works.map((w) => w.text)).toEqual(names.map(() => CI));
  });

  it("分组数不是 10 时整条不动（宁可不拆）", () => {
    const raw = ["\u3000\u3000調笑令¶", ...[0, 1, 2, 3].map((i) => `\u3000${POEM.slice(i * 14, i * 14 + 14)}¶`), `${CI}¶`, "\u3000\u3000\u3000右王昭君¶"].join("\n");
    const { works } = toWorks(parseJuan(raw, qinguan).drafts, qinguan, "001");
    expect(works).toHaveLength(1);
    expect(works[0]?.preface).toBeUndefined();
    expect(works[0]?.text).toContain("回顧漢宫路");
  });
});
