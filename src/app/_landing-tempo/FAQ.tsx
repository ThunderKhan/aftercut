import Link from "next/link";

import "./landing-faq.css";

const questions: readonly {
  question: string;
  answer: string;
  link?: { label: string; href: string };
}[] = [
  {
    question: "What goes in a release kit?",
    answer: "Your approved kit includes one selected title, a description, and any hashtags and YouTube tags in that version. Copy it or download it as TXT, Markdown or JSON.",
  },
  {
    question: "Do I need an account?",
    answer: "No. You can start a guest draft and write, review and export your own copy without signing in. The homepage preview is fictional; it doesn’t save a draft or call AI.",
    link: { label: "Try the Guest preview", href: "/#guest-preview" },
  },
  {
    question: "When do I need an AI provider key?",
    answer: "Only for account generation. On a configured installation, sign in and choose an enabled provider and model. Manage your key in Studio Settings. A saved key isn’t proof the provider accepted it.",
    link: { label: "Provider setup", href: "/docs#providers" },
  },
  {
    question: "Does Aftercut publish to YouTube?",
    answer: "No. Aftercut prepares the copy. Review it, approve the current version, then copy or download it when you’re ready to post.",
  },
  {
    question: "Where are guest drafts saved?",
    answer: "In this browser, not in the cloud. Use the same browser profile and site address to reopen them. Signing in doesn’t move them to your account.",
    link: { label: "Privacy & retention", href: "/docs#privacy" },
  },
];

export function FAQ() {
  return (
    <section className="wrap landing-faq" id="faq" aria-labelledby="landing-faq-title" tabIndex={-1}>
      <h2 id="landing-faq-title">Frequently asked questions</h2>
      <div className="landing-faq-list">
        {questions.map(({ question, answer, link }) => (
          <details className="landing-faq-item" key={question}>
            <summary>
              <span className="landing-faq-question">
                {question}
                <span className="landing-faq-indicator" aria-hidden="true" />
              </span>
            </summary>
            <div className="landing-faq-answer">
              <p>{answer}</p>
              {link && (
                <Link href={link.href} prefetch={false}>{link.label}</Link>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
