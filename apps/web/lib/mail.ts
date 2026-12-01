import { Resend } from "resend";

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const getResend = () => {
  if (!process.env.RESEND_API_KEY) {
    console.error('[Mail] RESEND_API_KEY is not set. E-posta gönderilemez.');
  }
  const key = process.env.RESEND_API_KEY || 're_build_dummy_key';
  return new Resend(key);
};

export async function sendVerificationEmail(email: string, token: string) {
  const domain = process.env.NEXTAUTH_URL || process.env.AUTH_URL || 'https://learnaxia.com';
  const confirmLink = `${domain}/auth/verify?token=${token}`;

  console.log(`[Mail] Sending verification email to: ${email}`);

  try {
    const response = await getResend().emails.send({
      from: process.env.MAIL_FROM || "Learnaxia <no-reply@learnaxia.com>",
      to: email,
      subject: "Hesabınızı Aktifleştirin — Learnaxia",
      text: `Learnaxia'ya Hoş Geldiniz! Hesabınızı doğrulamak için şu bağlantıya tıklayın: ${confirmLink}`,
      html: `
<div style="background-color: #050510; color: #ffffff; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 40px 20px; text-align: center; line-height: 1.5;">
  <div style="max-width: 500px; margin: 0 auto; background: #0f1120; border: 1px solid #1e293b; border-radius: 24px; padding: 48px 32px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.4);">
    
    <!-- Branding -->
    <div style="margin-bottom: 32px;">
      <div style="display: inline-block; width: 48px; height: 48px; background: linear-gradient(135deg, #8b5cf6, #d946ef); border-radius: 14px; margin-bottom: 16px;"></div>
      <h1 style="font-size: 28px; font-weight: 800; letter-spacing: -0.025em; margin: 0; color: #ffffff;">Learnaxia</h1>
    </div>

    <!-- Content -->
    <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 16px; color: #e2e8f0;">Yolculuğun Başlıyor!</h2>
    <p style="font-size: 15px; color: #94a3b8; margin-bottom: 32px; font-weight: 400;">
      Zihinsel sınırlarını aşmaya ve öğrenme sürecini yapay zeka ile profesyonelce yönetmeye bir adım kaldı. Hesabını doğrulamak için aşağıdaki butona tıkla.
    </p>

    <!-- Action -->
    <a href="${confirmLink}" 
       style="display: inline-block; background: linear-gradient(135deg, #7c3aed 0%, #a78bfa 100%); color: #ffffff; padding: 16px 36px; border-radius: 16px; font-weight: 700; font-size: 16px; text-decoration: none; box-shadow: 0 10px 15px -3px rgba(124, 58, 237, 0.3); transition: all 0.2s ease;">
      E-postamı Doğrula
    </a>

    <!-- Security Info -->
    <div style="margin-top: 40px; padding-top: 32px; border-top: 1px solid #1e293b;">
      <p style="font-size: 13px; color: #64748b; margin: 0;">
        Güvenliğin için bu buton <strong>1 saat</strong> geçerlidir.<br>
        Eğer bu talebi sen yapmadıysan bu e-postayı görmezden gelebilirsin.
      </p>
    </div>
  </div>

  <!-- Footer -->
  <div style="margin-top: 32px;">
    <p style="font-size: 12px; color: #475569; letter-spacing: 0.05em; text-transform: uppercase; font-weight: 600;">
      © ${new Date().getFullYear()} Learnaxia • Smart Learning Experience
    </p>
  </div>
</div>
            `,
    });

    if (response.error) {
      console.error("[Mail] Resend API Error:", response.error);
      throw new Error(response.error.message);
    }

    return response.data;
  } catch (error) {
    console.error("[Mail] Resend Error:", error);
    throw error;
  }
}

