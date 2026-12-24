// ============================================================
// 🍧 SETTINGS: BACKGROUND ANIMATION — simple on/off
// Sirf ek attribute lagata hai: <html data-bg-anim="on|off">
// icecream-bg-animation.js ka CSS usi attribute par animation chhupa deta hai.
// Default: OFF. User Settings se on kar sakta hai.
// ============================================================
(() => {
  if (typeof SettingsCore === 'undefined') return;

  const ATTR = 'data-bg-anim';

  function current() {
    return SettingsCore.get('bgAnim', 'off') === 'on' ? 'on' : 'off';
  }

  function apply(value) {
    document.documentElement.setAttribute(ATTR, value === 'off' ? 'off' : 'on');
  }

  function set(value) {
    const v = value ? 'on' : 'off';
    apply(v);
    return SettingsCore.set('bgAnim', v);
  }

  SettingsCore.register('bgAnim', {
    apply: () => apply(current()),
    reset: () => { apply('off'); SettingsCore.set('bgAnim', 'off'); },
    set,
    get: current,

    // Settings panel me card
    renderCard: (root, H) => {
      const c = H.card('🍧 Background Animation', 'st.bg.title');
      H.toggle(c, {
        label: 'Colorful background animation',
        labelKey: 'st.bg.label',
        desc: 'Home screen par chalti ice-cream / bhindi animation. Band karne se site halki chalegi.',
        descKey: 'st.bg.desc',
        on: current() === 'on',
        onChange: (next) => set(next)
      });
      root.appendChild(c);
    }
  });

  // Page khulte hi saved value lag jaye (settings boot se pehle bhi)
  apply(current());
})();
