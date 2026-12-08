// Match conditions: the weather on the Caspian coast changes how the ball behaves.
// One job: the three conditions a match can be played in, and what each one does
// to the ball. Clear is the baseline; rain kills the ball's roll; wind carries it.
export const WEATHER = {
  clear: {
    key: 'clear',
    name: 'Clear',
    label: 'CLEAR',
    blurb: 'A calm night on the coast.',
    friction: 1.0,   // ball roll multiplier (higher = the ball stops sooner)
    spread: 0,       // extra random spread on shots, in pixels
    wind: 0,         // sideways push on a free ball, px/s^2
    rain: false,
  },
  rain: {
    key: 'rain',
    name: 'Rain',
    label: 'RAIN',
    blurb: 'Heavy Caspian rain — the ball dies on the wet turf.',
    friction: 1.45,
    spread: 14,
    wind: 0,
    rain: true,
  },
  wind: {
    key: 'wind',
    name: 'Wind',
    label: 'WIND →',
    blurb: 'A sea wind pushes every loose ball toward the east goal.',
    friction: 0.9,
    spread: 22,
    wind: 34,
    rain: false,
  },
};

export const WEATHER_KEYS = Object.keys(WEATHER);

export function weatherFor(key) {
  return WEATHER[key] || WEATHER.clear;
}

// One line for the scoreboard: "RAIN · ball dies on the wet turf".
export function weatherLine(key) {
  const w = weatherFor(key);
  return `${w.label} · ${w.blurb}`;
}
