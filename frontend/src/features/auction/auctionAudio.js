let audioCtx;
let activeNodes = [];

export function resumeAudio() {
  if (typeof window === 'undefined' || !window.AudioContext) return;
  audioCtx ??= new window.AudioContext();
  if (audioCtx.state !== 'running') {
    audioCtx.resume().catch(() => {});
  }
}

export function cancelAudio() {
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // Already stopped or never started.
    }
    try {
      node.disconnect();
    } catch {
      // Ignore disconnect errors on ended nodes.
    }
  }
  activeNodes = [];
}

function trackNode(node) {
  activeNodes.push(node);
  node.onended = () => {
    activeNodes = activeNodes.filter((n) => n !== node);
  };
}

export function tone(freq, at = 0, length = 0.12, type = 'triangle') {
  if (typeof window === 'undefined' || !window.AudioContext) return;
  audioCtx ??= new window.AudioContext();
  if (audioCtx.state !== 'running') return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  const t = audioCtx.currentTime + at;
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.18, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g).connect(audioCtx.destination);
  trackNode(o);
  o.start(t);
  o.stop(t + length);
}

export function knock(at) {
  if (typeof window === 'undefined' || !window.AudioContext || audioCtx?.state !== 'running') return;
  const t = audioCtx.currentTime + at;
  const len = Math.floor(audioCtx.sampleRate * 0.05);
  const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
  }
  const noise = audioCtx.createBufferSource();
  const band = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  noise.buffer = buffer;
  band.type = 'bandpass';
  band.frequency.value = 1100;
  band.Q.value = 2;
  g.gain.value = 0.9;
  noise.connect(band).connect(g).connect(audioCtx.destination);
  trackNode(noise);
  noise.start(t);
  tone(190, at, 0.14, 'sine');
  tone(430, at, 0.07, 'triangle');
}
