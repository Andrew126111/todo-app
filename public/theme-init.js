// Applies the time-of-day look before the page paints (mirrors src/lib/theme.ts).
// A separate file, not inline, so the security policy can block all inline scripts.
;(function () {
  try {
    var pref = localStorage.getItem('theme') || 'sky'
    var h = new Date().getHours()
    var real = h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 14 ? 'midday' : h >= 14 && h < 17 ? 'afternoon' : h >= 17 && h < 20 ? 'evening' : 'night'
    var osDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    var phase =
      pref === 'dark' || (pref === 'system' && osDark) ? 'night'
      : (pref === 'light' || pref === 'system') && real === 'night' ? 'evening'
      : real
    document.documentElement.dataset.phase = phase
    // The chosen font style, so the first paint already uses it.
    var font = JSON.parse(localStorage.getItem('prefs') || '{}').font
    if (font) document.documentElement.dataset.font = font
    if (phase === 'night') document.documentElement.classList.add('dark')
  } catch {}
})()
