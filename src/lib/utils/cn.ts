/**
 * Ghép nối danh sách class CSS gọn nhẹ, tự loại bỏ giá trị falsy.
 */
export function cn(...inputs: Array<string | false | null | undefined>): string {
  return inputs.filter(Boolean).join(' ');
}
