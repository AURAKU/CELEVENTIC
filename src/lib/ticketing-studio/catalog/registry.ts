import { arenaModule } from "./arena";
import { cinemaModule } from "./cinema";
import { eliteModule } from "./elite";
import { festivalModule } from "./festival";
import { liveModule } from "./live";
import type { CollectionModule } from "./types";

/** The only list of ticket collection modules. Append a module to register a collection. */
export const COLLECTION_MODULES: CollectionModule[] = [
  eliteModule,
  liveModule,
  arenaModule,
  cinemaModule,
  festivalModule,
];
