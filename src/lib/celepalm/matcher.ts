/**
 * Future palm recognition plugs in behind this boundary.
 * The only provider today refuses every match. It does not score, store, or invent a template.
 * CelePalm never authorizes a payment.
 */
export type CelePalmMatchRequest = {
  subjectId: string;
};

export type CelePalmMatchResult = {
  matched: false;
  reason: "MATCHER_NOT_CONFIGURED";
};

export type CelePalmMatcher = {
  id: "unconfigured";
  recognizes: false;
  authorizesPayments: false;
  match(request: CelePalmMatchRequest): Promise<CelePalmMatchResult>;
};

export function getCelePalmMatcher(): CelePalmMatcher {
  return {
    id: "unconfigured",
    recognizes: false,
    authorizesPayments: false,
    async match() {
      return { matched: false, reason: "MATCHER_NOT_CONFIGURED" };
    },
  };
}
