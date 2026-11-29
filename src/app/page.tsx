import { LandingExperience } from "@/components/landing/LandingExperience";
import { auth } from "@/auth";

export default async function HomePage() {
  const session = await auth();
  return <LandingExperience signedIn={Boolean(session?.user?.id)} />;
}
