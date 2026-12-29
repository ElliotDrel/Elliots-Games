import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import GuidePage from "@/components/discovery/GuidePage";
import { guideAt, topics } from "@/lib/discovery/guides";
import { guideMetadata } from "@/lib/discovery/metadata";

type Props = { params: Promise<{ topic: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => topics("like").map((topic) => ({ topic }));
export const viewport: Viewport = { themeColor: "#1b2350" };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return guideMetadata(`/games/like/${(await params).topic}`);
}

export default async function Page({ params }: Props) {
  const guide = guideAt(`/games/like/${(await params).topic}`);
  if (!guide) notFound();
  return <GuidePage guide={guide} />;
}
