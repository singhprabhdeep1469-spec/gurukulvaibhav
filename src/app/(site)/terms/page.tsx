import type { Metadata } from "next";
import { LegalPage } from "@/components/layout/legal-page";

export const metadata: Metadata = { title: "Terms & conditions" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms & conditions"
      updated="Template — have this reviewed by your legal advisor before launch."
      sections={[
        { h: "Your account", p: "You are responsible for keeping your login credentials confidential. Accounts are personal and may not be shared." },
        { h: "Course access", p: "Free courses are available to registered users. Purchased courses remain available for as long as the course is offered on the platform. Membership grants access to included courses while the membership is active." },
        { h: "Memberships and renewals", p: "Memberships are prepaid for the selected period (monthly or annual). You may cancel renewal at any time; access continues until the end of the paid period." },
        { h: "Payments and refunds", p: "Prices are shown in Indian Rupees. Payments are processed by Razorpay. Refund requests are handled according to our refund policy, available on request." },
        { h: "Intellectual property", p: "All course videos, texts, translations and materials are protected. You may use them for personal study only. Recording, redistributing or reselling content is prohibited." },
        { h: "Community conduct", p: "Be respectful in reviews and discussions. We may remove content or suspend accounts that violate these terms." },
        { h: "Changes", p: "We may update these terms; material changes will be communicated by email or on the website." },
      ]}
    />
  );
}
