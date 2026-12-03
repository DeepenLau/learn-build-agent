import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LearningProgressProvider } from "@/components/course/learning-progress";
import { ModelProvider } from "@/components/course/model-settings";
import { ProjectProgressV2Provider } from "@/components/course/project-progress-v2-provider";
import { projectLessonsProgressMeta } from "@/lib/project-course/progress-meta";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Agent Lab · 在线 Agent 课程",
  description: "在浏览器中阅读、编写和运行 TypeScript，逐步构建业务助理 Agent。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Script id="course-history-guard" strategy="beforeInteractive">{`
          window.addEventListener('popstate', function (event) {
            if (!window.dispatchEvent(new Event('course-history-navigation-request', { cancelable: true }))) {
              event.stopImmediatePropagation();
            }
          }, true);
        `}</Script>
        <ProjectProgressV2Provider lessonsMeta={projectLessonsProgressMeta}>
          <LearningProgressProvider>
            <ModelProvider>{children}</ModelProvider>
          </LearningProgressProvider>
        </ProjectProgressV2Provider>
      </body>
    </html>
  );
}
