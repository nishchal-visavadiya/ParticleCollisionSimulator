// Reaction data. Pure data + decay-tree expansion; no DOM, no Three.js.
import { PARTICLES } from './catalog.js';

const T = (explorer, physicist) => ({ explorer, physicist });
const N = (type, extra = {}) => ({ type, ...extra });

const HIGGS_TEXT = T(
  'The Higgs is a very heavy particle that exists for a tiny, tiny moment. It turns into two flashes of light that fly out in opposite directions. Seeing those two flashes is how scientists spot a Higgs.',
  'H → γ + γ. Branching ratio only ≈ 0.23%, but the two photons are easy to measure, so this is a discovery channel (m_H ≈ 125 GeV). Real lifetime ≈ 1.6×10⁻²² s. Q: 0 → 0, B: 0 → 0.'
);
const Z_TEXT = T(
  'The Z is far too heavy to last. It splits into a muon and an anti-muon, which are heavy cousins of the electron.',
  'Z⁰ → μ⁻ + μ⁺ (branching ratio ≈ 3.4%). Real lifetime ≈ 3×10⁻²⁵ s, width Γ ≈ 2.5 GeV. Q: 0 → −1+1 = 0, Lμ: 0 → +1−1 = 0.'
);

const jet = group => [
  N('p', { group }),
  N('pi+', { group, escapes: true }),
  N('pi-', { group, escapes: true }),
];

