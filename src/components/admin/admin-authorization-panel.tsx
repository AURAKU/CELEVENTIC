"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Policy = {
  requireUserVerification: boolean;
  paymentStepUp: string;
  newDeviceRequiresStepUp: boolean;
  recoveryRequiresExistingFactor: boolean;
};

export function AdminAuthorizationPanel() {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [events, setEvents] = useState<Array<{ id: string; kind: string; detail: string }>>([]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  async function load() {
    const res = await fetch("/api/admin/security/authorization");
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Forbidden");
      return;
    }
    setPolicy(body.data.policy);
    setEvents(body.data.events ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save() {
    if (!policy) return;
    setSaved("");
    const res = await fetch("/api/admin/security/authorization", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ policy }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body.error || "Could not save policy");
      return;
    }
    setPolicy(body.data.policy);
    setSaved("Authorization policy saved. Secrets remain unavailable.");
    await load();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Authorization policy</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-slate-600">
        {error ? <p className="text-red-600">{error}</p> : null}
        {policy ? (
          <>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={policy.requireUserVerification}
                onChange={(event) =>
                  setPolicy({ ...policy, requireUserVerification: event.target.checked })
                }
              />
              Require user verification for passkeys
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={policy.newDeviceRequiresStepUp}
                onChange={(event) =>
                  setPolicy({ ...policy, newDeviceRequiresStepUp: event.target.checked })
                }
              />
              New devices require step-up
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={policy.recoveryRequiresExistingFactor}
                onChange={(event) =>
                  setPolicy({ ...policy, recoveryRequiresExistingFactor: event.target.checked })
                }
              />
              Recovery requires an existing factor
            </label>
            <p>Passwords, PINs, biometric templates, and authenticator private keys are never returned.</p>
            <Button type="button" onClick={() => void save()}>
              Save policy
            </Button>
            {saved ? <p>{saved}</p> : null}
          </>
        ) : null}
        <div className="space-y-1">
          {events.map((event) => (
            <p key={event.id}>
              {event.kind}: {event.detail}
            </p>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
