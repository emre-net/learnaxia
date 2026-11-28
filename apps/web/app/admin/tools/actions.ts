"use server";

import prisma from "@/lib/prisma";
import { auth } from "@/auth";
import { isAdminUser } from "@/lib/auth/is-admin";
import { revalidatePath } from "next/cache";

async function ensureAdmin() {
    const session = await auth();
    if (!isAdminUser(session?.user as { role?: string | null; email?: string | null })) {
        throw new Error("Unauthorized");
    }
}

/**
 * Repairs user libraries by ensuring all modules they should have access to 
 * are actually in their UserModuleLibrary.
 */
export async function repairLibrariesAction() {
    await ensureAdmin();

    try {
        // 1. Get all content access entries (grants of access)
        const allAccess = await prisma.userContentAccess.findMany({
            where: { resourceType: 'MODULE' }
        });

        let repairedCount = 0;

        for (const access of allAccess) {
            // Check if it's already in the library
            const exists = await prisma.userModuleLibrary.findUnique({
                where: {
                    userId_moduleId: {
                        userId: access.userId,
                        moduleId: access.resourceId
                    }
                }
            });

            if (!exists) {
                await prisma.userModuleLibrary.create({
                    data: {
                        userId: access.userId,
                        moduleId: access.resourceId,
                        role: 'OWNER' // Default role for repaired items
                    }
                });
                repairedCount++;
            }
        }

        revalidatePath("/admin");
        return { success: true, message: `${repairedCount} kütüphane kaydı başarıyla onarıldı.` };
    } catch (error) {
        console.error("Repair error:", error);
        return { success: false, message: "Onarırken hata oluştu." };
    }
}


/**
 * Dangerous: Resets only modules and study-related data, keeping users.
 */
export async function resetContentAction() {
    await ensureAdmin();

    if (process.env.NODE_ENV === "production") {
        return { success: false, message: "Güvenlik nedeniyle canlı (production) veritabanı bu araçla sıfırlanamaz." };
    }

    try {
        await prisma.$transaction([
            // 1. Delete Interactions and Progress
            prisma.itemSession.deleteMany({}),
            prisma.learningSession.deleteMany({}),
            prisma.sM2Progress.deleteMany({}),
            prisma.itemProgress.deleteMany({}),
            prisma.userQuestionOverride.deleteMany({}),

            // 2. Delete Libraries & Access
            prisma.userModuleLibrary.deleteMany({}),
            prisma.userCollectionLibrary.deleteMany({}),
            prisma.userContentAccess.deleteMany({}),

            // 3. Delete Notes & Solved Questions
            prisma.note.deleteMany({}),
            prisma.solvedQuestion.deleteMany({}),

            // 4. Delete Exams & Attempts
            prisma.examAttempt.deleteMany({}),
            prisma.exam.deleteMany({}),

            // 5. Delete Core Structure (Items, Modules, Collections)
            prisma.collectionItem.deleteMany({}),
            prisma.item.deleteMany({}),
            prisma.collection.deleteMany({}),
            prisma.module.updateMany({ data: { sourceModuleId: null } }),
            prisma.module.deleteMany({}),

            // 6. Miscellanous
            prisma.pDFAsset.deleteMany({}),
            prisma.weaknessReport.deleteMany({}),
            prisma.systemLog.deleteMany({}),
        ]);

        revalidatePath("/admin");
        return { success: true, message: "Kullanıcılar hariç tüm içerik veritabanları (Modül, Not, Koleksiyon) başarıyla sıfırlandı." };
    } catch (error: any) {
        console.error("Reset error:", error);

        try {
            await prisma.systemLog.create({
                data: {
                    level: 'ERROR',
                    environment: process.env.NODE_ENV || 'development',
                    service: 'admin/cleanup',
                    source: 'SERVER',
                    message: `Veritabanı sıfırlama hatası (resetContentAction): ${error.message || String(error)}`,
                    stack: error.stack
                }
            });
        } catch (logError) {
            console.error("Failed to write to systemLog:", logError);
        }

        return { success: false, message: "Sıfırlarken hata oluştu. Lütfen detaylar için Admin Log sekmesini kontrol edin." };
    }
}

