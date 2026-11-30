/** Which words of the catalogue (`suffixes.rows.<key>`) go with each row of the logic's table of suffixes, by program. */
export const SUFFIX_KEYS: Readonly<
  Record<string, 'gnuDd' | 'gnuLs' | 'macDd' | 'macLs' | 'kubernetes' | 'jvm' | 'postgres' | 'redis' | 'systemd'>
> = {
  'GNU coreutils dd': 'gnuDd',
  'GNU ls -h, du -h, df -h': 'gnuLs',
  'macOS (BSD) dd': 'macDd',
  'macOS ls -lh, du -h; du --si': 'macLs',
  'Kubernetes (memory)': 'kubernetes',
  'JVM -Xmx, -Xms': 'jvm',
  'PostgreSQL (memory settings)': 'postgres',
  'Redis (redis.conf)': 'redis',
  'systemd (MemoryMax= and others)': 'systemd',
};
