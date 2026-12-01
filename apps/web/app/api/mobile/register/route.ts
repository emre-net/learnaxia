import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { RegisterSchema } from '@learnaxia/shared';
import { SignJWT } from 'jose';
import { MobileRefreshService } from '@/lib/auth/mobile-refresh';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const JWT_EXPIRY_DAYS = 1;

function getJwtSecret(): Uint8Array {
  const secret = process.env.MOBILE_JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('MOBILE_JWT_SECRET is missing in production environment');
  }
  return new TextEncoder().encode(secret || 'development_fallback_secret');
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);

    const ipLimit = await checkRateLimit({
      key: `register-ip:${ip}`,
      limit: 3,
      windowMs: 60 * 60 * 1000,
    });

    if (!ipLimit.allowed) {
      return NextResponse.json(
        { message: 'Çok fazla hesap oluşturdunuz. Lütfen 1 saat bekleyin.' },
        { status: 429 }
      );
    }

    let json;
    try {
      json = await req.json();
    } catch {
      return NextResponse.json({ message: 'Invalid JSON request body' }, { status: 400 });
    }

    const validatedData = RegisterSchema.safeParse(json);
    if (!validatedData.success) {
      return NextResponse.json(
        {
          message: validatedData.error.issues[0]?.message || 'Validation error',
          errors: validatedData.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const email = validatedData.data.email.trim().toLowerCase();
    const handle = validatedData.data.handle.trim().toLowerCase();
    const name = validatedData.data.name?.trim() ? validatedData.data.name.trim() : null;
    const password = validatedData.data.password;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ message: 'Bu e-posta adresi ile zaten kayıt olunmuş.' }, { status: 409 });
    }

    const existingHandle = await prisma.user.findUnique({ where: { handle } });
    if (existingHandle) {
      return NextResponse.json({ message: 'Bu kullanıcı adı zaten alınmış.' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        handle,
        password: hashedPassword,
        image: `https://api.dicebear.com/7.x/initials/svg?seed=${handle}`,
        // Mobil kayıtta e-posta doğrulaması cihaz üzerinden otomatik onaylanır
        emailVerified: new Date(),
      },
    });

    const accessToken = await new SignJWT({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tokenVersion: user.sessionVersion ?? 1,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(`${JWT_EXPIRY_DAYS}d`)
      .sign(getJwtSecret());

    const refreshToken = await MobileRefreshService.generate(user.id);

    return NextResponse.json(
      {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          handle: user.handle,
          image: user.image,
          language: user.language,
          role: user.role,
          settings: (user.settings as Record<string, unknown> | null) ?? {},
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Mobile Register Error:', error);
    return NextResponse.json({ message: 'Internal server error' }, { status: 500 });
  }
}
