/** Counts events per key in a sliding window. Lives in memory, which is enough for a single instance. */
export class Limit {
  private seen = new Map<string, number[]>();
  private swept = 0;

  constructor(
    private max: number,
    private seconds: number,
    private now = () => Date.now(),
  ) {}

  /** Seconds to wait, or 0 if the event is allowed. */
  hit(key: string): number {
    const now = this.now();
    const from = now - this.seconds * 1000;
    // Not on every hit, or a crowd of addresses would make each one slow.
    if (this.seen.size > 10000 && now - this.swept > 10000) {
      this.swept = now;
      for (const [k, times] of this.seen) if (times.at(-1)! < from) this.seen.delete(k);
    }
    const times = (this.seen.get(key) ?? []).filter((t) => t > from);
    if (times.length >= this.max) return Math.max(1, Math.ceil((times[0] - from) / 1000));
    times.push(now);
    this.seen.set(key, times);
    return 0;
  }

  forget(key: string) {
    this.seen.delete(key);
  }
}
