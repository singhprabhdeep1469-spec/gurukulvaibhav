import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="Template — have this reviewed by your legal advisor before launch."
      sections={[
        { h: "Information we collect", p: "We collect the information you provide when you create an account (name, email address, optional profile details), information about your learning activity (lessons watched, progress, notes and bookmarks) and records of purchases. Payment card and UPI details are collected and processed by our payment provider (Razorpay) and are never stored on our servers." },
        { h: "How we use your information", p: "To provide and personalise your learning, keep your progress in sync across devices, issue certificates, process payments and invoices, send important account emails and — if you opt in — announcements about new courses." },
        { h: "Service providers", p: "We use trusted providers for hosting, video streaming, file storage, email delivery and payments. They process data only on our instructions." },
        { h: "Cookies", p: "We use essential cookies to keep you signed in and protect your account. We do not use advertising cookies." },
        { h: "Your rights", p: "You can access and update your profile at any time from Account settings, and you may request deletion of your account by contacting us. Financial records may be retained where required by law." },
        { h: "Security", p: "Passwords are hashed, sessions are signed, media is delivered through short-lived signed URLs and administrative actions are audit-logged." },
        { h: "Contact", p: "For privacy questions, write to us through the Contact page." },
      ]}
    />
  );
}
