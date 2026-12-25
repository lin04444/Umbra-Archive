import nodemailer from "nodemailer";
export const mailConfigured = () => Boolean(process.env.SMTP_URL);
export async function sendMail(to: string, subject: string, text: string) {
  await nodemailer.createTransport(process.env.SMTP_URL!).sendMail({ from: process.env.MAIL_FROM ?? "UMBRA <no-reply@localhost>", to, subject, text });
}
