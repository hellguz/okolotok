const cloud = '<path d="M7 15.5a3.7 3.7 0 0 1-.3-7.4 5.4 5.4 0 0 1 10.4 1.1A3.2 3.2 0 0 1 17 15.5z"/>'
const sun = '<g class="warm"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></g>'
const smallSun = '<g class="warm"><circle cx="9" cy="8.5" r="3"/><path d="M9 2.5v1M3 8.5h1M4.7 4.2l.8.8M13.3 4.2l-.8.8"/></g>'
const flakes = (places: [number, number][]) => places.map(([x, y]) => `<path class="cold" d="M${x} ${y - 1.7}v3.4M${x - 1.5} ${y - 0.85}l3 1.7M${x - 1.5} ${y + 0.85}l3-1.7"/>`).join('')

/** Drawn on 24 x 24 with lines in the colour of the text */
export const icons = {
  clear: sun,
  clouds: cloud,
  drizzle: `${cloud}<path class="wet" d="M9 18.5v1M15 18.5v1M12 20.5v1"/>`,
  rain: `${cloud}<path class="wet" d="m9 18-1 3M13 18l-1 3M17 18l-1 3"/>`,
  downpour: `${cloud}<path class="warm" d="m12.5 13-2.5 4.5h3.5L11.5 22"/><path class="wet" d="m7 18-1 3M18 18l-1 3"/>`,
  'after rain': `${smallSun}<path class="wet" d="M4 18.5c2.5-1.5 5-1.5 8 0s5.5 1.5 8 0M7 21.5c2-1 4-1 6 0s3 .8 5 0M16.5 8.5c1.7 2.3 2.5 3.3 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.2.8-2.2 2.5-4.5z"/>`,
  snow: `${smallSun}${flakes([[17, 12]])}<path class="cold" d="M3 19.5c3-2.5 6-2.5 9-1s6 1 9-1"/>`,
  snowfall: `${cloud}${flakes([[8, 19.5], [13, 20.5], [18, 19]])}`,
  blizzard: `<path d="M3 8h9.5a2.5 2.5 0 1 0-2.4-3.2M3 12h14.5a2.7 2.7 0 1 1-2.6 3.4"/>${flakes([[6, 17], [11, 20], [19, 6]])}`,
  thaw: `<path class="cold" d="M3 5h18M5 5v6l1.5 3L8 11V5M10.5 5v9l1.5 3.5 1.5-3.5V5M16 5v4l1.5 3L19 9V5"/><path class="wet" d="M6.5 18v1.5M12 20.5V22M17.5 16v1.5"/>`,
  mist: `${smallSun}<path d="M4 15h16M7 18h13M4 21h11"/>`,
  fog: `<path d="M7 11.5a3.2 3.2 0 0 1-.2-6.4 5 5 0 0 1 9.6.9A2.8 2.8 0 0 1 17 11.5M4 15h16M6 18h14M4 21h12"/>`,
  dawn: '<path class="warm" d="M7 17a5 5 0 0 1 10 0M12 3v5M9.5 5.5 12 3l2.5 2.5M4.5 10.5l1.3 1.2M19.5 10.5l-1.3 1.2"/><path d="M3 17h18M7 20.5h10"/>',
  dusk: '<path class="warm" d="M7 17a5 5 0 0 1 10 0M12 3v5M9.5 5.5 12 8l2.5-2.5M4.5 10.5l1.3 1.2M19.5 10.5l-1.3 1.2"/><path d="M3 17h18M7 20.5h10"/>',
  noon: sun,
  night: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  sleet: `${cloud}${flakes([[8, 19.5]])}<path class="wet" d="m13.5 18-1 3M17.5 18l-1 3"/>`,
  ice: '<path class="cold" d="M3 9l9-4 9 4-9 4zM3 9v5l9 5 9-5V9M12 13v6"/>',
  play: '<path class="solid" d="M8 5.5v13l10.5-6.5z"/>',
  pause: '<path class="solid" d="M7 5.5h3.5v13H7zM13.5 5.5H17v13h-3.5z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  back: '<path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9"/>',
  left: '<path d="m14.5 6-6 6 6 6"/>',
  right: '<path d="m9.5 6 6 6-6 6"/>',
  remove: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 10.5v6M13.5 10.5v6"/>',
}

export type IconName = keyof typeof icons
