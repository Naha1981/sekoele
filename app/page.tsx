import Link from "next/link";

const FEATURES = [
  {
    title: "Beneficiary Registry & M&E",
    body: "Register MSMEs once, track KPIs continuously, export donor-ready reports in minutes instead of weeks.",
  },
  {
    title: "WhatsApp AI Business Assistant",
    body: "Sesotho and English conversational support: log sales, get agronomy advice, receive vaccination reminders — no app download required.",
  },
  {
    title: "Market Linkage",
    body: "Verified supplier directories connect beneficiaries directly to off-takers, tracked end-to-end.",
  },
  {
    title: "Finance Readiness",
    body: "Transaction history logged through chat becomes a transparent, bank-consumable loan readiness profile.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-forest-deep text-white">
      <header className="max-w-5xl mx-auto px-6 pt-16 pb-10">
        <p className="text-gold tracking-widest text-sm font-semibold uppercase">
          Sekoele
        </p>
        <h1 className="mt-3 text-4xl sm:text-5xl font-bold leading-tight">
          One platform for your entire MSME program.
        </h1>
        <p className="mt-5 text-lg text-white/80 max-w-2xl">
          Onboard beneficiaries, support them with a Sesotho AI assistant on
          WhatsApp, connect them to buyers, make them bankable — and generate
          your donor reports automatically.
        </p>
        <div className="mt-8 flex gap-4">
          <Link
            href="/login"
            className="bg-gold text-forest-deep font-semibold px-6 py-3 rounded-md hover:brightness-110 transition"
          >
            Sign in
          </Link>
          <a
            href="mailto:hello@sekoele.app"
            className="border border-gold text-gold px-6 py-3 rounded-md hover:bg-gold/10 transition"
          >
            Request a demo
          </a>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-6 py-14 grid sm:grid-cols-2 gap-6">
        {FEATURES.map((f) => (
          <div
            key={f.title}
            className="bg-forest rounded-xl p-6 border border-white/10"
          >
            <h3 className="text-gold font-semibold text-lg">{f.title}</h3>
            <p className="mt-2 text-white/75 text-sm leading-relaxed">
              {f.body}
            </p>
          </div>
        ))}
      </section>

      <footer className="max-w-5xl mx-auto px-6 py-10 text-white/50 text-sm border-t border-white/10">
        Built for institutions running MSME and supplier development programs
        across Southern Africa — UNDP, development banks, NGOs, and national
        development corporations.
      </footer>
    </main>
  );
}
