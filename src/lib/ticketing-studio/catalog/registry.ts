import { arenaModule } from "./arena";
import { atelierModule } from "./atelier";
import { cinemaModule } from "./cinema";
import { communityModule } from "./community";
import { eliteModule } from "./elite";
import { expoModule } from "./expo";
import { festivalModule } from "./festival";
import { futureModule } from "./future";
import { gateModule } from "./gate";
import { liveModule } from "./live";
import { nightlifeModule } from "./nightlife";
import { signatureModule } from "./signature";
import { summitModule } from "./summit";
import { theatreModule } from "./theatre";
import { vowsModule } from "./vows";
import type { CollectionModule } from "./types";

/** The only list of ticket collection modules. Append a module to register a collection. */
export const COLLECTION_MODULES: CollectionModule[] = [
  atelierModule,
  eliteModule,
  liveModule,
  arenaModule,
  cinemaModule,
  festivalModule,
  signatureModule,
  summitModule,
  theatreModule,
  nightlifeModule,
  expoModule,
  communityModule,
  futureModule,
  vowsModule,
  gateModule,
];
