import type { Dataset } from "@songci/shared/types/data";

/** 并行取三份数据；缺失文件当作空集合（与校验脚本一致） */
export async function loadDataset(base = "data"): Promise<Dataset> {
  const read = async <T>(name: string, fallback: T): Promise<T> => {
    const response = await fetch(`${base}/${name}`);
    if (!response.ok) {
      if (response.status === 404) return fallback;
      throw new Error(`${name} 读取失败：${response.status}`);
    }
    return (await response.json()) as T;
  };

  const [authors, places, stops, works] = await Promise.all([
    read("authors.json", []),
    read("places.json", []),
    read("stops.json", []),
    read("works.json", []),
  ]);

  return { authors, places, stops, works };
}
