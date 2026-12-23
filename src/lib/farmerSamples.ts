import realHealthyLeafImg from "@/src/assets/images/real_healthy_longan_leaf.jpg";
import realLonganFruitsImg from "@/src/assets/images/real_longan_fruits_wikimedia.jpg";
import { getTranslations } from "@/src/lib/i18n";
import type { AppLanguage } from "@/src/lib/storage";

export interface FarmerSample {
  id: string;
  label: string;
  caption: string;
  credit: string;
  src: string;
  alt: string;
}

export function getFarmerSamples(language: AppLanguage): FarmerSample[] {
  const t = getTranslations(language).screen;
  return [
    {
      id: "healthy",
      label: t.sampleHealthyLabel,
      caption: t.sampleHealthyCaption,
      credit: "Gihan Jayaweera · CC BY-SA 3.0",
      src: realHealthyLeafImg,
      alt:
        language === "en"
          ? "Real orchard photo of healthy longan leaves"
          : "Ảnh chụp thật lá nhãn khỏe mạnh trên cây",
    },
    {
      id: "not_leaf",
      label: t.sampleFruitLabel,
      caption: t.sampleFruitCaption,
      credit: "Dinkum · CC0",
      src: realLonganFruitsImg,
      alt:
        language === "en"
          ? "Real photo of fresh longan fruit cluster"
          : "Ảnh chụp thật chùm quả nhãn tươi tại Việt Nam",
    },
  ];
}
