import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

interface AppShellProps {
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function AppShell({
  children,
  maxWidthClass = "max-w-7xl",
}: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main
        className={`mx-auto w-full ${maxWidthClass} flex-1 px-4 py-5 sm:px-6 sm:py-8 lg:px-8`}
      >
        {children}
      </main>
      <Footer />
    </div>
  );
}
