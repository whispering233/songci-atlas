import { describe, expect, it } from "vitest";
import { parseJuan, toWorks, type Book } from "../scripts/import-kanripo";

const dongpo: Book = { author: "sushi", repo: "KR4j0005", title: "東坡詞", juan: ["001"], headerIndent: 2 };
const baishi: Book = { author: "baishi", repo: "KR4j0047", title: "白石道人歌曲", juan: ["002"], headerIndent: 3 };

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
    const works = toWorks(parseJuan(raw, dongpo).drafts, dongpo, "001");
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
    const works = toWorks(parseJuan(raw, baishi).drafts, baishi, "002");
    expect(works).toHaveLength(1);
    expect(works[0].preface).toBe("中吕宫淳熙丙申至日余過維揚");
    expect(works[0].text).toBe("淮左名都竹西佳處");
  });
});
