import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const RESEND_API_URL = 'https://api.resend.com/emails';

function buildOtpEmailContent({ purpose, otp, recipientName = 'Owner', expiresMinutes = 10 }) {
  const isRegister = purpose === 'REGISTER_VERIFY';
  const subject = isRegister
    ? `${otp} is your Auction Arena XI verification code`
    : `${otp} is your Auction Arena XI password reset code`;
  const heading = isRegister ? 'Verify Your Email' : 'Reset Your Password';
  const intro = isRegister
    ? `Welcome to Auction Arena XI, ${recipientName}. Enter the 6-digit code below to verify your email and create your account.`
    : `We received a request to reset the password for your Auction Arena XI account (${recipientName}). Enter the 6-digit code below to continue.`;
  const spacedOtp = String(otp).split('').join(' ');

  const text = [
    `Auction Arena XI — ${heading}`,
    '',
    intro,
    '',
    `Verification Code: ${otp}`,
    '',
    `This code expires in ${expiresMinutes} minutes. Never share this code with anyone.`,
    'If you did not request this email, you can safely ignore it.',
  ].join('\n');

  const html = `
<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#050912;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#050912;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#0d1524;border:1px solid #1e3a5f;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px 18px;border-bottom:1px solid #1f2d43;background:linear-gradient(135deg,#091224,#11223d);">
                <div style="font-size:11px;letter-spacing:2px;color:#38bdf8;font-weight:700;text-transform:uppercase;">Auction Arena XI</div>
                <h1 style="margin:8px 0 0;font-size:22px;color:#f8fafc;font-weight:800;">${heading}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#cbd5e1;">${intro}</p>
                <div style="margin:0 0 20px;padding:18px;border-radius:10px;background:#07101f;border:1px solid #38bdf8;text-align:center;">
                  <div style="font-size:32px;font-weight:800;letter-spacing:6px;color:#facc15;font-family:'Courier New',monospace;">${spacedOtp}</div>
                </div>
                <p style="margin:0 0 8px;font-size:12.5px;line-height:1.5;color:#94a3b8;">
                  This code expires in <strong style="color:#e2e8f0;">${expiresMinutes} minutes</strong> and can only be used once.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                  If you did not request this, you can safely ignore this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 28px;border-top:1px solid #1f2d43;background:#09111f;font-size:11px;color:#64748b;text-align:center;">
                Free virtual cricket auction platform · Not affiliated with BCCI, ICC, or IPL
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

  return { subject, html, text };
}

export async function sendOtpEmail({ to, purpose, otp, recipientName, expiresMinutes = 10 }) {
  if (!env.resendApiKey || !env.resendFromEmail) {
    throw new AppError(
      503,
      'Email verification service is not configured yet. Please add RESEND_API_KEY and RESEND_FROM_EMAIL to backend/.env.',
      'EMAIL_SERVICE_NOT_CONFIGURED'
    );
  }

  const { subject, html, text } = buildOtpEmailContent({
    purpose,
    otp,
    recipientName,
    expiresMinutes,
  });

  let response;
  try {
    response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.resendFromEmail,
        to: [to],
        subject,
        html,
        text,
      }),
    });
  } catch (err) {
    console.error('[emailService] Resend network error:', err.message);
    throw new AppError(
      502,
      'Unable to reach email service right now. Please try again shortly.',
      'EMAIL_SEND_FAILED'
    );
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    console.error(`[emailService] Resend API returned ${response.status}:`, errBody);
    throw new AppError(
      502,
      'Unable to send verification email right now. Please check your email address or try again shortly.',
      'EMAIL_SEND_FAILED'
    );
  }

  return response.json().catch(() => ({ ok: true }));
}
