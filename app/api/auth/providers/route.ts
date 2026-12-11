import { providerEnabled } from "@/lib/server/oauth";

export function GET() {
  return Response.json({
    google: providerEnabled("google"),
    github: providerEnabled("github"),
    email: true,
  });
}
