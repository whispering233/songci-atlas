import { describe, expect, it } from "vitest";
import {
  validateProvenance,
  type ProvenanceInput,
  type ProvenanceRegistryEntry,
  type ProvenanceTextbase,
} from "@songci/shared/lib/provenance";
import type { Dataset } from "@songci/shared/types/data";

const registry: ProvenanceRegistryEntry[] = [
  { key: "念奴娇", raw: ["念奴娇", "念奴嬌"] },
  { key: "踏莎行", raw: ["踏莎行", "莎行"] },
];

const textbase: ProvenanceTextbase[] = [
  {
    authorId: "sushi",
    file: "sushi",
    pieces: [
      { rhythmic: "念奴嬌", text: "大江东去" },
      { rhythmic: "莎行", text: "雾失楼台" },
    ],
  },
];

const dataset: Dataset = {
  authors: [],
  places: [],
  stops: [],
  works: [
    {
      id: "sushi-1082-14",
      author: "sushi",
      rhythmic: "念奴娇",
      rhythmic_raw: "念奴嬌",
      text: "大江东去",
      precision: "uncertain",
      evidence: "未编年",
      source: ["《東坡詞》四库本 KR4j0005"],
    },
    {
      id: "sushi-1080-01",
      author: "sushi",
      rhythmic: "踏莎行",
      rhythmic_raw: "莎行",
      text: "雾失楼台",
      precision: "uncertain",
      evidence: "未编年",
      source: ["《東坡詞》四库本 KR4j0005"],
    },
  ],
};

const input = (): ProvenanceInput => structuredClone({ dataset, textbase, registry });
const errorsOf = (provenance: ProvenanceInput) =>
  validateProvenance(provenance).filter((issue) => issue.level === "error");

describe("validateProvenance", () => {
  it("正样本零问题：正文在底本、词牌经登记表归一、rhythmic_raw 与底本原字一致", () => {
    // 第二条的底本作《莎行》（脱「踏」字），归一后仍应等于 work.rhythmic 的《踏莎行》
    expect(validateProvenance(input())).toEqual([]);
  });

  it("正文不在底本中", () => {
    const provenance = input();
    provenance.dataset.works[0]!.text = "大江东去浪淘尽";
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("works[0].text");
    expect(errors[0]!.message).toContain("正文不在底本中");
  });

  it("未登记词牌", () => {
    const provenance = input();
    provenance.dataset.works[0]!.rhythmic = "蝶恋花";
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("works[0].rhythmic");
    expect(errors[0]!.message).toContain("未登记词牌");
  });

  it("rhythmic_raw 与底本原字不一致", () => {
    const provenance = input();
    provenance.dataset.works[0]!.rhythmic_raw = "念奴娇"; // 底本作「念奴嬌」
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("works[0].rhythmic_raw");
    expect(errors[0]!.message).toContain("与底本原字");
  });

  it("登记表同一原字指向两个词牌", () => {
    const provenance = input();
    provenance.registry.push({ key: "蝶恋花", raw: ["念奴嬌"] });
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("registry[2].raw[0]");
    expect(errors[0]!.message).toContain("同属两个词牌");
  });

  it("作者没有底本文件", () => {
    const provenance = input();
    provenance.dataset.works[0]!.author = "qinguan";
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("works[0].text");
    expect(errors[0]!.message).toContain("没有底本文件");
  });

  it("底本同一正文有多条", () => {
    const provenance = input();
    provenance.textbase[0]!.pieces.push({ rhythmic: "念奴嬌", text: "大江东去" });
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("works[0].text");
    expect(errors[0]!.message).toContain("同一正文有 2 条");
  });

  it("底本词牌未登记", () => {
    const provenance = input();
    provenance.textbase[0]!.pieces[0]!.rhythmic = "蝶恋花";
    const errors = errorsOf(provenance);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.path).toBe("works[0].rhythmic");
    expect(errors[0]!.message).toContain("底本词牌未登记");
  });
});
