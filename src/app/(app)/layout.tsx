import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DM_Mono, Figtree } from "next/font/google";
import "../globals.css";

// 课程目录和课时页的根布局：Tailwind + shadcn 组件。首页和课程介绍页在 (site) 里，用另一套根布局。
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  weight: ["400", "500"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Agent Lab · 从零写一个 Agent",
  description: "每课一个能直接运行的 TypeScript 小文件，照着占位代码手写几行，提交后看行为检查和执行轨迹。",
  icons: { icon: "/favicon.svg" },
};

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="zh-CN"
      className={`${figtree.variable} ${dmMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
