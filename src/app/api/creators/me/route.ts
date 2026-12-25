import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { creatorServices } from "@/services/creators";
import { CreatorOnboardingError } from "@/services/creators/creator-profile.service";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await creatorServices.profiles.getMe(session.user.id);
  return NextResponse.json({ success: true, data });
}

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const profile = await creatorServices.profiles.onboard(session.user.id, {
      displayName: String(body.displayName ?? ""),
      username: String(body.username ?? ""),
      bio: typeof body.bio === "string" ? body.bio : undefined,
      countryCode: typeof body.countryCode === "string" ? body.countryCode : undefined,
      acceptTerms: Boolean(body.acceptTerms),
    });
    return NextResponse.json({ success: true, data: profile }, { status: 201 });
  } catch (error) {
    if (error instanceof CreatorOnboardingError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not register as a creator." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const profile = await creatorServices.profiles.updateProfile(session.user.id, body);
    return NextResponse.json({ success: true, data: profile });
  } catch (error) {
    if (error instanceof CreatorOnboardingError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
