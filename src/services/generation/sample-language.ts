import { z } from "zod";

import type { kit, project } from "@/services/release-contract";

// This list covers our local templates only. It says nothing about provider support.
export const sampleLanguage = z.enum(["en", "hi"]);
export const sampleLanguageInput = sampleLanguage.default("en");
export const sampleLanguageName = { en: "English", hi: "Hindi" } as const satisfies Record<z.infer<typeof sampleLanguage>, string>;

type Format = z.infer<typeof project>["type"];
type Copy = Pick<z.infer<typeof kit>, "titles" | "hashtags" | "tags"> & { description: string };

const hindiFormats = {
  song: { name: "गीत", category: "संगीत", opening: "सुनिए", question: "कौन सा हिस्सा फिर से सुनना चाहेंगे?" },
  film: { name: "फ़िल्म", category: "सिनेमा", opening: "देखिए", question: "अंत बताए बिना कहिए, कौन सा दृश्य याद रहा?" },
  "music-video": { name: "म्यूज़िक वीडियो", category: "संगीत", opening: "देखिए", question: "किस पल में धुन और तस्वीर सबसे अच्छी लगीं?" },
  trailer: { name: "ट्रेलर", category: "झलक", opening: "देखिए", question: "किस झलक ने आपकी जिज्ञासा बढ़ाई?" },
  unspecified: { name: "रिलीज़", category: "पहली झलक", opening: "पहली झलक:", question: "आपका ध्यान सबसे पहले किस बात पर गया?" },
} satisfies Record<NonNullable<Format> | "unspecified", {
  name: string; category: string; opening: string; question: string;
}>;

// Only the framing is localized. Never translate or infer details from the topic.
export function hindiSample(subject: string, topic: string, type: Format): Copy {
  const { name, category, opening, question } = hindiFormats[type ?? "unspecified"];
  return {
    titles: [
      { strategy: "cinematic", text: opening + " “" + subject + "”", rationale: "सीधे नाम के साथ एक छोटा सा आमंत्रण।" },
      { strategy: "emotional", text: subject + " | कौन सा पल याद रहा?", rationale: "लोगों को अपनी पसंद का पल चुनने देता है।" },
      { strategy: "curiosity", text: "“" + subject + "” में क्या ख़ास है?", rationale: "जवाब दिए बिना एक सवाल से शुरुआत।" },
      { strategy: "discovery", text: subject + " | " + name, rationale: "नाम के साथ रिलीज़ का प्रकार भी बताता है।" },
      { strategy: "minimalist", text: subject, rationale: "सिर्फ़ नाम, बिना किसी और दावे के।" },
    ],
    description: opening + " “" + topic + "”।\n" + question,
    hashtags: ["#" + name.replace(/\s+/gu, ""), "#" + category.replace(/\s+/gu, "")],
    tags: [name, category],
  };
}