export async function sendContactEmail(name: string, email: string, message: string) {
  const adminEmail = process.env.ADMIN_EMAIL || "support@learnaxia.com";
  const safeSubjectName = name.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
  const safeHtmlName = escapeHtml(name);
  const safeHtmlEmail = escapeHtml(email);
  const safeHtmlMessage = escapeHtml(message);
  const safeReplyTo = email.replace(/[\r\n]+/g, "").trim();
  console.log(`[Mail] Forwarding contact message from ${email} (${safeSubjectName}) to ${adminEmail}`);

  if (!process.env.RESEND_API_KEY) {
    throw new Error("E-posta servisi yapılandırılmamış.");
  }

  const response = await getResend().emails.send({
    from: process.env.MAIL_FROM || "Learnaxia Contact <no-reply@learnaxia.com>",
    to: adminEmail,
    reply_to: safeReplyTo,
    subject: `Yeni İletişim Mesajı: ${safeSubjectName}`,
    text: `Gönderen: ${name} (${email})\n\nMesaj:\n${message}`,
    html: `
      <div style="font-family: sans-serif; padding: 20px; line-height: 1.6; color: #111;">
        <h2>Yeni İletişim Formu Mesajı</h2>
        <p><strong>İsim:</strong> ${safeHtmlName}</p>
        <p><strong>E-posta:</strong> ${safeHtmlEmail}</p>
        <hr />
        <p><strong>Mesaj:</strong></p>
        <p style="white-space: pre-wrap;">${safeHtmlMessage}</p>
      </div>
    `,
  });

  if (response.error) {
    console.error("[Mail] Resend Contact Error:", response.error);
    throw new Error(response.error.message || "İletişim e-postası gönderilemedi.");
  }
  return response;
}

export async function sendPasswordResetEmail(
  email: string,
  resetUrl: string,
  recipientName?: string | null
) {
  console.log(`[Mail] Sending password reset email to: ${email}`);
  const safeName = escapeHtml(recipientName || "Değerli Kullanıcı");
  const safeResetUrl = escapeHtml(resetUrl);

  const response = await getResend().emails.send({
    from: process.env.MAIL_FROM || "Learnaxia <no-reply@learnaxia.com>",
    to: email,
    subject: "Learnaxia Şifre Sıfırlama Talebi",
    text: `Merhaba ${recipientName || "Değerli Kullanıcı"}, şifrenizi sıfırlamak için şu bağlantıya tıklayın (1 saat geçerli): ${resetUrl}`,
    html: `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #09090b; color: #f4f4f5; border-radius: 16px; border: 1px solid #27272a; overflow: hidden;">
  <div style="background: linear-gradient(135deg, #0284c7, #6366f1); padding: 32px; text-align: center;">
    <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px; color: #f4f4f5;">Learnaxia</h1>
    <p style="margin: 8px 0 0; opacity: 0.9; font-size: 14px; color: #e4e4e7;">Şifre Sıfırlama Talebi</p>
  </div>
  <div style="padding: 32px;">
    <p style="margin: 0 0 16px; font-size: 16px;">Merhaba ${safeName},</p>
    <p style="margin: 0 0 24px; color: #a1a1aa; line-height: 1.6;">
      Hesabınız için şifre sıfırlama talebinde bulundunuz. Aşağıdaki butona tıklayarak yeni şifrenizi belirleyebilirsiniz:
    </p>
    <a href="${safeResetUrl}"
       style="display: inline-block; background: #38bdf8; color: #09090b; text-decoration: none; padding: 14px 28px; border-radius: 12px; font-weight: 700; font-size: 15px;">
      Şifremi Sıfırla
    </a>
    <p style="margin: 24px 0 0; color: #71717a; font-size: 13px; line-height: 1.6;">
      Bu bağlantı <strong>1 saat</strong> geçerlidir. Eğer bu talebi siz yapmadıysanız bu e-postayı görmezden gelebilirsiniz.
    </p>
    <p style="margin: 8px 0 0; color: #52525b; font-size: 12px;">
      Bağlantı çalışmıyorsa bu URL'yi tarayıcınıza yapıştırın:<br />
      <span style="color: #38bdf8; word-break: break-all;">${safeResetUrl}</span>
    </p>
  </div>
</div>
    `,
  });

  if (response.error) {
    console.error("[Mail] Resend Password Reset Error:", response.error);
    throw new Error(response.error.message || "Şifre sıfırlama e-postası gönderilemedi.");
  }

  return response.data;
}
