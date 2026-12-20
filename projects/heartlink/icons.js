/**
 * 心链 · 图标集
 * 统一 24×24 viewBox，1.6 描边，圆头圆角，全部走 currentColor。
 */
(function (root) {
  'use strict';

  const W = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  const E = '</svg>';

  const I = {
    /* 导航 */
    home: '<path d="M3.5 10.6 12 3.8l8.5 6.8"/><path d="M5.8 9.6V20h12.4V9.6"/><path d="M9.8 20v-4.6h4.4V20"/>',

    sos: '<path d="M12 5.2v13.6"/><path d="M5.2 12h13.6"/>',

    talk: '<path d="M4.2 6.6A2.2 2.2 0 0 1 6.4 4.4h7.4a2.2 2.2 0 0 1 2.2 2.2v4.6a2.2 2.2 0 0 1-2.2 2.2H9.2L5.6 16.6v-3.4a2.2 2.2 0 0 1-1.4-2.1z"/><path d="M17.4 9.2h.8a2.2 2.2 0 0 1 2.2 2.2v4.2a2.2 2.2 0 0 1-1.4 2.1v3.1l-3.4-2.6h-2.6"/>',

    grow: '<path d="M4 18.4 9.4 12l3.6 3.2L20 6.8"/><path d="M15.2 6.8H20v4.8"/>',

    me: '<circle cx="12" cy="8.2" r="3.4"/><path d="M5.4 20c0-3.4 3-5.6 6.6-5.6s6.6 2.2 6.6 5.6"/>',

    /* 功能 */
    breathe: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7.2" opacity=".55"/><circle cx="12" cy="12" r="10.4" opacity=".25"/>',

    landing: '<circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2.6v3.2M12 18.2v3.2M2.6 12h3.2M18.2 12h3.2"/>',

    cbt: '<path d="M4.4 6.4h15.2"/><path d="M4.4 12h15.2"/><path d="M4.4 17.6h10.4"/>',

    diary: '<path d="M6.2 4.4h9.6a2 2 0 0 1 2 2v13.2H8.2a2 2 0 0 1-2-2z"/><path d="M6.2 17.6h11.6"/><path d="M9.4 8.2h5.2M9.4 11.4h3.6"/>',

    test: '<path d="M5 7.2h9.6M5 12h9.6M5 16.8h6.4"/><path d="M17.6 15.4l1.8 1.8 3.2-3.6" opacity=".9"/>',

    story: '<path d="M4.6 5.2h6.2a2 2 0 0 1 2 2v11.6a1.6 1.6 0 0 0-1.6-1.6H4.6z"/><path d="M19.4 5.2h-6.2a2 2 0 0 0-2 2v11.6a1.6 1.6 0 0 1 1.6-1.6h6.6z"/>',

    library: '<path d="M12 6.6C10.4 5.2 8.2 4.6 5.2 4.6v13c3 0 5.2.6 6.8 2 1.6-1.4 3.8-2 6.8-2v-13c-3 0-5.2.6-6.8 2z"/><path d="M12 6.6v13"/>',

    counselor: '<circle cx="8.6" cy="9" r="2.8"/><circle cx="16.4" cy="10.4" r="2.2"/><path d="M3.6 19c0-2.8 2.2-4.6 5-4.6s5 1.8 5 4.6"/><path d="M15.2 15.2c2.4-.4 5 1 5 3.8"/>',

    /* 小图标 */
    search: '<circle cx="10.8" cy="10.8" r="6.2"/><path d="M15.4 15.4 20 20"/>',
    arrow: '<path d="M9 5.4 15.6 12 9 18.6"/>',
    back: '<path d="M14.6 5.4 8 12l6.6 6.6"/>',
    plus: '<path d="M12 5.4v13.2M5.4 12h13.2"/>',
    send: '<path d="M4.4 12 19.6 5.2 13.4 20l-2.6-6.2z"/>',
    check: '<path d="M4.8 12.4 9.4 17l9.8-10"/>'
  };

  const out = {};
  Object.keys(I).forEach(function (k) {
    out[k] = function (size, stroke) {
      var s = size || 20;
      var svg = W + I[k] + E;
      if (stroke) svg = svg.replace('stroke-width="1.6"', 'stroke-width="' + stroke + '"');
      return svg.replace('aria-hidden="true"', 'width="' + s + '" height="' + s + '" aria-hidden="true"');
    };
  });

  root.HLIcons = out;
})(typeof window !== 'undefined' ? window : globalThis);
