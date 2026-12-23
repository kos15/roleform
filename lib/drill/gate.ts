/**
 * F36 — lets `places` callers in at once; the rest wait their turn, in order.
 * A caller that waited `wait` ms gives up and gets null. Everybody else gets a
 * function to call on the way out.
 */
export function gate(places: number): (wait: number) => Promise<(() => void) | null> {
  let free = places;
  const line: (() => void)[] = [];
  return (wait) =>
    new Promise((resolve) => {
      let left = false;
      const leave = () => {
        if (left) return;
        left = true;
        free++;
        line.shift()?.();
      };
      const enter = () => {
        clearTimeout(timer);
        free--;
        resolve(leave);
      };
      const timer = setTimeout(() => {
        line.splice(line.indexOf(enter), 1);
        resolve(null);
      }, wait);
      if (free > 0 && line.length === 0) enter();
      else line.push(enter);
    });
}