export const REACTIONS = [
  {
    id: 'ee', a: 'e-', b: 'e+',
    label: T('Electron + Positron (matter meets antimatter)', 'e⁻ + e⁺'),
    intro: T(
      'An electron and its antimatter twin, the positron, race toward each other. When matter meets antimatter, both can vanish in a flash of energy.',
      'e⁻ and e⁺ beams collide head-on (as at LEP). Equal and opposite momenta make the centre-of-mass frame the lab frame, so the whole beam energy is available to make new particles.'
    ),
    branches: {
      low: {
        kind: 'react', missCutoff: 0.6,
        label: '1 MeV (low energy)',
        products: [N('gamma'), N('gamma')],
        collisionText: T(
          'BOOM! The electron and positron meet and both disappear. All their energy turns into two flashes of light that shoot out in opposite directions.',
          'e⁻ + e⁺ → γ + γ at √s ≈ 1 MeV (just above 2m_e c² = 1.022 MeV). Each photon carries ≈ 0.51 MeV, back-to-back so total momentum is zero. Q: 0 → 0, Lₑ: +1−1 = 0 → 0, B: 0 → 0.'
        ),
        missText: T(
          'They flew past each other and never really met, so nothing happened. Because they have opposite electric charges they pulled on each other a little and their paths bent.',
          'Impact parameter too large for the e⁻ and e⁺ to overlap, so no annihilation. Only the electromagnetic (Coulomb) attraction acts, giving a small deflection. Final state: e⁻ e⁺.'
        ),
      },
      high: {
        kind: 'react', missCutoff: 0.6,
        label: '91 GeV (the Z factory)',
        products: [N('Z0', { decay: [N('mu-'), N('mu+')], text: Z_TEXT })],
        collisionText: T(
          'With this much energy the pair turns into something heavy: a Z particle, which weighs about as much as a big atom. Energy has become mass!',
          'e⁻ + e⁺ → Z⁰ at √s = 91.2 GeV ≈ m_Z c², right on the resonance peak (as at LEP and SLC). Q: 0 → 0, Lₑ: 0 → 0, B: 0 → 0.'
        ),
        missText: T(
          'They flew past each other without meeting, so no Z was made. They pulled on each other a little because their electric charges are opposite.',
          'Impact parameter too large for the e⁻e⁺ pair to annihilate; only a small electromagnetic (Coulomb) deflection. Final state: e⁻ e⁺.'
        ),
      },
    },
  },
  {
    id: 'pp-lhc', a: 'p', b: 'p',
    label: T('Proton + Proton (collider)', 'p + p (collider)'),
    intro: T(
      'Two protons, each a tiny bag of quarks, are fired at each other. The strong force will decide what happens when they meet.',
      'Two proton beams collide head-on. Partons (quarks and gluons) inside each proton do the actual hard scattering; the rest of each proton breaks up into hadronic jets.'
    ),
    branches: {
      low: {
        kind: 'react', missCutoff: 0.5,
        label: '3 GeV (low energy)',
        products: [N('p'), N('p'), N('pi0')],
        collisionText: T(
          'CRASH! The protons survive, but some of their crash energy turns into a brand new particle, a neutral pion.',
          'p + p → p + p + π⁰ via the strong interaction. Needs √s > 2m_p + m_π ≈ 2.01 GeV; 3 GeV is above threshold. Q: +2 → +2, B: +2 → +2.'
        ),
        missText: T(
          'The protons passed each other too far apart for the strong force to grab them, so nothing new was made. They are both positive, so they pushed each other away a bit.',
          'Impact parameter exceeds the range of the strong force (~1 fm). Only Coulomb repulsion acts, giving a small deflection. Final state: p p.'
        ),
      },
      high: {
        kind: 'react', missCutoff: 0.5,
        label: '13 TeV (LHC)',
        products: [N('H', { decay: [N('gamma'), N('gamma')], text: HIGGS_TEXT }), ...jet('jet1'), ...jet('jet2')],
        collisionText: T(
          'WOW! Two quarks inside the protons hit hard enough to make a Higgs. Meanwhile the rest of each proton shatters and sprays forward in two jets. A Higgs shows up in only about one in a billion crashes; this is a lucky one!',
          'pp → H + X at √s = 13 TeV, mainly gluon–gluon fusion. About 1 in 10⁹ LHC collisions makes a Higgs; we show a lucky one. The proton remnants form two forward jets (schematic p, π⁺, π⁻ each); the pions leave the detector before decaying. Q: +2 → 0+1+1−1+1+1−1 = +2, B: +2 → +2.'
        ),
        missText: T(
          'The protons skimmed past each other without a real hit, so no Higgs. They just nudged each other with their electric push.',
          'Large impact parameter: the protons do not overlap within the strong-force range (~1 fm), so no hard scattering. Small Coulomb deflection only. Final state: p p.'
        ),
      },
    },
  },
  {
    id: 'ppbar', a: 'p', b: 'p_bar',
    label: T('Proton + Anti-proton', 'p + p̄'),
    intro: T(
      'A proton meets its antimatter twin, the anti-proton. Matter and antimatter cannot live together, so they will destroy each other.',
      'p and p̄ annihilate: the quarks and antiquarks cancel and the energy becomes a shower of mesons, mostly pions (about 5 on average at rest).'
    ),
    branches: {
      low: {
        kind: 'react', missCutoff: 0.6,
        label: 'near rest (~2 GeV total)',
        products: [N('pi+'), N('pi-'), N('pi0')],
        collisionText: T(
          'The proton and anti-proton cancel each other out! All of their weight turns into three new short-lived particles called pions.',
          'p + p̄ → π⁺ + π⁻ + π⁰ at √s ≈ 2m_p c² ≈ 1.88 GeV (strong interaction). Schematic: real annihilation at rest gives ~5 pions on average. Q: 0 → +1−1+0 = 0, B: +1−1 = 0 → 0.'
        ),
        missText: T(
          'The proton and anti-proton missed each other, so the strong force did not get a chance to act. Opposite charges pulled their paths together a little.',
          'Impact parameter beyond the strong-force range (~1 fm): no annihilation. Opposite charges deflect by Coulomb attraction. Final state: p p̄.'
        ),
      },
      high: {
        kind: 'react', missCutoff: 0.6,
        label: '√s ≈ 4 GeV (higher energy)',
        products: [N('pi+'), N('pi+'), N('pi-'), N('pi-'), N('pi0')],
        collisionText: T(
          'More energy, more new stuff! The proton and anti-proton cancel out and the energy makes five pions.',
          'p + p̄ → 2π⁺ + 2π⁻ + π⁰ (≈ 5 pions is the typical multiplicity). Energy left over becomes pion kinetic energy. Q: 0 → 0, B: 0 → 0.'
        ),
        missText: T(
          'They passed each other without touching closely enough. The strong force reaches only a tiny distance, so nothing was made.',
          'Impact parameter exceeds the strong-force range, so no annihilation. The opposite charges only attract electromagnetically. Final state: p p̄.'
        ),
      },
    },
  },
  {
    id: 'nU', a: 'n', b: 'U235',
    label: T('Neutron + Uranium-235', 'n + ²³⁵U'),
    intro: T(
      'A neutron flies toward a big uranium atom core. Uranium-235 is the fuel in nuclear power stations. Will the neutron make it split?',
      'A neutron meets a ²³⁵U nucleus. Neutrons are neutral, so there is no Coulomb barrier; what matters is how close it passes and how fast it goes.'
    ),
    branches: {
      low: {
        kind: 'react', missCutoff: 0.7,
        label: '0.025 eV (slow, thermal neutron)',
        products: [N('U236*')],
        collisionText: T(
          'The uranium core catches the slow neutron and starts to wobble like a water balloon.',
          'n + ²³⁵U → ²³⁶U*. A thermal neutron (0.025 eV) is absorbed to form an excited compound nucleus (σ_fission ≈ 585 barns). Q: 0+92 = 92, B: 1+235 = 236.'
        ),
        missText: T(
          'The neutron flew straight past. It has no electric charge, so nothing bent its path, and it never touched the uranium core.',
          'Impact parameter beyond the nuclear radius, so no absorption. The neutron is neutral: no Coulomb deflection, it continues in a straight line. Final state: n ²³⁵U.'
        ),
      },
      high: {
        kind: 'scatter',
        label: '2 MeV (fast neutron)',
        scatterText: T(
          'This fast neutron is too speedy to be caught. It bounces off the uranium core. Fission can still happen sometimes, but slow neutrons work much better.',
          'n + ²³⁵U → n + ²³⁵U (scattering). Fission is still possible but far less likely: σ_fission ≈ 1 barn at 2 MeV versus ≈ 585 barns for thermal neutrons. We show the common outcome.'
        ),
      },
    },
  },
  {
    id: 'pp-sun', a: 'p', b: 'p',
    label: T('Proton + Proton (inside the Sun)', 'p + p (solar core)'),
    intro: T(
      'Two hydrogen cores (protons) meet. Both are positive, so they push each other away. Can they get close enough to join?',
      'Two protons approach. The Coulomb barrier is ≈ 0.5–1 MeV; the available thermal energy is only kT. What happens depends on the temperature.'
    ),
    branches: {
      low: {
        kind: 'scatter',
        label: 'room temperature (~0.025 eV)',
        scatterText: T(
          'They are both positive, so they push each other away and bounce apart long before they get close. At room temperature they never come near enough to join.',
          'Coulomb repulsion: kT ≈ 0.025 eV is far below the ≈ 0.5 MeV barrier, so p + p → p + p (Rutherford scattering). The closer the approach, the bigger the deflection; head-on they reverse.'
        ),
      },
      high: {
        kind: 'react', missCutoff: 0.4,
        label: "Sun's core, 15 million °C",
        products: [N('d'), N('e+'), N('nu_e')],
        collisionText: T(
          'Deep in the Sun it is so hot and crowded that two protons squeeze together. One proton turns into a neutron, and they join as heavy hydrogen. A positron and a ghost neutrino fly off. This is how the Sun starts making its light!',
          'p + p → d + e⁺ + νₑ (kT ≈ 1.3 keV at 15 MK). The protons tunnel through the Coulomb barrier and one undergoes β⁺ decay (p → n e⁺ νₑ) during the encounter. Q ≈ 0.42 MeV (1.44 MeV after e⁺ annihilation). Extremely rare: the average proton waits ~10¹⁰ years. Q: +2 → 1+1+0, B: 2 → 2, Lₑ: 0 → −1+1.'
        ),
        missText: T(
          'The protons passed too far apart for the strong force to join them. They pushed each other away with their electric charge and bounced off.',
          'Impact parameter too large: the strong force (range ~1 fm) never acts, and Coulomb repulsion dominates. Final state: p p.'
        ),
      },
    },
  },
  {
    id: 'alphaAu', a: 'alpha', b: 'Au197',
    label: T('Alpha particle + Gold nucleus', 'α + ¹⁹⁷Au'),
    intro: T(
      'A helium core (alpha particle) is shot at the heart of a gold atom. This is Rutherford\'s famous experiment that discovered the atomic nucleus.',
      'Rutherford scattering: both nuclei are positive, so the Coulomb force repels them. The deflection depends on the impact parameter b.'
    ),
    branches: {
      low: {
        kind: 'scatter',
        label: '5 MeV',
        scatterText: T(
          'Both are positive, so they push each other away. If the alpha aims straight at the gold core, it turns around and bounces right back! Missing the core by more makes it bend less.',
          'α + ¹⁹⁷Au → α + ¹⁹⁷Au (Rutherford scattering), θ = 2·arctan(k/b). Head-on closest approach d = zZe²/(4πε₀E) = 2·79·1.44 MeV·fm / 5 MeV ≈ 45 fm, well outside the nuclear radius (~7 fm): pure Coulomb scattering.'
        ),
      },
      high: {
        kind: 'scatter',
        label: '20 MeV',
        scatterText: T(
          'Faster alphas get closer to the gold core before they turn, but the push is still too strong to get inside. They bend less than slow ones.',
          'Same Coulomb scattering, smaller deflection at equal b (θ = 2·arctan(k/b) with k ∝ 1/E). Head-on closest approach ≈ 11 fm, still just outside the nuclear surface, so the strong force does not act.'
        ),
      },
    },
  },
  {
    id: 'ep', a: 'e-', b: 'p',
    label: T('Electron + Proton', 'e⁻ + p'),
    intro: T(
      'An electron is fired at a proton. The electron has no inside parts, so it is a perfect tiny probe to find out what is inside the proton.',
      'Electron–proton scattering probes proton structure. Low energy: elastic scattering off the whole proton. High energy: deep inelastic scattering (DIS) off a single quark.'
    ),
    branches: {
      low: {
        kind: 'scatter',
        label: '10 MeV',
        scatterText: T(
          'The electron is gently pushed away by the proton (they have opposite charges, so they pull on each other and bend). It sees the proton as one solid ball.',
          'e⁻ + p → e⁻ + p (elastic scattering via photon exchange). At 10 MeV the electron wavelength (~20 fm) is larger than the proton (~0.85 fm), so the proton looks pointlike. Opposite charges: attractive Coulomb deflection.'
        ),
      },
      high: {
        kind: 'react', missCutoff: 0.5,
        label: '27.5 GeV e⁻ on 920 GeV p (√s ≈ 318 GeV)',
        products: [N('e-'), N('p'), N('pi+', { group: 'jet1', escapes: true }), N('pi-', { group: 'jet1', escapes: true }), N('pi0', { group: 'jet1' })],
        collisionText: T(
          'The electron hits so hard that it smashes one tiny quark inside the proton. The quark flies out and turns into a spray of new particles (a jet), the rest of the proton carries on, and the electron bounces away.',
          'e⁻ + p → e⁻ + X, deep inelastic scattering at HERA-like energy (√s ≈ 318 GeV): a virtual photon (or Z) strikes a quark; the struck quark hadronises into a jet (here π⁺ π⁻ π⁰, schematic) and the proton remnant continues. Q: 0 → −1+1+1−1+0 = 0, B: +1 → +1, Lₑ: +1 → +1.'
        ),
        missText: T(
          'The electron went right past the proton without getting close enough to hit a quark. It bent a little because of the electric pull.',
          'Impact parameter too large for a hard (high Q²) scattering: only a soft, elastic-like electromagnetic deflection. Final state: e⁻ p.'
        ),
      },
    },
  },
];

export function getReaction(id) {
  const r = REACTIONS.find(x => x.id === id);
  if (!r) throw new Error('Unknown reaction: ' + id);
  return r;
}

export function expandNode(node) {
  const escapes = !!node.escapes;
  const p = PARTICLES[node.type];
  let kids = [];
  if (node.decay) kids = node.decay;
  else if (p.stability === 'unstable' && !escapes && p.defaultDecay) kids = p.defaultDecay.map(t => ({ type: t }));
  const group = node.group ?? null;
  return {
    type: node.type,
    escapes,
    group,
    text: node.text ?? p.decayText ?? null,
    decay: kids.map(k => expandNode({ ...k, group: k.group ?? group })),
  };
}

export function leafTypes(nodes) {
  const out = [];
  const walk = n => (n.decay.length ? n.decay.forEach(walk) : out.push(n.type));
  nodes.forEach(n => walk(expandNode(n)));
  return out.sort();
}
