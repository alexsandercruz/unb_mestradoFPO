export function renderStars(count: number): string {
  return `${'★'.repeat(count)}${'☆'.repeat(3 - count)}`;
}
