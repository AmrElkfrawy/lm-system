// New items go last. The API sorts by this number.
export const nextOrder = (items: { order: number }[]) =>
  Math.max(0, ...items.map((item) => item.order)) + 1

type Item = { id: number; order: number }

// Moves one item a step, and returns the numbers to save so that nobody shares one
export function moveItem(items: Item[], index: number, step: 1 | -1): Item[] {
  const moved = [...items]
  moved.splice(index + step, 0, ...moved.splice(index, 1))
  return moved
    .map((item, position) => ({ ...item, newOrder: position + 1 }))
    .filter(({ order, newOrder }) => order !== newOrder)
    .map(({ id, newOrder }) => ({ id, order: newOrder }))
}
