// Every illustration in the app. They come from いらすとや (irasutoya.com), whose
// terms allow at most 20 different pictures in one commercial product, so this
// list is also the count. See docs/design.md before adding one.
const PICS = {
  hamster: [290, 420],
  'hamster-scared': [328, 420],
  'hamster-happy': [359, 420],
  'hamster-sleep': [365, 420],
  'hamster-trouble': [390, 420],
  bear: [337, 400],
  cat: [365, 400],
  rabbit: [310, 400],
  dog: [335, 400],
  stamp: [365, 360],
  seed: [118, 82],
  scan: [178, 320],
  // close-ups of the same hamsters
  'face-ok': [132, 132],
  'face-scared': [132, 132],
  'face-happy': [132, 132],
  'face-trouble': [132, 132],
} as const;

export type PicName = keyof typeof PICS;

/** Decorative unless `alt` is given. `h` is the height on screen in pixels. */
export function Pic({ name, h, alt = '', class: cls, lazy = false }: { name: PicName; h: number; alt?: string; class?: string; lazy?: boolean }) {
  const [w0, h0] = PICS[name];
  return (
    <img
      class={cls ? `pic ${cls}` : 'pic'}
      src={`/illust/${name}.webp`}
      width={Math.round((w0 / h0) * h)}
      height={h}
      alt={alt}
      draggable={false}
      decoding="async"
      loading={lazy ? 'lazy' : undefined}
    />
  );
}
