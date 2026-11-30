import { auth } from "@/auth";
import { getMobileUser } from "@/lib/auth/mobile-jwt";
import { CollectionService } from "@/domains/collection/collection.service";
import { NextResponse } from "next/server";
import { z } from "zod";

async function getUserId(req: Request): Promise<string | null> {
    const mobileUser = await getMobileUser(req);
    if (mobileUser?.id) return mobileUser.id;
    const session = await auth();
    return session?.user?.id || null;
}

const UpdateCollectionSchema = z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
    isPublic: z.boolean().optional(),
    category: z.string().optional(),
    subCategory: z.string().optional(),
    moduleIds: z.array(z.string()).optional()
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const collection = await CollectionService.getById(userId, id);
        return NextResponse.json(collection);
    } catch (error) {
        console.error("Get Collection Error:", error);
        if (error instanceof Error && error.message.includes("Unauthorized")) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        if (error instanceof Error && error.message.includes("not found")) {
            return NextResponse.json({ error: "Not Found" }, { status: 404 });
        }
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        const body = await req.json();
        const validatedData = UpdateCollectionSchema.parse(body);

        const isPublic = validatedData.isPublic ?? (
            validatedData.visibility !== undefined ? validatedData.visibility === "PUBLIC" : undefined
        );

        const updatedCollection = await CollectionService.update(userId, id, {
            title: validatedData.title,
            description: validatedData.description,
            isPublic,
            category: validatedData.category,
            subCategory: validatedData.subCategory,
            moduleIds: validatedData.moduleIds,
        });

        return NextResponse.json(updatedCollection);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return NextResponse.json({ error: "Validation Error", details: error.issues }, { status: 400 });
        }
        console.error("Update Collection Error:", error);
        if (error instanceof Error) {
            if (error.message.includes("Unauthorized")) {
                return NextResponse.json({ error: "Forbidden" }, { status: 403 });
            }
            if (error.message.includes("not found")) {
                return NextResponse.json({ error: "Not Found" }, { status: 404 });
            }
            if (error.message.startsWith("BadRequest:")) {
                return NextResponse.json({ error: error.message.replace(/^BadRequest:\s*/, "") }, { status: 400 });
            }
        }
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const userId = await getUserId(req);
        if (!userId) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const { id } = await params;
        await CollectionService.delete(userId, id);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Delete Collection Error:", error);
        if (error instanceof Error && error.message.includes("Unauthorized")) {
            return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
