import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getUserSettings } from "@/lib/user-settings";
import { notFound, redirect } from "next/navigation";
import { JourneyPlayer } from "./journey-player";

export default async function JourneySessionPage(props: { params: Promise<{ journeyId: string }> }) {
    const params = await props.params;
    const session = await auth();
    if (!session || !session.user?.id) {
        redirect("/login");
    }

    const journeyId = params.journeyId;

    // Validate access using userJourneyLibrary 
    const isOwner = await (prisma as any).userJourneyLibrary.findFirst({
        where: {
            userId: session.user.id,
            journeyId: journeyId,
        }
    });

    if (!isOwner) {
        return notFound();
    }

    const [journey, settings] = await Promise.all([
        (prisma as any).learningJourney.findUnique({
            where: { id: journeyId },
            include: {
                slides: {
                    orderBy: { order: "asc" }
                }
            }
        }),
        getUserSettings(session.user.id),
    ]);

    if (!journey) {
        return notFound();
    }

    const savedProgress = (settings.journeyProgress as Record<string, number> | undefined)?.[journeyId];
    const lastSlideIndex = typeof savedProgress === "number" && savedProgress >= 0 ? savedProgress : 0;

    // Pass the journey to our client-side interactive player
    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col pt-16">
            <JourneyPlayer initialJourney={{ ...journey, lastSlideIndex }} />
        </div>
    );
}
