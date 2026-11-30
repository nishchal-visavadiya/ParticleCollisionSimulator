// Particle catalog. Pure data, no DOM, no Three.js.

export const CATEGORY_COLORS = {
  lepton: 0x4aa3ff,
  neutrino: 0x9fb4d0,
  photon: 0xfff6c8,
  hadron: 0xff9a2e,
  boson: 0xb066ff,
  nucleus: 0xe0605a,
};

export const CATEGORY_LABELS = {
  lepton: { explorer: 'Light particles (electrons, muons)', physicist: 'Charged leptons' },
  neutrino: { explorer: 'Ghost particles (neutrinos)', physicist: 'Neutrinos' },
  photon: { explorer: 'Light (photons)', physicist: 'Photons' },
  hadron: { explorer: 'Heavy building blocks (protons, neutrons, pions)', physicist: 'Hadrons' },
  boson: { explorer: 'Super-heavy messengers (Z, Higgs)', physicist: 'Heavy bosons (Z, H)' },
  nucleus: { explorer: 'Atom cores (nuclei)', physicist: 'Nuclei' },
};

function P(symbol, name, category, Q, B, Le, Lmu, stability, size, extra = {}) {
  return { symbol, name, category, charge: Q, baryon: B, leptonE: Le, leptonMu: Lmu, stability, size, ...extra };
}

