export const dynamic = 'force-dynamic';

import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { ModuleService } from "@/domains/module/module.service";
import prisma from "@/lib/prisma";
import { CATEGORIES } from "@learnaxia/shared";
import { NextResponse } from "next/server";
import { z } from "zod";

const ItemSchema = z.object({
    content: z.record(z.string(), z.any()).refine(val => !/<script>|<\/script>/i.test(JSON.stringify(val)), { message: "İçerikte zararlı kod (XSS) tespit edildi" }),
    order: z.number().optional(),
    type: z.enum(['FLASHCARD', 'MC', 'GAP', 'TRUE_FALSE']).optional(),
});

const CreateModuleSchema = z.object({
    title: z.string().min(1, "Başlık zorunludur").max(100)
             .refine(val => !/<script>|<\/script>|<[^>]+>/i.test(val), { message: "Güvenlik İhlali: HTML veya Script etiketlerine izin verilmez" }),
    description: z.string().optional(),
    type: z.enum(['FLASHCARD', 'MC', 'GAP', 'TRUE_FALSE']),
    visibility: z.enum(['PUBLIC', 'PRIVATE']).optional().default('PRIVATE'),
    isForkable: z.boolean().optional(),
    status: z.enum(['DRAFT', 'ACTIVE']).optional(),
    items: z.array(ItemSchema).min(1, "Modül en az 1 soru/içerik barındırmalıdır"),
    category: z.string().optional(),
    subCategory: z.string().optional(),
}).superRefine((val, ctx) => {
    if (val.visibility === 'PUBLIC') {
        if (!val.category || !CATEGORIES[val.category]) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['category'],
                message: "Herkese açık modüller için geçerli kategori seçimi zorunludur"
            });
        } else if (!val.subCategory || !CATEGORIES[val.category].includes(val.subCategory)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['subCategory'],
                message: "Herkese açık modüller için geçerli alt kategori seçimi zorunludur"
            });
        }
    }
});

export async function POST(req: Request) {
    try {
        let userId: string | undefined;
        const mobileUser = await getMobileUser(req);
        if (mobileUser?.id) {
            userId = mobileUser.id;
        } else {
            const session = await auth();
            if (session?.user?.id) {
                userId = session.user.id;
            }
        }

        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const dbUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });

        if (!dbUser) {
            return NextResponse.json({ error: "Oturum süresi doldu veya kullanıcı bulunamadı. Lütfen tekrar giriş yapın." }, { status: 401 });
        }

        const body = await req.json();
        const validatedData = CreateModuleSchema.parse(body);

        const module = await ModuleService.create(userId, validatedData);

        return NextResponse.json(module, { status: 201 });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: "Validation Error", details: error.issues }, { status: 400 });
        }
        console.error("Create Module Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function GET(req: Request) {
    try {
        let userId: string | undefined;
        const mobileUser = await getMobileUser(req);
        if (mobileUser?.id) {
            userId = mobileUser.id;
        } else {
            const session = await auth();
            if (session?.user?.id) {
                userId = session.user.id;
            }
        }

        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const dbUser = await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        });

        if (!dbUser) {
            return NextResponse.json({ error: "Oturum süresi doldu veya kullanıcı bulunamadı. Lütfen tekrar giriş yapın." }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const scope = searchParams.get("scope") || "library";
        const search = searchParams.get("search") || "";
        const rawLimit = parseInt(searchParams.get("limit") || "12", 10);
        const rawOffset = parseInt(searchParams.get("offset") || "0", 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 12;
        const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

        const type = searchParams.get("type") || undefined;
        const category = searchParams.get("category") || undefined;
        const role = searchParams.get("role") || "all";

        if (scope === "discover") {
            const modules = await ModuleService.getDiscoverModules(userId, search);
            return NextResponse.json(modules);
        }

        const libraryPayload = await ModuleService.getUserLibrary(userId, limit, offset, { search, type, category, role });
        return NextResponse.json(libraryPayload);
    } catch (error) {
        console.error("Get Modules Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
