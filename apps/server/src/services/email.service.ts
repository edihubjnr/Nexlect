import nodemailer from 'nodemailer';

import { env } from '../config/env.js';

const transporter = nodemailer.createTransport({
  host: env.EMAIL_HOST,
  port: env.EMAIL_PORT,
  secure: env.EMAIL_SECURE,
  auth:
    env.EMAIL_USER && env.EMAIL_PASSWORD
      ? {
          user: env.EMAIL_USER,
          pass: env.EMAIL_PASSWORD,
        }
      : undefined,
});

type SendVerificationEmailInput = {
  email: string;
  firstName: string;
  verificationUrl: string;
};

export async function sendVerificationEmail({
  email,
  firstName,
  verificationUrl,
}: SendVerificationEmailInput): Promise<void> {
  if (!env.EMAIL_HOST) {
    throw new Error('Email service is not configured.');
  }

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: email,
    subject: 'Verify your Nexlect account',
    text: `
Hello ${firstName},

Welcome to Nexlect!

Please verify your email address by visiting the link below:

${verificationUrl}

This link expires in ${env.EMAIL_VERIFICATION_EXPIRES_IN}.

If you did not create a Nexlect account, you can ignore this email.
    `.trim(),
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
        <h2>Welcome to Nexlect!</h2>
        <p>Hello ${firstName},</p>
        <p>Thank you for creating your Nexlect account.</p>
        <p>Please verify your email address using the button below:</p>
        <p>
          <a
            href="${verificationUrl}"
            style="display:inline-block;padding:12px 20px;background:#171717;color:#fff;text-decoration:none;border-radius:6px;"
          >
            Verify my email
          </a>
        </p>
        <p>This link expires in ${env.EMAIL_VERIFICATION_EXPIRES_IN}.</p>
        <p>If you did not create a Nexlect account, you can ignore this email.</p>
      </div>
    `,
  });
}
