import { HomeFeaturedView } from "@/components/landing/home-featured-view";
import type { PublicDiscoverEvent } from "@/lib/discovery/public-event";
import { discoveryService } from "@/services/discovery/discovery.service";

async function featuredEvents(): Promise<PublicDiscoverEvent[]> {
  try {
    const events = await Promise.race([
      discoveryService.getFeatured(),
      new Promise<PublicDiscoverEvent[]>((_, reject) => {
        setTimeout(() => reject(new Error("home-featured-timeout")), 2000);
      }),
    ]);
    return events.slice(0, 3);
  } catch {
    return [];
  }
}

export async function HomeFeatured() {
  const events = await featuredEvents();
  return <HomeFeaturedView events={events} />;
}
