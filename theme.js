// Shared by the notch and the Settings window: the colour themes and how settings turn into CSS variables.
(function (g) {
  const SURFACES = {
    black:       { name: 'Deep Obsidian',      sub: 'True dark chassis', bg: '#0b0b0d', text: '#f4f4f6' },
    pure:        { name: 'Pure OLED Black',    sub: 'Zero backlight',    bg: '#000000', text: '#f4f4f6' },
    graphite:    { name: 'Frosted Graphite',   sub: 'Smoked diffuser',   bg: '#2b2c31', text: '#f4f4f6' },
    translucent: { name: 'Liquid Translucent', sub: 'See-through',       bg: '#0b0b0d', text: '#f4f4f6', alpha: true },
    rose:        { name: 'Ros\u00e9 Nebula',   sub: 'Cranberry core',    bg: '#3d1a26', text: '#ffe6ee' },
    lavender:    { name: 'Midnight Lavender',  sub: 'Cold spectral',     bg: '#2b2547', text: '#ece8ff' },
    peach:       { name: 'Warm Amber',         sub: 'Low fatigue',       bg: '#48281f', text: '#ffeadf' },
    custom:      { name: 'Custom Tint',        sub: 'Any colour',        bg: null,      text: null }
  };
  const ACCENTS = [
    { name: 'Coral', hex: '#ff7a45' }, { name: 'Electric', hex: '#4d8eff' }, { name: 'Teal', hex: '#2dd4bf' },
    { name: 'Rose', hex: '#ff7fa8' },  { name: 'Violet', hex: '#b39bff' },   { name: 'Amber', hex: '#ffb020' }
  ];
  const MOTION = {
    spring: { name: 'Spring', desc: 'Physical overshoot with a natural elastic settle.', ease: 'cubic-bezier(.34,1.3,.64,1)', dur: 0.5 },
    smooth: { name: 'Fluid',  desc: 'Ease in and out with no bounce.',                    ease: 'cubic-bezier(.4,0,.2,1)',     dur: 0.45 },
    snap:   { name: 'Snappy', desc: 'Quick start, crisp stop.',                           ease: 'cubic-bezier(.2,.9,.1,1)',    dur: 0.22 },
    linear: { name: 'Linear', desc: 'Straight, constant-speed movement.',                 ease: 'linear',                      dur: 0.18 }
  };
  const SHADOWS = {
    subtle:   { name: 'Subtle',        css: '0 4px 10px rgba(0,0,0,.35)' },
    balanced: { name: 'Balanced',      css: '0 10px 24px rgba(0,0,0,.45)' },
    deep:     { name: 'Deep ambient',  css: '0 16px 40px rgba(0,0,0,.6)' }
  };
  const rgb = hex => { const h = String(hex).replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) || 0); };
  const lum = hex => { const [r, gg, b] = rgb(hex); return (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255; };
  function themeVars(s) {
    const sf = SURFACES[s.surface] || SURFACES.black;
    let bg = sf.bg, text = sf.text;
    if (s.surface === 'custom') { bg = s.custom || '#1a1a22'; text = lum(bg) > 0.5 ? '#101014' : '#f4f4f6'; }
    const [r, gg, b] = rgb(bg), m = MOTION[s.motion] || MOTION.spring;
    return {
      '--nbg': sf.alpha ? 'rgba(' + r + ',' + gg + ',' + b + ',' + s.alpha + ')' : bg,
      '--nbg-solid': bg,
      '--ntext': text,
      '--acc': s.accent,
      '--rc': String(s.corners / 50),
      '--rim': (s.rim / 100 * 0.3).toFixed(3),
      '--drop': (SHADOWS[s.shadow] || SHADOWS.subtle).css,
      '--stag': s.stagger ? '.4' : '0',
      '--ease': m.ease,
      '--dur': s.reduce ? '.01s' : (m.dur / (s.speed / 100)).toFixed(2) + 's'
    };
  }
  g.ISLET_THEME = { SURFACES, ACCENTS, MOTION, SHADOWS, themeVars, rgb, lum };
})(window);
