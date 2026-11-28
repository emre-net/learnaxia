import * as Notifications from 'expo-notifications';

const REMINDER_DATA_TYPE = 'learnaxia_daily_study';

let handlerInitialized = false;

export function ensureNotificationHandler() {
    if (handlerInitialized) return;
    handlerInitialized = true;
    try {
        Notifications.setNotificationHandler({
            handleNotification: async () => ({
                shouldShowAlert: true,
                shouldPlaySound: true,
                shouldSetBadge: false,
            }),
        });
    } catch {
        // Ignore in headless/test environments without native notification module
    }
}

/**
 * Cancels any previously scheduled Learnaxia daily study reminder and, when
 * enabled with OS permission granted, schedules a daily 20:00 local reminder.
 */
export async function syncDailyStudyReminder(
    enabled: boolean,
    language: 'tr' | 'en' = 'tr',
    requestPermissionIfNeeded = false
): Promise<{ scheduled: boolean; permissionGranted: boolean }> {
    ensureNotificationHandler();

    try {
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        for (const item of scheduled) {
            if (item?.content?.data?.type === REMINDER_DATA_TYPE) {
                await Notifications.cancelScheduledNotificationAsync(item.identifier);
            }
        }

        if (!enabled) {
            return { scheduled: false, permissionGranted: true };
        }

        const perm = await Notifications.getPermissionsAsync();
        let finalStatus = perm.status;
        if (finalStatus !== 'granted' && requestPermissionIfNeeded) {
            const asked = await Notifications.requestPermissionsAsync();
            finalStatus = asked.status;
        }

        if (finalStatus !== 'granted') {
            return { scheduled: false, permissionGranted: false };
        }

        await Notifications.scheduleNotificationAsync({
            content: {
                title: language === 'tr' ? 'Learnaxia Çalışma Zamanı' : 'Learnaxia Study Reminder',
                body:
                    language === 'tr'
                        ? 'Bugünkü SM-2 tekrar kartlarını tamamlayarak hafızanı tazele!'
                        : 'Complete your daily SM-2 review cards to keep your memory sharp!',
                data: { type: REMINDER_DATA_TYPE, route: '/study/daily' },
            },
            trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DAILY,
                hour: 20,
                minute: 0,
            },
        });

        return { scheduled: true, permissionGranted: true };
    } catch {
        return { scheduled: false, permissionGranted: false };
    }
}
