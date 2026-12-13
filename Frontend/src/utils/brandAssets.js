/** Paths under public/aspirantpulse-assets (see Frontend/aspirantpulse-assets). */
const base = `${process.env.PUBLIC_URL || ""}/aspirantpulse-assets`;

export const brandAssets = {
  logo: `${base}/logo/logo.svg`,
  logoIcon: `${base}/logo/logo-icon.svg`,
  heroBanner: `${base}/illustrations/hero-banner.png`,
  heroGovernment: `${base}/illustrations/hero-government.svg`,
  exploreJobs: `${base}/illustrations/explore-jobs.svg`,
  trackProgress: `${base}/illustrations/track-progress.svg`,
  eligibilityCheck: `${base}/illustrations/eligibility-check.svg`,
  examCalendar: `${base}/illustrations/exam-calendar.svg`,
  categories: {
    centralGovt: `${base}/icons/central-govt.svg`,
    stateGovt: `${base}/icons/state-govt.svg`,
    banking: `${base}/icons/banking.svg`,
    railways: `${base}/icons/railways.svg`,
    defence: `${base}/icons/defence.svg`,
    teaching: `${base}/icons/teaching.svg`,
    police: `${base}/icons/police.svg`,
    others: `${base}/icons/others.svg`,
  },
};
