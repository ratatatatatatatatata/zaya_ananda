"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { withNext } from "@/lib/return-to";

/** Нэвтрэх/бүртгүүлэх холбоос — амжилттай нэвтэрсний дараа яг энэ хуудас руу буцаана. */
export function AuthLink({ to, className, children }: { to: "login" | "register"; className?: string; children: ReactNode }) {
  const pathname = usePathname();
  return <Link href={withNext(to === "login" ? "/login" : "/register", pathname)} className={className}>{children}</Link>;
}
