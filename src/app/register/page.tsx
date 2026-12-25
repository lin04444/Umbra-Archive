import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";
import { enabledProviders } from "@/lib/oauth";
export const metadata: Metadata = { title: "Create an account" };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthForm mode="register" providers={enabledProviders()} />; }