export const PARTICLES = {
  'e-': P('e⁻', 'electron', 'lepton', -1, 0, 1, 0, 'stable', 0.16),
  'e+': P('e⁺', 'positron', 'lepton', 1, 0, -1, 0, 'stable', 0.16),
  'mu-': P('μ⁻', 'muon', 'lepton', -1, 0, 0, 1, 'unstable', 0.2, {
    displayLifetime: 2.2, realLifetime: '2.2 μs',
    defaultDecay: ['e-', 'nu_e_bar', 'nu_mu'],
    decayText: {
      explorer: 'The muon is a heavy cousin of the electron, and it cannot stay heavy for long. It turns into an electron and two ghost neutrinos.',
      physicist: 'μ⁻ → e⁻ + ν̄ₑ + νμ. Weak decay via a virtual W⁻. Real lifetime 2.2 μs (here stretched to a couple of seconds). Q: −1 → −1, Lₑ: 0 → +1−1 = 0, Lμ: +1 → +1.',
    },
  }),
  'mu+': P('μ⁺', 'anti-muon', 'lepton', 1, 0, 0, -1, 'unstable', 0.2, {
    displayLifetime: 2.2, realLifetime: '2.2 μs',
    defaultDecay: ['e+', 'nu_e', 'nu_mu_bar'],
    decayText: {
      explorer: 'The anti-muon is the mirror twin of the muon. It also falls apart quickly, into a positron and two ghost neutrinos.',
      physicist: 'μ⁺ → e⁺ + νₑ + ν̄μ. Weak decay via a virtual W⁺. Real lifetime 2.2 μs (animation stretched). Q: +1 → +1, Lₑ: 0 → −1+1 = 0, Lμ: −1 → −1.',
    },
  }),
  'nu_e': P('νₑ', 'electron-neutrino', 'neutrino', 0, 0, 1, 0, 'stable', 0.1),
  'nu_e_bar': P('ν̄ₑ', 'anti-electron-neutrino', 'neutrino', 0, 0, -1, 0, 'stable', 0.1),
  'nu_mu': P('νμ', 'muon-neutrino', 'neutrino', 0, 0, 0, 1, 'stable', 0.1),
  'nu_mu_bar': P('ν̄μ', 'anti-muon-neutrino', 'neutrino', 0, 0, 0, -1, 'stable', 0.1),
  'gamma': P('γ', 'light particle (photon)', 'photon', 0, 0, 0, 0, 'stable', 0.1),
  'p': P('p', 'proton', 'hadron', 1, 1, 0, 0, 'stable', 0.3),
  'p_bar': P('p̄', 'anti-proton', 'hadron', -1, -1, 0, 0, 'stable', 0.3),
  'n': P('n', 'neutron', 'hadron', 0, 1, 0, 0, 'longLived', 0.3, { realLifetime: 'mean lifetime ≈ 15 min when free' }),
  'pi+': P('π⁺', 'pion (+)', 'hadron', 1, 0, 0, 0, 'unstable', 0.22, {
    displayLifetime: 1.6, realLifetime: '26 ns',
    defaultDecay: ['mu+', 'nu_mu'],
    decayText: {
      explorer: 'The positive pion is a short-lived particle made of quarks. It breaks into an anti-muon and a ghost neutrino.',
      physicist: 'π⁺ → μ⁺ + νμ. Weak decay (ud̄ → W⁺ → μ⁺νμ). Real lifetime 26 ns. Q: +1 → +1, Lμ: 0 → −1+1 = 0.',
    },
  }),
  'pi-': P('π⁻', 'pion (−)', 'hadron', -1, 0, 0, 0, 'unstable', 0.22, {
    displayLifetime: 1.6, realLifetime: '26 ns',
    defaultDecay: ['mu-', 'nu_mu_bar'],
    decayText: {
      explorer: 'The negative pion lives only a tiny moment. It breaks into a muon and a ghost anti-neutrino.',
      physicist: 'π⁻ → μ⁻ + ν̄μ. Weak decay (dū → W⁻ → μ⁻ν̄μ). Real lifetime 26 ns. Q: −1 → −1, Lμ: 0 → +1−1 = 0.',
    },
  }),
  'pi0': P('π⁰', 'neutral pion', 'hadron', 0, 0, 0, 0, 'unstable', 0.22, {
    displayLifetime: 1.0, realLifetime: '85 attoseconds (8.5×10⁻¹⁷ s)',
    defaultDecay: ['gamma', 'gamma'],
    decayText: {
      explorer: 'The neutral pion is gone in a blink. All its energy turns into two flashes of light flying in opposite directions.',
      physicist: 'π⁰ → γ + γ. Electromagnetic decay (via the quark anomaly). Real lifetime 8.5×10⁻¹⁷ s (85 as). All numbers are 0 before and after.',
    },
  }),
  'Z0': P('Z⁰', 'Z boson', 'boson', 0, 0, 0, 0, 'unstable', 0.5, {
    displayLifetime: 1.4, realLifetime: '3×10⁻²⁵ s',
  }),
  'H': P('H', 'Higgs boson', 'boson', 0, 0, 0, 0, 'unstable', 0.5, {
    displayLifetime: 1.4, realLifetime: '1.6×10⁻²² s',
  }),
  'd': P('d', 'deuteron (heavy hydrogen core)', 'nucleus', 1, 2, 0, 0, 'stable', 0.38),
  'alpha': P('α', 'alpha particle (helium core)', 'nucleus', 2, 4, 0, 0, 'stable', 0.42),
  'Au197': P('Au-197', 'gold nucleus', 'nucleus', 79, 197, 0, 0, 'stable', 0.75),
  'U235': P('U-235', 'uranium-235 nucleus', 'nucleus', 92, 235, 0, 0, 'longLived', 0.8, {
    realLifetime: 'half-life ~700 million years',
  }),
  'U236*': P('U-236*', 'wobbling uranium-236', 'nucleus', 92, 236, 0, 0, 'unstable', 0.82, {
    displayLifetime: 1.6, realLifetime: '~10⁻¹⁴ s',
    defaultDecay: ['Ba141', 'Kr92', 'n', 'n', 'n'],
    decayText: {
      explorer: 'The uranium core swallowed the neutron and now it wobbles like a water balloon. It snaps in two big pieces and throws out three loose neutrons, with a big burst of energy.',
      physicist: 'n + ²³⁵U → ²³⁶U* → ¹⁴¹Ba + ⁹²Kr + 3n + ~200 MeV. Induced fission; Q: 92 → 56+36 = 92, B: 236 → 141+92+3 = 236. Compound nucleus lives ~10⁻¹⁴ s. The 3 neutrons can trigger further fissions (chain reaction).',
    },
  }),
  'Ba141': P('Ba-141', 'barium-141 nucleus', 'nucleus', 56, 141, 0, 0, 'longLived', 0.62, {
    realLifetime: 'half-life ~18 minutes (β⁻ decay)',
  }),
  'Kr92': P('Kr-92', 'krypton-92 nucleus', 'nucleus', 36, 92, 0, 0, 'longLived', 0.5, {
    realLifetime: 'half-life ~2 seconds (β⁻ decay)',
  }),
};

export function quantumNumbers(types) {
  const s = { Q: 0, B: 0, Le: 0, Lmu: 0 };
  for (const t of types) {
    const p = PARTICLES[t];
    if (!p) throw new Error('Unknown particle type: ' + t);
    s.Q += p.charge; s.B += p.baryon; s.Le += p.leptonE; s.Lmu += p.leptonMu;
  }
  return s;
}
