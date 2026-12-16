import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "react-toastify/dist/ReactToastify.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import RohobotChatbot from "@/components/chatbot/RohobotChatbot";
import { InactiveAccountNotice } from "@/components/layout/InactiveAccountNotice";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Rohobot | Healthcare Careers",
    template: "%s | Rohobot",
  },
  description:
    "Connect with verified healthcare professionals, trusted healthcare employers, and career development opportunities across Ethiopia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <InactiveAccountNotice />
        <RohobotChatbot />
        <ToastProvider />
      </body>
    </html>
  );
}
