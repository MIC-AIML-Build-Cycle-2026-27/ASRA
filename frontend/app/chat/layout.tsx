import { Geist_Mono } from "next/font/google";

// The ocean draws its glyphs in this face, so it is loaded here with the chat.
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["600"], variable: "--font-geist-mono" });

/**
 * The chat is the only themed area. This wrapper carries data-theme, which
 * the script sets before first paint so there is no light flash in dark mode.
 * `display: contents` keeps it out of the layout.
 */
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div data-chat-theme suppressHydrationWarning className={`contents ${geistMono.variable}`}>
        {children}
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `try{var p=localStorage.getItem("asra.theme");var d=p==="dark"||(p!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.querySelector("[data-chat-theme]");if(e)e.dataset.theme=d?"dark":"light"}catch(e){}`,
        }}
      />
    </>
  );
}
