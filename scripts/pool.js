/** Runs fn over items, at most `size` at a time. */
export async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await fn(queue.shift());
    })
  );
}
