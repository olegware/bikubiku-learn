/** Phones and tablets: say "tap", not "click". */
export const isTouch = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
