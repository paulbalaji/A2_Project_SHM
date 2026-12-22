// Closed form of x'' + 2 ζω x' + ω² x = 0, released from rest at x = amplitude.
export function oscillator(amplitude, omega, zeta) {
  const decay = zeta * omega;
  const beta = omega * Math.sqrt(Math.abs(1 - zeta * zeta));
  const naturalPeriod = (2 * Math.PI) / omega;
  const state = (t) => {
    let c, s;
    if (zeta < 1) {
      const envelope = Math.exp(-decay * t);
      c = envelope * Math.cos(beta * t);
      s = (envelope * Math.sin(beta * t)) / beta;
    } else if (zeta === 1) {
      c = Math.exp(-decay * t);
      s = t * c;
    } else {
      const slow = Math.exp((-decay + beta) * t),
        fast = Math.exp((-decay - beta) * t);
      c = (slow + fast) / 2;
      s = (slow - fast) / (2 * beta);
    }
    const x = amplitude * (c + decay * s);
    const v = -amplitude * omega * omega * s;
    return { x, v, a: -omega * omega * x - 2 * decay * v };
  };

  function nextStop(t, kind) {
    if (zeta >= 1 || !kind) return Infinity;
    const angle = kind === "zero" ? Math.PI - Math.atan2(beta, decay) : Math.PI;
    const turns = Math.floor((beta * t - angle) / Math.PI + 1e-9) + 1;
    return (angle + turns * Math.PI) / beta;
  }

  return { state, naturalPeriod, nextStop };
}
