import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { enabledProviders } from "@/lib/oauth";
export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthForm mode="login" providers={enabledProviders()} />; }
