import { HeaderShell } from "@/components/layout/header-shell";
import { Footer } from "@/components/layout/footer";
import { ExperienceShowcasePage } from "@/components/experience/experience-showcase-page";

import { buildPublicPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPublicPageMetadata({
  title: "Experience Engine — Cinematic Invitations",
  description:
    "Invitations reimagined: every template is its own cinematic universe with unique intros, reveals, audio, and pacing.",
  canonicalPath: "/experience",
});

export default function ExperiencePage() {
  return (
    <>
      <HeaderShell />
      <main>
        <ExperienceShowcasePage />
      </main>
      <Footer />
    </>
  );
}
