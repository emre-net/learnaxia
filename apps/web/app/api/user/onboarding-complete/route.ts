import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { mergeUserSettings } from '@/lib/user-settings';

/**
 * POST /api/user/onboarding-complete
 * Kullanıcının onboarding'i tamamladığını settings JSON'una kaydeder.
 */
export async function POST() {
    try {
        const session = await auth();
        if (!session?.user?.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        await mergeUserSettings(session.user.id, (currentSettings) => ({
            ...currentSettings,
            onboardingComplete: true,
            onboardingCompletedAt: new Date().toISOString(),
        }));

        return NextResponse.json({ ok: true });

    } catch (error) {
        console.error('[POST /api/user/onboarding-complete]', error);
        return NextResponse.json({ error: 'Kaydedilemedi.' }, { status: 500 });
    }
}
