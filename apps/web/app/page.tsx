import { Navbar } from "@/components/landing/navbar";
import { HeroSection } from "@/components/landing/hero-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { Footer } from "@/components/landing/footer";

export const metadata = {
  title: "Learnaxia | Notlar, PDF'ler ve Aralıklı Tekrar Çalışma Alanı",
  description:
    "Ders notlarınızı, PDF'lerinizi ve soru fotoğraflarınızı odaklı çalışma setlerine dönüştürün; SM-2 aralıklı tekrarla kalıcı öğrenin.",
};

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-[#0B1220] text-slate-100 antialiased selection:bg-sky-500/25 selection:text-sky-100">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <FeaturesSection />
      </main>
      <Footer />
    </div>
  );
}
