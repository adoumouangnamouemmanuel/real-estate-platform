"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { I18nextProvider } from "react-i18next";
import { useRouter } from "next/navigation";
import { createLanguageInstance } from "@/lib/i18n";
import {
  DEFAULT_LANGUAGE,
  getStoredLanguage,
  setStoredLanguage,
  type Language,
} from "@/lib/locale";

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: string) => string;
}
const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined,
);
export function LanguageProvider({
  children,
  initialLanguage = DEFAULT_LANGUAGE,
}: {
  children: React.ReactNode;
  initialLanguage?: Language;
}) {
  const router = useRouter();
  const [instance] = useState(() => createLanguageInstance(initialLanguage));
  const language = useSyncExternalStore(
    (callback) => {
      instance.on("languageChanged", callback);
      return () => instance.off("languageChanged", callback);
    },
    (): Language => (instance.language === "en" ? "en" : "fr"),
    () => initialLanguage,
  );
  useEffect(() => {
    const stored = getStoredLanguage(initialLanguage);
    void instance.changeLanguage(stored);
    document.documentElement.lang = stored;
    if (stored !== initialLanguage) {
      setStoredLanguage(stored);
      router.refresh();
    }
  }, [initialLanguage, instance, router]);
  function setLanguage(next: Language) {
    setStoredLanguage(next);
    void instance.changeLanguage(next);
    document.documentElement.lang = next;
    if (next !== language) router.refresh();
  }
  return (
    <I18nextProvider i18n={instance}>
      <LanguageContext.Provider
        value={{ language, setLanguage, t: (key) => String(instance.t(key)) }}
      >
        {children}
      </LanguageContext.Provider>
    </I18nextProvider>
  );
}
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context)
    throw new Error("useLanguage must be used within a LanguageProvider");
  return context;
}
