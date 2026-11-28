import * as Notifications from 'expo-notifications';
import { syncDailyStudyReminder } from '@/services/study-reminder.service';

jest.mock('expo-notifications', () => ({
    setNotificationHandler: jest.fn(),
    getAllScheduledNotificationsAsync: jest.fn(),
    cancelScheduledNotificationAsync: jest.fn(),
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    scheduleNotificationAsync: jest.fn(),
    SchedulableTriggerInputTypes: { DAILY: 'daily' },
}));

describe('StudyReminderService', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        (Notifications.getAllScheduledNotificationsAsync as jest.Mock).mockResolvedValue([
            { identifier: 'old-1', content: { data: { type: 'learnaxia_daily_study' } } },
            { identifier: 'other-1', content: { data: { type: 'other' } } },
        ]);
        (Notifications.cancelScheduledNotificationAsync as jest.Mock).mockResolvedValue(undefined);
        (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
        (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
        (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue('notif-1');
    });

    it('cancels existing Learnaxia reminder and schedules daily 20:00 reminder when enabled', async () => {
        const res = await syncDailyStudyReminder(true, 'tr', false);
        expect(res).toEqual({ scheduled: true, permissionGranted: true });
        expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
        expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-1');
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
        expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
            expect.objectContaining({
                trigger: expect.objectContaining({ hour: 20, minute: 0 }),
            })
        );
    });

    it('cancels existing reminder without scheduling when disabled', async () => {
        const res = await syncDailyStudyReminder(false, 'en', false);
        expect(res).toEqual({ scheduled: false, permissionGranted: true });
        expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith('old-1');
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });

    it('returns permissionGranted=false when OS permission denied and not requested', async () => {
        (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
        const res = await syncDailyStudyReminder(true, 'tr', false);
        expect(res).toEqual({ scheduled: false, permissionGranted: false });
        expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    });
});
