import Link from "next/link";
import { ROUTES } from "../../lib/constants/routes";
import { Button } from "../../components/ui/button";

const FEATURES = [
  {
    title: "Persistent brand identity",
    description:
      "Logos, colors, typography, and tone of voice — applied consistently to every asset.",
  },
  {
    title: "Structured creative briefs",
    description:
      "Turn a conversation into a precise brief: audience, offer, platform, dimensions, and CTA.",
  },
  {
    title: "Provider-agnostic generation",
    description:
      "Connect your own AI provider keys. Hawya normalizes requests, retries, and history.",
  },
  {
    title: "Deterministic composition",
    description: "Edit text, logos, colors, and CTAs independently of generated backgrounds.",
  },
];

export default function MarketingPage() {
  return (
    <main>
      <section className="mx-auto max-w-6xl px-6 py-24 text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-neutral-900 sm:text-5xl">
          On-brand marketing content, without the design skills
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-neutral-600">
          Hawya helps small businesses create consistent marketing graphics with AI — guided by your
          brand, not by prompt engineering.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link href={ROUTES.login}>
            <Button size="lg">Get started</Button>
          </Link>
          <Link href={ROUTES.login}>
            <Button size="lg" variant="outline">
              Sign in
            </Button>
          </Link>
        </div>
      </section>

      <section className="border-t border-neutral-200 bg-neutral-50">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="rounded-lg border border-neutral-200 bg-white p-6">
              <h2 className="text-base font-semibold text-neutral-900">{feature.title}</h2>
              <p className="mt-2 text-sm text-neutral-600">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
