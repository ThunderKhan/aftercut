import Link from "next/link";

import "./landing-faq.css";

const questions: readonly {
  question: string;
  answer: string;
  link?: { label: string; href: string };
}[] = [
  {
    question: "What happens if I edit approved copy?",
    answer: "Editing clears approval. Review the new title, description and tags, then approve that version before you copy or export it.",
  },
  {
    question: "Do I need an account?",
    answer: "No. You can start a guest draft and write, review and export your own copy without signing in. The preview on this page uses a prepared example and saves nothing.",
    link: { label: "Try the Guest preview", href: "/#guest-preview" },
  },
  {
    question: "When do I need an AI provider key?",
    answer: "You need your own key for AI suggestions. On a configured account, choose an enabled provider and model in Account generation. You can use a key once or manage saved keys in Studio Settings. Check your provider’s costs before you generate.",
    link: { label: "Provider setup", href: "/docs#providers" },
  },
  {
    question: "Does Aftercut publish to YouTube?",
    answer: "No. Aftercut helps you write release copy. You make the video, upload it and publish it yourself.",
  },
  {
    question: "Where are guest drafts saved?",
    answer: "In this browser on this device. Clearing site data can erase them. Use the same browser profile and site address to reopen them. Signing in doesn’t move them to your account.",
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
