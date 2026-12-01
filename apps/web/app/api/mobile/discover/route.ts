import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getMobileUser } from '@/lib/auth/mobile-jwt';
import { Prisma } from '@prisma/client';

export async function GET(req: Request) {
    try {
        const user = await getMobileUser(req);
        if (!user) {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const type = searchParams.get("type") || "MODULE";
        const search = searchParams.get("search");
        const category = searchParams.get("category");
        const subCategory = searchParams.get("subCategory");
        const moduleType = searchParams.get("moduleType");
        const rawLimit = parseInt(searchParams.get("limit") || "20", 10);
        const rawOffset = parseInt(searchParams.get("offset") || "0", 10);
        const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 20;
        const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

        if (type === "NOTE") {
            const where: any = {
                visibility: 'PUBLIC',
                ...(search && {
                    OR: [
                        { title: { contains: search, mode: 'insensitive' } },
                        { content: { contains: search, mode: 'insensitive' } }
                    ]
                })
            };

            const [notes, total] = await Promise.all([
                prisma.note.findMany({
                    where,
                    include: {
                        user: { select: { handle: true, image: true, id: true, name: true } },
                        module: { select: { title: true, id: true } }
                    },
                    take: limit,
                    skip: offset,
                    orderBy: { createdAt: "desc" }
                }),
                prisma.note.count({ where })
            ]);

            const normalizedNotes = notes.map((n: any) => ({
                ...n,
                owner: n.user,
                user: undefined,
            }));

            return NextResponse.json({ items: normalizedNotes, total, type: "NOTE" });
        } else if (type === "COLLECTION") {
            const where: Prisma.CollectionWhereInput = {
                visibility: 'PUBLIC',
                ...(category && category !== 'ALL' && {
                    category: { equals: category, mode: 'insensitive' as const }
                }),
                ...(subCategory && subCategory !== 'ALL' && {
                    subCategory: { equals: subCategory, mode: 'insensitive' as const }
                }),
                ...(search && {
                    OR: [
                        { title: { contains: search, mode: 'insensitive' as const } },
                        { description: { contains: search, mode: 'insensitive' as const } }
                    ]
                })
            };

            const [collections, total] = await Promise.all([
                prisma.collection.findMany({
                    where,
                    include: {
                        owner: { select: { handle: true, image: true, id: true, name: true } },
                        _count: { select: { items: true, userLibrary: { where: { role: 'SAVED' } } } },
                        userLibrary: {
                            where: { userId: user.id },
                            select: { userId: true },
                        },
                    },
                    take: limit,
                    skip: offset,
                    orderBy: { createdAt: "desc" }
                }),
                prisma.collection.count({ where })
            ]);

            const normalizedCollections = collections.map((c: any) => ({
                ...c,
                isInLibrary: c.userLibrary.length > 0,
                userLibrary: undefined,
            }));

            return NextResponse.json({ items: normalizedCollections, total, type: "COLLECTION" });
        } else {
            // MODULES (default)
            const where: Prisma.ModuleWhereInput = {
                visibility: 'PUBLIC',
                isForkable: true,
                status: "ACTIVE",
                ...(category && category !== 'ALL' && {
                    category: { equals: category, mode: 'insensitive' as const }
                }),
                ...(subCategory && subCategory !== 'ALL' && {
                    subCategory: { equals: subCategory, mode: 'insensitive' as const }
                }),
                ...(moduleType && moduleType !== 'ALL' && {
                    type: { equals: moduleType as any }
                }),
                ...(search && {
                    OR: [
                        { title: { contains: search, mode: 'insensitive' as const } },
                        { description: { contains: search, mode: 'insensitive' as const } }
                    ]
                })
            };

            const [modules, total] = await Promise.all([
                prisma.module.findMany({
                    where,
                    include: {
                        owner: { select: { handle: true, image: true, id: true, name: true } },
                        _count: {
                            select: {
                                items: true,
                                userLibrary: { where: { role: 'SAVED' } },
                                forks: true,
                                sessions: true,
                            },
                        },
                        userLibrary: {
                            where: { userId: user.id },
                            select: { userId: true },
                        },
                    },
                    take: limit,
                    skip: offset,
                    orderBy: { createdAt: "desc" }
                }),
                prisma.module.count({ where })
            ]);

            const normalizedModules = modules.map((m: any) => ({
                ...m,
                isInLibrary: m.userLibrary.length > 0,
                userLibrary: undefined,
            }));

            return NextResponse.json({ items: normalizedModules, total, type: "MODULE" });
        }
    } catch (error) {
        console.error('Mobile Discover Error:', error);
        return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
    }
}
