import type { Metadata } from "next";
import Paircast from "./Paircast";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const index = Object.keys(await searchParams).length === 0;
  return {
    robots: { index, follow: index },
    alternates: { canonical: "/paircast" },
  };
}
export default Paircast;
