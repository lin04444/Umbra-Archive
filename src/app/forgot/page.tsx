import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { mailConfigured } from "@/lib/mail";
export const metadata: Metadata = { title: "Reset your password" };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthForm mode="forgot" unavailable={!mailConfigured()} />; }
