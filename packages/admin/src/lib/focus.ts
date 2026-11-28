import { useEffect, useState } from "react";

export type FocusEntity = "works" | "stops" | "authors" | "places";

export interface FocusTarget {
  entity: FocusEntity;
  id: string;
}

const KEY = "admin-focus";

/** 校验屏点击后用 sessionStorage 传递目标；只在本标签页内有效 */
export const focusIssue = (target: FocusTarget): void => {
  sessionStorage.setItem(KEY, JSON.stringify(target));
};

/** 目标屏挂载时读取一次并清掉，避免下次进入仍高亮旧行 */
export function useFocusTarget(entity: FocusEntity): string | undefined {
  const [id, setId] = useState<string>();
  useEffect(() => {
    const raw = sessionStorage.getItem(KEY);
    if (raw === null) return;
    sessionStorage.removeItem(KEY);
    try {
      const target = JSON.parse(raw) as FocusTarget;
      if (target.entity === entity) setId(target.id);
    } catch {
      // 损坏的焦点值直接忽略
    }
  }, [entity]);
  return id;
}
