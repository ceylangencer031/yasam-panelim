import type { Metadata } from "next";
import { ResetPasswordForm } from "@/modules/auth/components/auth-forms";

export const metadata: Metadata = {
  title: "Şifre Yenile",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
