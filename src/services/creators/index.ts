import { CreatorProfileService } from "./creator-profile.service";
import { CreatorPublishService } from "./creator-publish.service";
import { CreatorCommerceService } from "./creator-commerce.service";
import { prismaCreatorStore } from "./prisma-creator-store";
import type { CreatorStore } from "./types";

export function createCreatorServices(store: CreatorStore = prismaCreatorStore) {
  return {
    profiles: new CreatorProfileService(store),
    publish: new CreatorPublishService(store),
    commerce: new CreatorCommerceService(store),
    store,
  };
}

export const creatorServices = createCreatorServices();

export { CreatorProfileService } from "./creator-profile.service";
export { CreatorPublishService } from "./creator-publish.service";
export { CreatorCommerceService } from "./creator-commerce.service";
