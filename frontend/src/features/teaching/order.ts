// New items go last. The API sorts by this number.
export const nextOrder = (items: { order: number }[]) =>
  Math.max(0, ...items.map((item) => item.order)) + 1
