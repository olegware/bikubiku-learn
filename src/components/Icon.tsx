// The few icons the app needs: the phone tab bar, and back / close. Each tab is
// a thing from a student's desk, drawn to match the thick outlines of the
// pictures. Everything else in the app is labelled with words instead.

const PATHS = {
  home: (
    <>
      <path d="M4.5 10.5 12 4l7.5 6.5V20h-15z" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  // ring flashcards (単語カード)
  review: (
    <>
      <path d="M7.5 9.5 19 6.5l2 8-11.5 3z" />
      <path d="M8.5 13.2 3 14.6l1.6 6 11-2.8" />
      <path d="M9.6 10.6a3 3 0 1 1-2.6-4.4" />
    </>
  ),
  // a notebook with a bound spine
  words: (
    <>
      <path d="M5 3.5h14v17H5z" />
      <path d="M8.5 3.5v17M12 8.5h4M12 12h4" />
    </>
  ),
  comments: <path d="M4 5h16v11.5h-8.5L7 20.5v-4H4z" />,
  settings: (
    <>
      <path d="M4 7.5h8M18 7.5h2M4 16.5h2M12 16.5h8" />
      <circle cx="15" cy="7.5" r="2.6" />
      <circle cx="9" cy="16.5" r="2.6" />
    </>
  ),
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      class={`icon icon-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.1"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name]}
    </svg>
  );
}