export async function seedTestDataAction() {
    await ensureAdmin();

    if (process.env.NODE_ENV === "production") {
        return { success: false, message: "Güvenlik nedeniyle canlı (production) veritabanına test verisi basılamaz." };
    }

    try {
        let owner = await prisma.user.findUnique({ where: { handle: 'learnaxia' } });

        if (!owner) {
            const existingEmail = await prisma.user.findUnique({ where: { email: 'learnaxia@test.com' } });
            if (existingEmail) {
                owner = await prisma.user.update({
                    where: { email: 'learnaxia@test.com' },
                    data: { handle: 'learnaxia' }
                });
            } else {
                owner = await prisma.user.create({
                    data: {
                        name: 'Learnaxia Official',
                        email: 'learnaxia@test.com',
                        handle: 'learnaxia',
                        role: 'ADMIN',
                        status: 'ACTIVE'
                    }
                });
            }
        }

        const modulesData = [
            {
                title: 'Modern React Mimarileri 2026',
                desc: 'React 19, Server Components, ve daha fazlası. Bu modül güncel UI geliştirme süreçlerini kapsar.',
                type: 'FLASHCARD' as const,
                cat: 'Yazılım & Teknoloji',
                subcat: 'Yazılım Geliştirme',
                items: [
                    { type: 'FLASHCARD', order: 1, contentHash: `hash-r19-1`, content: { front: 'React 19 ile gelen useActionState hook\'unun avantajı nedir?', back: 'Server actionların yüklenme (pending) ve sonuç durumlarını kolayca yönetmeyi sağlar.' } },
                    { type: 'FLASHCARD', order: 2, contentHash: `hash-r19-2`, content: { front: 'React Server Components (RSC) nerede çalıştırılır?', back: 'Sadece sunucu tarafında render edilir ve istemci bundle boyutunu artırmaz.' } },
                    { type: 'FLASHCARD', order: 3, contentHash: `hash-r19-3`, content: { front: 'React compilerın (React Forget) temel amacı nedir?', back: 'Manuel useMemo ve useCallback kullanımını ortadan kaldırarak performansı otomatik optimize etmek.' } },
                ]
            },
            {
                title: 'Gelişmiş TypeScript Testi',
                desc: 'Jenerikler, Tipe Güvenli Tasarımlar ve İleri Seviye Konseptler üzerine çoktan seçmeli modül.',
                type: 'MC' as const,
                cat: 'Yazılım & Teknoloji',
                subcat: 'Yazılım Geliştirme',
                items: [
                    { type: 'MC', order: 1, contentHash: `hash-ts-1`, content: { question: 'Utility Tip Omit<T, K> ne yapar?', options: ['T tipinden K anahtarlarını çıkarır', 'Sadece K alanlarını alır', 'Tüm alanları opsiyonel yapar', 'Salt okunur tip üretir'], answer: 'T tipinden K anahtarlarını çıkarır', correctAnswer: 'T tipinden K anahtarlarını çıkarır', explanation: 'Omit<T, K>, belirtilen K özelliklerini T tipinden çıkartır.' } },
                    { type: 'MC', order: 2, contentHash: `hash-ts-2`, content: { question: 'TypeScript\'te never type\'ı ne anlama gelir?', options: ['Herhangi bir değer alabilir', 'Hiç gerçekleşmeyecek olan dönüş değerini temsil eder', 'Bilinmeyen tipler içindir', 'Sadece undefined olabilir'], answer: 'Hiç gerçekleşmeyecek olan dönüş değerini temsil eder', correctAnswer: 'Hiç gerçekleşmeyecek olan dönüş değerini temsil eder', explanation: 'Örneğin her zaman hata fırlatan veya sonsuz döngüye giren fonksiyonların dönüş tipidir.' } },
                ]
            },
            {
                title: 'Sistem Tasarımı Temelleri',
                desc: 'Web uygulamalarının ölçeklendirilmesi, dağıtık sistemler ve veritabanı performans teknikleri.',
                type: 'FLASHCARD' as const,
                cat: 'Yazılım & Teknoloji',
                subcat: 'Ağ Sistemleri',
                items: [
                    { type: 'FLASHCARD', order: 1, contentHash: `hash-sd-1`, content: { front: 'CAP Teoremi nedir?', back: 'Dağıtık sistemlerde Consistency (Tutarlılık), Availability (Erişilebilirlik) ve Partition tolerance (Bölünme toleransı) özelliklerinden aynı anda en fazla ikisinin garanti edilebileceğidir.' } },
                    { type: 'FLASHCARD', order: 2, contentHash: `hash-sd-2`, content: { front: 'Weighted Round Robin yük dengelemesi nasıl çalışır?', back: 'Farklı sunucu kapasitelerine göre ağırlık atayarak gelen trafiği orantılı dağıtır.' } },
                    { type: 'FLASHCARD', order: 3, contentHash: `hash-sd-3`, content: { front: 'Redis gibi InMemory veritabanlarının temel kullanım alanı nedir?', back: 'Sık erişilen verilerin (Session, Cache, vs) çok yüksek hızda RAM üzerinde önbelleklenmesidir.' } },
                ]
            }
        ];

        const createdModules = [];
        for (const data of modulesData) {
            const m = await prisma.module.create({
                data: {
                    title: data.title,
                    description: data.desc,
                    type: data.type,
                    status: 'ACTIVE',
                    visibility: 'PUBLIC',
                    isVerified: true,
                    ownerId: owner.id,
                    creatorId: owner.id,
                    category: data.cat,
                    subCategory: data.subcat,
                    items: {
                        create: data.items.map(item => ({
                            type: item.type as any,
                            order: item.order,
                            contentHash: item.contentHash,
                            content: item.content
                        }))
                    }
                }
            });
            createdModules.push(m);

            await prisma.userModuleLibrary.upsert({
                where: { userId_moduleId: { userId: owner.id, moduleId: m.id } },
                update: {},
                create: { userId: owner.id, moduleId: m.id, role: 'OWNER' }
            });
        }

        const collectionsData = [
            { title: 'Fullstack Mimarisi Masterclass', desc: 'Modern web uygulamaları geliştirmek için React, TypeScript ve Sistem Tasarımı konularının harmanlandığı set.', cat: 'Yazılım & Teknoloji', subcat: 'Yazılım Geliştirme' },
            { title: 'Frontend Senior Hazırlık', desc: 'Sadece UI çizmek değil, mimari ve optimizasyon konularına odaklanan ileri seviye liste.', cat: 'Yazılım & Teknoloji', subcat: 'Yazılım Geliştirme' }
        ];

        for (const [idx, data] of collectionsData.entries()) {
            const moduleX = createdModules[idx % createdModules.length];
            const moduleY = createdModules[(idx + 1) % createdModules.length];

            const c = await prisma.collection.create({
                data: {
                    title: data.title,
                    description: data.desc,
                    visibility: 'PUBLIC',
                    isVerified: true,
                    ownerId: owner.id,
                    category: data.cat,
                    subCategory: data.subcat,
                    items: {
                        create: [
                            { moduleId: moduleX.id, order: 1 },
                            { moduleId: moduleY.id, order: 2 }
                        ]
                    }
                }
            });

            await prisma.userCollectionLibrary.upsert({
                where: { userId_collectionId: { userId: owner.id, collectionId: c.id } },
                update: {},
                create: { userId: owner.id, collectionId: c.id, role: 'OWNER' }
            });
        }

        await prisma.note.createMany({
            data: [
                { userId: owner.id, title: 'LibraryCard Refactoring Süreç Raporu', content: '<h2>Tasarım Değişiklikleri</h2><p>Bugün LibraryCard tasarımını yeniledik. Glassmorphism kaldırıldı, daha sade ve okunaklı bir tasarım (soft shadow, clean borders) entegre edildi.</p><ul><li>Borders temizlendi</li><li>E2E Testler tamamlandı</li></ul>', visibility: 'PUBLIC' },
                { userId: owner.id, title: 'Veritabanı Optimizasyonları (PostgreSQL)', content: '<h3>Performans Hedefi</h3><p>Veritabanı optimizasyonlarıyla query performansını artırıyoruz.</p><blockquote>Prisma sorguları tek transactionda olacak şekilde birleştirilebilir.</blockquote>', visibility: 'PUBLIC' },
                { userId: owner.id, title: 'Sistem Hedefleri ve Yeni Modüller', content: '<strong>Güçlü Bir Sistem Platformu</strong> içerisinde planlanan test özellikleri ve yeni UI geliştirmeleri tamamlandı. Geriye kalan detaylar kullanıcı geri bildirimleriyle şekillenecek.', visibility: 'PUBLIC' }
            ]
        });

        revalidatePath("/admin");
        return { success: true, message: "Yeni yapıya %100 uyumlu güncel test verileri (Modül, Koleksiyon, Not) başarıyla oluşturuldu." };

    } catch (error: any) {
        console.error("Seed test data error:", error);
        return { success: false, message: `Test verisi üretirken hata oluştu: ${error?.message}` };
    }
}

/**
 * AI Destekli Resmi LearnAxia Modülü Üretimi Server Action'ı
 */
export async function generateOfficialModuleAction(data: {
    topic: string;
    type?: 'FLASHCARD' | 'MC' | 'TRUE_FALSE' | 'GAP' | 'AUTO';
    count?: number;
    language?: 'tr' | 'en';
}) {
    await ensureAdmin();

    try {
        const { OfficialModuleGeneratorService } = await import("@/domains/ai/official-generator.service");
        const result = await OfficialModuleGeneratorService.generateAndPublish({
            topic: data.topic,
            type: data.type || 'AUTO',
            count: data.count || 8,
            language: data.language || 'tr'
        });

        revalidatePath("/admin");
        revalidatePath("/dashboard/discover");
        return {
            success: true,
            message: `"${result.title}" (${result.type}) modülü ${result.itemCount} içerikle @learnaxia adına yayınlandı!`,
            module: result
        };
    } catch (error: any) {
        console.error("Generate official module action error:", error);
        return {
            success: false,
            message: error.message || "Modül üretilirken bir hata oluştu."
        };
    }
}
