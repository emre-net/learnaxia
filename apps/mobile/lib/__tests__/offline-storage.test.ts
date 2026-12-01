import AsyncStorage from '@react-native-async-storage/async-storage';
import { OfflineStorageService } from '../../services/offline-storage.service';

const mockStore = new Map<string, string>();
const delay = () => new Promise<void>((resolve) => setTimeout(resolve, 2));

jest.mock('@react-native-async-storage/async-storage', () => ({
    __esModule: true,
    default: {
        getItem: jest.fn(async (key: string) => {
            await delay();
            return mockStore.get(key) ?? null;
        }),
        setItem: jest.fn(async (key: string, value: string) => {
            await delay();
            mockStore.set(key, value);
        }),
        removeItem: jest.fn(async (key: string) => {
            await delay();
            mockStore.delete(key);
        }),
        getAllKeys: jest.fn(async () => Array.from(mockStore.keys())),
        multiRemove: jest.fn(async (keys: string[]) => {
            for (const key of keys) {
                mockStore.delete(key);
            }
        }),
    },
}));

describe('OfflineStorageService Unit Tests', () => {
    beforeEach(() => {
        mockStore.clear();
        jest.clearAllMocks();
    });

    it('serializes concurrent queueStudyAnswer calls without lost writes via withLock', async () => {
        await Promise.all(
            Array.from({ length: 8 }, (_, idx) =>
                OfflineStorageService.queueStudyAnswer({
                    moduleId: 'mod-1',
                    itemId: `item-${idx}`,
                    quality: 4,
                    durationMs: 1200,
                    isCorrect: true,
                })
            )
        );

        const count = await OfflineStorageService.getPendingQueueCount();
        expect(count).toBe(8);
    });

    it('caches and retrieves offline notes cleanly', async () => {
        await OfflineStorageService.cacheNotes([
            { id: 'note-1', title: 'Kimya', content: 'Asitler ve Bazlar' },
            { id: 'note-2', title: 'Tarih', content: 'Cumhuriyet' },
        ]);

        const notes = await OfflineStorageService.getCachedNotes();
        expect(notes).toHaveLength(2);
        const single = await OfflineStorageService.getCachedNote('note-1');
        expect(single?.title).toBe('Kimya');
    });

    it('moves permanent client errors (400/403/404) or max-retried items to dead-letter queue and supports retryDeadLetters', async () => {
        await OfflineStorageService.queueStudyAnswer({
            moduleId: 'mod-bad',
            itemId: 'item-bad',
            quality: 4,
            durationMs: 900,
            isCorrect: true,
        });

        const fakeApi = {
            post: jest.fn().mockRejectedValue({
                message: 'Not found',
                response: { status: 404 },
            }),
        };

        const result = await OfflineStorageService.processSyncQueue(fakeApi);
        expect(result.deadLettered).toBe(1);
        expect(await OfflineStorageService.getPendingQueueCount()).toBe(0);
        expect(await OfflineStorageService.getDeadLetterCount()).toBe(1);

        await OfflineStorageService.retryDeadLetters();
        expect(await OfflineStorageService.getDeadLetterCount()).toBe(0);
        expect(await OfflineStorageService.getPendingQueueCount()).toBe(1);
    });

    it('groups queued answers by moduleId and syncs via /mobile/study/start and /mobile/study/log', async () => {
        await OfflineStorageService.queueStudyAnswer({
            moduleId: 'mod-a',
            itemId: 'item-1',
            quality: 4,
            durationMs: 800,
            isCorrect: true,
        });
        await OfflineStorageService.queueStudyAnswer({
            moduleId: 'mod-a',
            itemId: 'item-2',
            quality: 1,
            durationMs: 1100,
            isCorrect: false,
        });

        const fakeApi = {
            post: jest.fn(async (url: string) => {
                if (url === '/mobile/study/start') {
                    return { data: { sessionId: 'sess-real-1' } };
                }
                return { data: { ok: true } };
            }),
        };

        const res = await OfflineStorageService.processSyncQueue(fakeApi);
        expect(res).toEqual({ synced: 2, failed: 0, deadLettered: 0 });
        expect(fakeApi.post).toHaveBeenCalledWith('/mobile/study/start', { moduleId: 'mod-a', mode: 'NORMAL' });
        expect(fakeApi.post).toHaveBeenCalledWith('/mobile/study/log', {
            sessionId: 'sess-real-1',
            itemId: 'item-1',
            quality: 4,
            durationMs: 800,
        });
        expect(await OfflineStorageService.getPendingQueueCount()).toBe(0);
    });

    it('indexes and removes single notes via cacheSingleNote and removeCachedNote', async () => {
        await OfflineStorageService.cacheNotes([{ id: 'note-1', title: 'Birinci' }]);
        await OfflineStorageService.cacheSingleNote({ id: 'note-2', title: 'İkinci' });

        let notes = await OfflineStorageService.getCachedNotes();
        expect(notes.map((n) => n.id)).toEqual(['note-2', 'note-1']);

        await OfflineStorageService.removeCachedNote('note-1');
        notes = await OfflineStorageService.getCachedNotes();
        expect(notes.map((n) => n.id)).toEqual(['note-2']);
        expect(await OfflineStorageService.getCachedNote('note-1')).toBeNull();
    });

    it('clears all user offline caches including cached user profile on clearAllUserData while preserving non-user keys', async () => {
        mockStore.set('learnaxia_app_language', 'tr');
        await OfflineStorageService.cacheUserProfile({ id: 'u1', handle: 'emre', email: 'e@test.com' });
        await OfflineStorageService.cacheModule({ id: 'm1', title: 'Test' });
        await OfflineStorageService.cacheNotes([{ id: 'n1', title: 'Not' }]);
        await OfflineStorageService.queueStudyAnswer({
            moduleId: 'm1',
            itemId: 'i1',
            quality: 5,
            durationMs: 500,
            isCorrect: true,
        });

        expect((await OfflineStorageService.getCachedUserProfile())?.handle).toBe('emre');

        await OfflineStorageService.clearAllUserData();

        expect(AsyncStorage.multiRemove).toHaveBeenCalled();
        expect(await OfflineStorageService.getCachedUserProfile()).toBeNull();
        expect(await OfflineStorageService.getAllCachedModules()).toEqual([]);
        expect(await OfflineStorageService.getCachedNotes()).toEqual([]);
        expect(await OfflineStorageService.getPendingQueueCount()).toBe(0);
        expect(mockStore.get('learnaxia_app_language')).toBe('tr');
    });

    it('preserves pending offline notes across cacheNotes and syncs them via processSyncQueue', async () => {
        await OfflineStorageService.cacheSingleNote({
            id: 'local_note_123',
            title: 'Çevrimdışı Not',
            content: 'İçerik',
            visibility: 'PRIVATE',
        });
        await OfflineStorageService.queueNoteUpsert({
            tempId: 'local_note_123',
            title: 'Çevrimdışı Not',
            content: 'İçerik',
            visibility: 'PRIVATE',
        });
        await OfflineStorageService.queueNoteUpsert({
            noteId: 'remote-note-1',
            title: 'Güncellenen Not',
            content: 'Yeni metin',
            visibility: 'PUBLIC',
        });

        // Stale server fetch should NOT overwrite pending local_note_123 or queued remote-note-1 edit
        await OfflineStorageService.cacheNotes([
            { id: 'remote-note-1', title: 'Eski Başlık', content: 'Eski', visibility: 'PRIVATE' },
        ]);

        const cachedBefore = await OfflineStorageService.getCachedNotes();
        expect(cachedBefore.map((n) => n.id)).toContain('local_note_123');
        expect(await OfflineStorageService.getPendingNoteCount()).toBe(2);

        const fakeApi = {
            post: jest.fn(async (url: string) => {
                if (url === '/mobile/notes') {
                    return { data: { id: 'server-note-999' } };
                }
                return { data: { ok: true } };
            }),
            patch: jest.fn(async () => ({ data: { ok: true } })),
        };

        const syncRes = await OfflineStorageService.processSyncQueue(fakeApi);
        expect(syncRes.synced).toBe(2);
        expect(fakeApi.post).toHaveBeenCalledWith('/mobile/notes', {
            title: 'Çevrimdışı Not',
            content: 'İçerik',
            visibility: 'PRIVATE',
        });
        expect(fakeApi.patch).toHaveBeenCalledWith('/mobile/notes/remote-note-1', {
            title: 'Güncellenen Not',
            content: 'Yeni metin',
            visibility: 'PUBLIC',
        });
        expect(await OfflineStorageService.getPendingNoteCount()).toBe(0);
        expect(await OfflineStorageService.getCachedNote('local_note_123')).toBeNull();
        expect((await OfflineStorageService.getCachedNote('server-note-999'))?.title).toBe('Çevrimdışı Not');
    });
});
