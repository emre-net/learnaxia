import { test, expect } from '@playwright/test';
import crypto from 'crypto';
import { extractAdMobSignedContent, verifyAdMobSignatureWithPem } from '../../lib/ads/admob-ssv';
import { calculateSM2 } from '../../lib/sm2';
import { sanitizeHtml } from '../../lib/sanitize-html';
import { validateDocumentMagicBytes, isValidImageBuffer, FileValidationError } from '../../lib/file/extractor';

test.describe('API Security', () => {
    test('module creation requires auth (POST)', async ({ request }) => {
        const response = await request.post('http://localhost:3000/api/modules', {
            data: { title: 'Test', type: 'FLASHCARD' },
        });
        expect(response.status()).toBe(401);
    });


    test('AI generate requires auth (POST)', async ({ request }) => {
        const response = await request.post('http://localhost:3000/api/ai/generate', {
            data: { topic: 'test', type: 'FLASHCARD' },
        });
        // 401 (unauthorized), 405 (method not allowed), or 500 (missing API key in test env)
        const status = response.status();
        expect(status).not.toBe(200); // Must NOT succeed without auth
    });

    test('merge-guest-data requires auth (POST)', async ({ request }) => {
        const response = await request.post('http://localhost:3000/api/auth/merge-guest-data', {
            data: { guestData: { progress: [], sessions: [] } },
        });
        expect(response.status()).toBe(401);
    });

    test('analytics requires auth (GET)', async ({ request }) => {
        const response = await request.get('http://localhost:3000/api/analytics');
        expect(response.status()).toBe(401);
    });

    test('user settings and password require auth (GET/PATCH/POST)', async ({ request }) => {
        const getRes = await request.get('http://localhost:3000/api/user/settings');
        expect(getRes.status()).toBe(401);

        const patchRes = await request.patch('http://localhost:3000/api/user/settings', {
            data: { showStudyTimer: true },
        });
        expect(patchRes.status()).toBe(401);

        const passRes = await request.post('http://localhost:3000/api/user/password', {
            data: { currentPassword: 'old', newPassword: 'newpassword123' },
        });
        expect(passRes.status()).toBe(401);
    });

    test('admin module patch, fork, and mobile start-daily require auth', async ({ request }) => {
        const adminRes = await request.patch('http://localhost:3000/api/admin/modules/fake-id', {
            data: { status: 'ARCHIVED' },
        });
        expect(adminRes.status()).toBe(401);

        const adminUserRes = await request.patch('http://localhost:3000/api/admin/users/fake-id', {
            data: { grantTokens: 50 },
        });
        expect(adminUserRes.status()).toBe(401);

        const forkRes = await request.post('http://localhost:3000/api/modules/fake-id/fork');
        expect(forkRes.status()).toBe(401);

        const dailyRes = await request.post('http://localhost:3000/api/mobile/study/start-daily');
        expect(dailyRes.status()).toBe(401);

        const balRes = await request.get('http://localhost:3000/api/tokens/balance');
        expect(balRes.status()).toBe(401);

        const histRes = await request.get('http://localhost:3000/api/tokens/history');
        expect(histRes.status()).toBe(401);
    });

    test('AdMob SSV webhook rejects missing params and spoofed signatures, and ECDSA P-256 verifier validates properly', async ({ request }) => {
        const missingRes = await request.get('http://localhost:3000/api/ads/admob-ssv');
        expect(missingRes.status()).toBe(400);

        const spoofRes = await request.get(
            'http://localhost:3000/api/ads/admob-ssv?ad_network=5450213213286189855&ad_unit=1234&custom_data=user1&reward_amount=20&reward_item=tokens&timestamp=1700000000000&transaction_id=tx-spoof-1&user_id=user1&signature=MEUCIQDfakeSig&key_id=123456'
        );
        expect(spoofRes.status()).toBe(403);

        // Cryptographic ECDSA P-256 verification self-check
        const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
        const rawQueryPrefix = 'ad_network=5450213213286189855&reward_amount=20&transaction_id=tx-real-1&user_id=u1';
        const derSig = crypto.sign('sha256', Buffer.from(rawQueryPrefix, 'utf8'), privateKey);
        const urlSafeSig = derSig.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const fullUrl = `https://learnaxia.com/api/ads/admob-ssv?${rawQueryPrefix}&signature=${urlSafeSig}&key_id=999`;

        const extracted = extractAdMobSignedContent(fullUrl);
        expect(extracted).not.toBeNull();
        expect(extracted?.signedContent).toBe(rawQueryPrefix);
        expect(
            verifyAdMobSignatureWithPem({
                signedContent: extracted!.signedContent,
                signatureBase64: extracted!.signatureBase64,
                publicKey: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
            })
        ).toBe(true);

        // Tampered payload fields must fail signature check
        expect(
            verifyAdMobSignatureWithPem({
                signedContent: rawQueryPrefix.replace('reward_amount=20', 'reward_amount=9999'),
                signatureBase64: extracted!.signatureBase64,
                publicKey: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
            })
        ).toBe(false);

        expect(
            verifyAdMobSignatureWithPem({
                signedContent: rawQueryPrefix.replace('user_id=u1', 'user_id=attacker'),
                signatureBase64: extracted!.signatureBase64,
                publicKey: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
            })
        ).toBe(false);

        expect(
            verifyAdMobSignatureWithPem({
                signedContent: rawQueryPrefix.replace('transaction_id=tx-real-1', 'transaction_id=tx-real-2'),
                signatureBase64: extracted!.signatureBase64,
                publicKey: publicKey.export({ format: 'pem', type: 'spki' }).toString(),
            })
        ).toBe(false);

        // Missing or malformed query signature must return null
        expect(extractAdMobSignedContent('https://learnaxia.com/api/ads/admob-ssv?user_id=u1&transaction_id=tx1')).toBeNull();
        expect(extractAdMobSignedContent('https://learnaxia.com/api/ads/admob-ssv?signature=abc&key_id=1')).toBeNull();
    });

    test('cron recalculate-scores rejects missing secret on GET and POST', async ({ request }) => {
        const getRes = await request.get('http://localhost:3000/api/cron/recalculate-scores');
        expect(getRes.status()).toBe(403);

        const postRes = await request.post('http://localhost:3000/api/cron/recalculate-scores');
        expect(postRes.status()).toBe(403);
    });

    test('notifications endpoint requires auth (GET)', async ({ request }) => {
        const res = await request.get('http://localhost:3000/api/notifications');
        expect(res.status()).toBe(401);
    });

    test('SM-2 scheduler, HTML sanitizer, and document/image magic-byte guards work properly', () => {
        // SM-2 progression and failure behavior
        const first = calculateSM2({ quality: 4, lastInterval: 0, lastEase: 2.5, repetition: 0 });
        expect(first.nextInterval).toBe(1);
        expect(first.repetition).toBe(1);

        const second = calculateSM2({ quality: 4, lastInterval: first.nextInterval, lastEase: first.nextEase, repetition: first.repetition });
        expect(second.nextInterval).toBe(6);
        expect(second.repetition).toBe(2);

        const lapse = calculateSM2({ quality: 1, lastInterval: 30, lastEase: 2.4, repetition: 4 });
        expect(lapse.nextInterval).toBe(1);
        expect(lapse.repetition).toBe(0);
        expect(lapse.nextEase).toBe(2.4);

        const retired = calculateSM2({ quality: 5, lastInterval: 40, lastEase: 2.5, repetition: 5 });
        expect(retired.isRetired).toBe(true);

        // HTML sanitizer strips XSS sinks
        const cleaned = sanitizeHtml('<p>Merhaba</p><script>alert(1)</script><iframe src="https://evil.test"></iframe><a href="javascript:alert(2)" onclick="evil()">link</a>');
        expect(cleaned).not.toContain('<script');
        expect(cleaned).not.toContain('alert(1)');
        expect(cleaned).not.toContain('<iframe');
        expect(cleaned).not.toContain('onclick');
        expect(cleaned).not.toContain('javascript:');

        // Document magic bytes
        expect(() => validateDocumentMagicBytes(Buffer.from('MZ...fake-exe'), 'application/pdf')).toThrow(FileValidationError);
        expect(() => validateDocumentMagicBytes(Buffer.from('plain text'), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toThrow(FileValidationError);
        expect(() => validateDocumentMagicBytes(Buffer.from('%PDF-1.7\ncontent'), 'application/pdf')).not.toThrow();
        expect(() => validateDocumentMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14]), 'application/vnd.openxmlformats-officedocument.presentationml.presentation')).not.toThrow();

        // Image magic bytes
        expect(isValidImageBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]))).toBe(true);
        expect(isValidImageBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(true);
        expect(isValidImageBuffer(Buffer.from('not-an-image-payload-here'))).toBe(false);
    });

});
