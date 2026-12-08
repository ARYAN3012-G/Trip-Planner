import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="8 December 2026">
      <section>
        <p>
          TripPilot is a personal project that plans trips with AI and checks them against real weather, maps and your budget.
          This page explains what we collect and why. In short: as little as possible, and we never sell it.
        </p>
      </section>
      <section>
        <h2>If you just plan a trip</h2>
        <p>You can use TripPilot without an account. When you plan a trip we process:</p>
        <ul>
          <li>The trip details you enter (destination, dates, budget, group, interests).</li>
          <li>Your IP address, only to limit how many plans one visitor can make per hour. It is kept in memory and not stored.</li>
        </ul>
      </section>
      <section>
        <h2>If you sign in with Google</h2>
        <p>
          Signing in is optional and only used to save trips. We ask Google for your basic profile only: your name, email
          address and profile picture. We do not get your password and we cannot see your Gmail, Drive, Calendar or anything else.
        </p>
        <p className="mt-2">We store your account and the trips you choose to save, so you can open them again on any device.</p>
      </section>
      <section>
        <h2>Services we use</h2>
        <ul>
          <li><strong>Supabase</strong>: sign-in and storage of saved trips.</li>
          <li><strong>Google Gemini and Groq</strong>: the AI models that write the plan. They receive your trip details, never your account details.</li>
          <li><strong>Open-Meteo, OpenStreetMap, OSRM, Nager.Date</strong>: weather, places, travel times and public holidays.</li>
          <li><strong>Unsplash and Wikimedia</strong>: destination photos.</li>
          <li><strong>Vercel and Render</strong>: hosting for the website and the API.</li>
        </ul>
      </section>
      <section>
        <h2>What we don&apos;t do</h2>
        <ul>
          <li>No ads, no selling or sharing your data for marketing.</li>
          <li>No tracking cookies. We only keep your sign-in session and theme choice in your browser.</li>
        </ul>
      </section>
      <section>
        <h2>Deleting your data</h2>
        <p>
          You can delete any saved trip from <Link href="/trips">My trips</Link>. To delete your whole account, contact us through the
          link below and we will remove it and all your trips. You can also remove TripPilot&apos;s access at any time from
          your <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">Google account settings</a>.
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
