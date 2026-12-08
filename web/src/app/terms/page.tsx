import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="8 December 2026">
      <section>
        <p>
          By using TripPilot you agree to these terms. TripPilot is a free personal project, offered as it is, to help you
          draft trip plans.
        </p>
      </section>
      <section>
        <h2>Plans are suggestions</h2>
        <p>
          Plans are written by AI and checked against public data, but they can still be wrong. Prices are estimates, and
          places, opening hours, transport and weather can change. Always confirm bookings, timings and safety advice yourself
          before you travel. We are not responsible for losses that come from relying on a plan.
        </p>
      </section>
      <section>
        <h2>Fair use</h2>
        <ul>
          <li>The service uses free AI quotas, so each visitor can make a limited number of plans per hour.</li>
          <li>Don&apos;t abuse, overload or try to break the service, or use it to make anything illegal or harmful.</li>
        </ul>
      </section>
      <section>
        <h2>Your account</h2>
        <p>
          Signing in with Google is optional and only used to save trips. You can delete your trips at any time, and ask us to
          delete your account. See the <Link href="/privacy">privacy policy</Link> for what we store.
        </p>
      </section>
      <section>
        <h2>Third-party content</h2>
        <p>
          Map data © OpenStreetMap contributors, weather by Open-Meteo, photos from Unsplash and Wikimedia. These belong to
          their owners and follow their own terms.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>
          We may update these terms or stop the service at any time. If you keep using TripPilot after a change, you accept
          the new terms.
        </p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          Questions? Open an issue on <a href="https://github.com/ARYAN3012-G/Trip-Planner" target="_blank" rel="noreferrer">GitHub</a>.
        </p>
      </section>
    </LegalPage>
  );
}
