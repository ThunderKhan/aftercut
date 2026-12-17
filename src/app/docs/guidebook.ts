// Reviewed public copy only. This index never reads repository Markdown, app storage or uploads.
type GuideLink = Readonly<{ href: "/studio/new" | "/studio" | "/demo" | "/studio/generate"; label: string }>;
type Guide = Readonly<{
  id: string;
  title: string;
  summary: string;
  terms: readonly string[];
  entries: ReadonlyArray<Readonly<{ title: string; text: string }>>;
  link?: GuideLink;
}>;

export const guides: readonly Guide[] = [
  {
    id: "getting-started", title: "Getting started",
    summary: "Open a guest project or see a finished example.",
    terms: ["quick start", "first draft", "language", "English", "Hindi", "हिन्दी", "demo", "guest", "song", "film", "music video", "trailer"],
    entries: [
      { title: "Start with a topic", text: "Enter a working title or a short description. A format is optional. Choose Create local draft to save it. You don’t need an account or an API key." },
      { title: "Open account projects", text: "Account projects are separate from guest drafts and generated kits. On a configured owner preview, sign in and verify a second factor to open or save account draft details. From a guest draft, Review a copy for your account lets you check the topic, format and language before choosing to copy them. The browser original stays put." },
      { title: "Choose an appearance", text: "In Settings, choose System, Light or Dark. The choice applies to Studio and Settings in this browser only. It doesn’t change the landing page or follow your sign-in." },
      { title: "Build a local sample", text: "Choose English (default) or Hindi when you create the draft. Then select Build local sample. The template changes the wording around your topic without translating it or calling an AI model." },
      { title: "See the finished shape", text: "The guest demo shows prewritten fictional releases. Looking at them does not create a project or change your drafts." },
    ],
    link: { href: "/studio/new", label: "Start a guest project" },
  },
  {
    id: "workflow", title: "Review a release",
    summary: "Choose a title angle, add context and approve a revision.",
    terms: ["edit", "approval", "readiness", "deep", "evidence lens", "release lens", "palette", "lyrics", "script"],
    entries: [
      { title: "Shape the public copy", text: "Compare five title strategies, then edit the selected title, description, hashtags and YouTube tags. Save to keep the draft, or approve it when the readiness review has no blocking findings. Readiness is a local check, not platform acceptance or a spoiler review." },
      { title: "Inspect what you supplied", text: "Open Private release inputs if you want to add context. Add notes, text sources or artwork, then open the Evidence Lens to inspect local details such as text passages and measured colors. Links are saved as references, not read or treated as evidence." },
      { title: "Preview before approval", text: "Release Lens shows the selected title and description as you edit. Switch between Desktop and Phone, or choose Show full text to remove clipping. This is an approximation, not a promise about YouTube. If you kept a resized cover, you can show it here without adding it to the export." },
      { title: "Review after a change", text: "Editing approved copy clears approval. Saving private inputs or renaming a draft makes its kit out of date. Before changing inputs, save your edits and select Keep when replacing this sample for the fields you want to keep. Read the previous saved kit shows the saved copy without approval or export. An explicit replacement keeps only the chosen saved fields and needs fresh approval. Live Deep analysis is not enabled." },
    ],
    link: { href: "/studio", label: "Open your projects" },
  },
  {
    id: "providers", title: "Providers & BYOK",
    summary: "How guest templates differ from account generation.",
    terms: ["api key", "model", "inference", "managed", "cost", "billing", "quota", "google", "supabase", "groq", "openai", "grok", "xai", "gemini", "openrouter", "saved keys", "gpt-oss", "20b"],
    entries: [
      { title: "No live generation in Guest Studio", text: "The local sample does not send your topic, notes or artwork to a model, and it doesn’t incur model usage. An identity example shows naming only. It does not make that model available." },
      { title: "Manage keys in Settings", text: "Open Studio → Settings. On a configured installation, sign in to add, replace or remove a provider key. You don’t need an environment file. A fingerprint means the key was saved, not that the provider accepted it. Removing it here doesn’t revoke it at the provider." },
      { title: "Choose a model", text: "In Account generation, check account access on an authorized Linux or WSL runner. Choose an enabled provider and model, then use the saved key or enter a one-request key. Refresh access after changing keys. Never put a key in notes or a draft." },
      { title: "Review the allowance", text: "Check your free allowance and data terms before sending a public topic. One attempt per UTC day covers all providers, including failures. Grok from xAI is priced and disabled. It’s not Groq." },
      { title: "Keep your work", text: "Sign-in does not upload guest drafts. Account copy lives in this tab, so export what you want to keep before leaving or reloading. If generation is unavailable, you’ll see the reason instead of a template." },
    ],
    link: { href: "/studio/generate", label: "Open account generation settings" },
  },
  {
    id: "privacy", title: "Privacy & retention",
    summary: "Know what this browser keeps and how to remove it.",
    terms: ["storage", "indexeddb", "data", "private", "delete", "txt", "srt", "png", "jpeg", "upload", "clear"],
    entries: [
      { title: "Drafts live in this browser", text: "Guest projects, their stored sources and editorial drafts are saved to browser storage. They are not a cloud backup. Use the same browser profile and site address, including the port in a local preview, to find them again." },
      { title: "Choose what to keep", text: "TXT and SRT attachments keep a normalized text copy and its source spans, not the original file. Artwork can keep measured colors only or also keep a resized PNG. This guest flow does not run the approved analysis mentioned in the text retention option." },
      { title: "Remove what you no longer need", text: "Remove a source or artwork from the project, or delete the draft to remove its local project data. Export copy you want to keep first. Deleting a draft does not remove files already downloaded or text you already copied." },
    ],
  },
  {
    id: "exports", title: "Copy & export",
    summary: "See exactly what the current approved release contains.",
    terms: ["passport", "clipboard", "what to copy", "single field", "markdown", "txt", "download", "public kit", "requested file", "json", "csv", "pdf"],
    entries: [
      { title: "Read the Release Passport", text: "After you approve a revision, the Passport shows the four public fields: selected title, description, hashtags and YouTube tags. Unselected title options stay in the editor." },
      { title: "Copy a field or the whole kit", text: "In Guest Studio, use the copy buttons beside the fields. In Account generation, use What to copy. Guest copy checks the browser’s saved approval; Account generation uses the current tab’s approved revision." },
      { title: "Download the current approved revision", text: "Both editors offer TXT, Markdown and JSON. The download notice names the requested file and its size; the browser decides whether it’s saved. JSON keeps hashtags and YouTube tags in separate lists alongside the title, description and format version. It isn’t a project backup." },
      { title: "Know what is left out", text: "Private inputs, source files, internal evidence IDs and readiness notes aren’t included in these exports. Read the public copy before approval: wording you intentionally put into a public field will be shared. CSV and PDF aren’t available." },
    ],
  },
  {
    id: "troubleshooting", title: "Troubleshooting",
    summary: "Find a missing draft or recover a disabled export.",
    terms: ["didn’t save", "error", "blank", "missing draft", "retry", "clipboard", "permission", "approve", "storage"],
    entries: [
      { title: "Can’t find a draft?", text: "Open All projects from the browser and site address where you created it. Private windows or a different profile have separate storage. Cleared site data cannot be recovered by Aftercut." },
      { title: "Can’t save a change?", text: "Leave the draft open and keep a separate copy of important edits. If the browser reports that storage is unavailable, allow site storage and try again. If another tab changed the same kit, choose Review latest saved revision. Edits to different fields can be combined. For conflicts, compare the saved values before keeping or discarding your edits. Save again to keep the result." },
      { title: "Copy or download unavailable?", text: "Finish approval for the current draft. If clipboard access is blocked, the editor offers a manual copy field. If a download doesn’t start, check the browser’s download permissions or use Copy public kit." },
    ],
    link: { href: "/demo", label: "See the offline examples" },
  },
];

export const guideIndex = guides.map(({ id, title, summary, terms, entries }) => ({
  id, title, summary,
  text: [title, summary, ...terms, ...entries.flatMap(({ title, text }) => [title, text])].join(" "),
}));
export type GuideIndexEntry = (typeof guideIndex)[number];
