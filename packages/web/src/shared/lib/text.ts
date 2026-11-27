/**
 * 四库本正文没有标点，只有全角空格（U+3000）分隔上下阕——`data/compiled/works.json`
 * 现有 20 首逐条实测如此（无一首含句读）。切分只按这个约定，不猜句子边界。
 */
export function splitQuatrains(text: string): string[] {
  return text
    .split("\u3000")
    .map((part) => part.trim())
    .filter((part) => part !== "");
}
