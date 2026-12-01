import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { resolveTextbaseAuthors, TEXTBASE_TO_AUTHOR } from "@songci/shared/lib/textbase";
import { AUTHOR_NAMES } from "@/content/author-names";
import type { Author } from "@songci/shared/types/data";

const dataRoot = fileURLToPath(new URL("../../../data", import.meta.url));
const authors = JSON.parse(readFileSync(join(dataRoot, "compiled/authors.json"), "utf8")) as Author[];
const textbaseFiles = readdirSync(join(dataRoot, "textbase")).filter(
  (name) => name.endsWith(".json") && name !== "normalize-map.json",
);
const namedAuthorIds = [...authors.map((author) => author.id), ...Object.keys(AUTHOR_NAMES)];
const compiledAuthorIds = authors.map((author) => author.id);

describe("resolveTextbaseAuthors", () => {
  it("22 部词集与 22 个作者 id 一一对应", () => {
    const resolved = resolveTextbaseAuthors({ textbaseFiles, compiledAuthorIds, namedAuthorIds });
    expect(resolved).toHaveLength(22);
    expect(new Set(resolved.map((item) => item.authorId)).size).toBe(22);
  });

  it("两套命名不同源的几家按表对应：baishi → jiangkui、jiaxuan → xinqiji", () => {
    const resolved = resolveTextbaseAuthors({ textbaseFiles, compiledAuthorIds, namedAuthorIds });
    const idOf = (file: string) => resolved.find((item) => item.file === file)?.authorId;
    expect(idOf("baishi")).toBe("jiangkui");
    expect(idOf("jiaxuan")).toBe("xinqiji");
    expect(idOf("sushi")).toBe("sushi");
  });

  it("词集没登记映射就报错：不许悄悄按文件名当 id", () => {
    expect(() =>
      resolveTextbaseAuthors({
        textbaseFiles: [...textbaseFiles, "xinjianji.json"],
        compiledAuthorIds,
        namedAuthorIds,
      }),
    ).toThrow(/xinjianji\.json 没有登记作者 id/);
  });

  it("映射到不存在的 id 就报错：拼错 id 会出一张空页", () => {
    expect(() =>
      resolveTextbaseAuthors({
        textbaseFiles: ["baishi.json"],
        compiledAuthorIds: [],
        namedAuthorIds: ["sushi"],
      }),
    ).toThrow(/映射到不存在的作者 id「jiangkui」/);
  });

  it("authors.json 里有作者却没有词集文件就报错：编年数据会从内容页消失", () => {
    expect(() =>
      resolveTextbaseAuthors({ textbaseFiles: ["sushi.json"], compiledAuthorIds, namedAuthorIds }),
    ).toThrow(/authors\.json 的「liqingzhao」没有对应词集文件/);
  });

  it("登记表里每个 id 都有常用名，不会出无名页", () => {
    const unnamed = Object.values(TEXTBASE_TO_AUTHOR).filter((id) => AUTHOR_NAMES[id] === undefined);
    expect(unnamed).toEqual([]);
  });
});
