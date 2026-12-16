// The few icons the app needs: the phone tab bar, and back / close. Each tab is
// a thing from a student's desk, drawn to match the thick outlines of the
// pictures. Everything else in the app is labelled with words instead.

const PATHS = {
  home: (
    <>
      <path class="icon-fill" d="M4.5 10.5 12 4l7.5 6.5V20h-15z" />
      <path d="M10 20v-5.5h4V20" />
    </>
  ),
  // go over it again
  review: (
    <>
      <circle class="icon-fill" cx="12" cy="12" r="7.5" stroke="none" />
      <path d="M19.5 12a7.5 7.5 0 0 1-13.2 4.9M4.5 12a7.5 7.5 0 0 1 13.2-4.9" />
      <path d="M18.4 3.2v4.3h-4.3M5.6 20.8v-4.3h4.3" />
    </>
  ),
  // a notebook with a bound spine
  words: (
    <>
      <path class="icon-fill" d="M5 3.5h14v17H5z" />
      <path d="M8.5 3.5v17M12 8.5h4M12 12h4" />
    </>
  ),
  comments: <path class="icon-fill" d="M4 5h16v11.5h-8.5L7 20.5v-4H4z" />,
  settings: (
    <>
      <circle class="icon-fill" cx="12" cy="12" r="6.2" />
      <path d="M18.37 14.64L19.95 15.29M14.64 18.37L15.29 19.95M9.36 18.37L8.71 19.95M5.63 14.64L4.05 15.29M5.63 9.36L4.05 8.71M9.36 5.63L8.71 4.05M14.64 5.63L15.29 4.05M18.37 9.36L19.95 8.71" stroke-width="3.4" stroke-linecap="butt" />
      <circle class="icon-hole" cx="12" cy="12" r="2.2" />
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
