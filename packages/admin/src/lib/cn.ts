import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** className 合并：clsx 处理条件，tailwind-merge 去掉互相覆盖的 utility */
export const cn = (...inputs: ClassValue[]): string => twMerge(clsx(inputs));
