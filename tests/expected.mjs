export const EXPECTED = {
  ee: { low: ['gamma', 'gamma'], high: ['e+', 'e-', 'nu_e', 'nu_e_bar', 'nu_mu', 'nu_mu_bar'] },
  'pp-lhc': { low: ['gamma', 'gamma', 'p', 'p'], high: ['gamma', 'gamma', 'p', 'p', 'pi+', 'pi+', 'pi-', 'pi-'] },
  ppbar: {
    low: ['e+', 'e-', 'gamma', 'gamma', 'nu_e', 'nu_e_bar', 'nu_mu', 'nu_mu', 'nu_mu_bar', 'nu_mu_bar'],
    high: ['e+', 'e+', 'e-', 'e-', 'gamma', 'gamma', 'nu_e', 'nu_e', 'nu_e_bar', 'nu_e_bar',
      ...Array(4).fill('nu_mu'), ...Array(4).fill('nu_mu_bar')],
  },
  nU: { low: ['Ba141', 'Kr92', 'n', 'n', 'n'] },
  'pp-sun': { high: ['d', 'e+', 'nu_e'] },
  ep: { high: ['e-', 'gamma', 'gamma', 'p', 'pi+', 'pi-'] },
};
