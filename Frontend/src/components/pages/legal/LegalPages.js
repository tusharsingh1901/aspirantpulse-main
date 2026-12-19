import { Link } from "react-router-dom";

const LegalShell = ({ title, updated = "December 2026", children }) => (
  <article className="dash-page max-w-[820px]">
    <header className="pb-6 mb-8 border-b border-rule">
      <h1 className="text-3xl font-semibold text-ink">{title}</h1>
      <p className="text-sm text-muted mt-2">Last updated: {updated}</p>
    </header>
    <div className="space-y-6 text-base text-ink-2 leading-relaxed">{children}</div>
  </article>
);

export const PrivacyPolicy = () => (
  <LegalShell title="Privacy Policy">
    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">1. Information we collect</h2>
      <p>
        When you create an AspirantPulse account, we collect your name, email address, and any optional
        eligibility details you choose to save (such as education level, state, age, and target exam streams)
        to personalise your exam matches and alerts. You can browse public exam pages without creating an account.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">2. Cookies and authentication</h2>
      <p>
        We use essential cookies and browser storage to keep you signed in, remember your language preference,
        and save your followed exams. If you sign in with Google, Google provides your basic profile name and
        email address in accordance with your Google account permissions.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">3. Advertising and third-party vendors</h2>
      <p>
        AspirantPulse may display advertisements served by third-party ad networks, including Google AdSense.
        Google and its partners may use cookies to serve ads based on your prior visits to this site or other
        websites on the internet. You can opt out of personalised advertising at any time through{" "}
        <a
          href="https://adssettings.google.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          Google Ads Settings
        </a>
        .
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">4. How we use your data</h2>
      <p>
        We use your account data solely to compute exam eligibility matches, display your followed exams,
        and send notification alerts you opt into. We do not sell your personal information to third parties.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">5. Data deletion &amp; contact</h2>
      <p>
        You may update your profile details at any time from your{" "}
        <Link to="/profile" className="link">Profile</Link> page, or request full account deletion by reaching
        out via our <Link to="/contact" className="link">Contact</Link> page.
      </p>
    </section>
  </LegalShell>
);

export const TermsOfUse = () => (
  <LegalShell title="Terms of Use">
    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">1. Purpose of the service</h2>
      <p>
        AspirantPulse is an independent exam information and tracking platform for Indian government recruitment
        examinations. By using this website, you agree to use the information for personal, non-commercial exam
        preparation and tracking only.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">2. Accuracy and verification</h2>
      <p>
        While we strive to keep notification dates, application windows, admit card releases, and eligibility
        summaries accurate and up to date, official recruitment commissions may revise dates or criteria at
        any time. You are solely responsible for verifying all details directly on the official commission
        website before submitting an application or paying fees.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">3. User accounts</h2>
      <p>
        You are responsible for maintaining the confidentiality of your account credentials and for all
        activity under your account. Automated scraping, abuse of APIs, or attempting to disrupt the service
        is prohibited.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">4. External links</h2>
      <p>
        AspirantPulse links to official government portals and recruitment boards for your convenience. We do
        not control and are not responsible for the availability, content, or policies of external websites.
      </p>
    </section>
  </LegalShell>
);

export const Disclaimer = () => (
  <LegalShell title="Disclaimer">
    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">Not a government portal</h2>
      <p>
        <strong>AspirantPulse is an independent information aggregator</strong> and is not affiliated with,
        endorsed by, or connected to the Union Public Service Commission (UPSC), Staff Selection Commission
        (SSC), IBPS, RRB, any State Public Service Commission, or any central or state government department
        of India.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">No application or fee collection</h2>
      <p>
        We do not accept exam applications, collect examination fees, issue admit cards, or declare results.
        All official actions must be completed directly on the respective government recruitment website.
      </p>
    </section>

    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">Informational use only</h2>
      <p>
        Exam timelines, eligibility match scores, and summaries are provided for general informational guidance.
        Always cross-check the official notification PDF published by the conducting authority.
      </p>
    </section>
  </LegalShell>
);

export const ContactUs = () => (
  <LegalShell title="Contact Us">
    <section>
      <h2 className="text-xl font-semibold text-ink mb-2">Get in touch</h2>
      <p>
        Found an outdated exam date, broken official link, or have a question about your account or privacy?
        Write to us and our team will review and respond within 2–3 business days.
      </p>
    </section>

    <section className="card p-6 space-y-4">
      <div>
        <p className="text-xs uppercase tracking-wide text-muted font-medium">General &amp; corrections</p>
        <p className="text-base font-medium text-ink mt-1">
          <a href="mailto:support@aspirantpulse.in" className="link">support@aspirantpulse.in</a>
        </p>
      </div>
      <div className="border-t border-rule pt-4">
        <p className="text-xs uppercase tracking-wide text-muted font-medium">Privacy &amp; data requests</p>
        <p className="text-base font-medium text-ink mt-1">
          <a href="mailto:privacy@aspirantpulse.in" className="link">privacy@aspirantpulse.in</a>
        </p>
      </div>
      <div className="border-t border-rule pt-4">
        <p className="text-xs uppercase tracking-wide text-muted font-medium">Note</p>
        <p className="text-sm text-ink-2 mt-1">
          Please do not email us admit card numbers, Aadhaar details, or payment receipts — AspirantPulse is
          an independent exam tracker and cannot modify official exam applications.
        </p>
      </div>
    </section>
  </LegalShell>
);
