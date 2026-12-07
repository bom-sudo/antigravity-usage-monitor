(() => {
  const cues = {
    greet: [[622, 0, .12], [831, .07, .17]],
    mode: [[523, 0, .09], [659, .08, .12]],
    lift: [[392, 0, .08], [587, .05, .12]],
    jump: [[392, 0, .09], [523, .05, .1], [784, .1, .13]],
    land: [[294, 0, .09], [196, .04, .09]],
    aura: [[440, 0, .18], [659, .08, .19], [880, .16, .26], [1319, .23, .2]],
    alert: [[988, 0, .06], [740, .12, .08]],
  };
  let context;
  let lastCue = 0;

  window.companionSound = {
    async play(name, { gesture = false, gain = 1 } = {}) {
      if (!cues[name] || (!context && !gesture)) return;
      if (performance.now() - lastCue < 85) return;
      lastCue = performance.now();
      try {
        context ||= new AudioContext();
        if (context.state !== 'running') {
          if (!gesture) return;
          await context.resume();
        }
        const start = context.currentTime + .01;
        for (const [pitch, offset, duration] of cues[name]) {
          const oscillator = context.createOscillator();
          const envelope = context.createGain();
          const time = start + offset;
          oscillator.type = name === 'land' ? 'sine' : 'triangle';
          oscillator.frequency.setValueAtTime(pitch, time);
          oscillator.frequency.exponentialRampToValueAtTime(pitch * (name === 'land' ? .72 : 1.04), time + duration);
          envelope.gain.setValueAtTime(.0001, time);
          envelope.gain.exponentialRampToValueAtTime(.045 * gain, time + .013);
          envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
          oscillator.connect(envelope).connect(context.destination);
          oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
          oscillator.start(time);
          oscillator.stop(time + duration);
        }
      } catch { /* Sound is optional when the output device is unavailable. */ }
    },
  };
})();
