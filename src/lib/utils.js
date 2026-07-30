import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** className 합치기 유틸. tailwind 클래스 충돌을 뒤쪽 우선으로 정리합니다. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
