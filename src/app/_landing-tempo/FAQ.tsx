import Link from "next/link";

import { FaqCardSwap } from "./FaqCardSwap";

import "./landing-faq.css";

const questions: readonly {
  question: string;
  answer: string;
  link?: { label: string; href: string };
}[] = [
  {
    question: "Do I need an account?",
    answer: "No. Start a guest draft to write, review and export your own copy. The walkthrough above uses a prepared example and saves nothing.",
    link: { label: "Try the guest preview", href: "/#guest-preview" },
  },
  {
    question: "Where are guest drafts saved?",
    answer: "In this browser on this device. Use the same browser profile and site address to reopen them. Clearing site data can erase drafts, and signing in doesn’t move them to your account.",
    link: { label: "Privacy and retention", href: "/docs#privacy" },
  },
  {
    question: "When do I need an AI provider key?",
    answer: "Only for AI suggestions. Sign in to use an available provider and model. Enter a key for one request or manage saved keys in Studio Settings. Check your provider’s pricing before generating.",
    link: { label: "Provider setup", href: "/docs#providers" },
  },
  {
    question: "What happens if I edit approved copy?",
    answer: "Editing clears approval. Review the new title, description and tags, then approve that version before you copy or export it.",
  },
  {
    question: "Does Aftercut publish to YouTube?",
    answer: "No. Aftercut helps you write release copy. You make the video, upload it and publish it yourself.",
  },
];

export function FAQ() {
  return (
    <section className="landing-faq" id="faq" aria-labelledby="landing-faq-title" tabIndex={-1}>
      <div className="wrap landing-faq-layout">
        <div className="landing-faq-intro">
          <h2 id="landing-faq-title">Frequently asked questions</h2>
          <FaqCardSwap />
        </div>
        <div className="landing-faq-list">
          {questions.map(({ question, answer, link }) => (
            <details className="landing-faq-item" name="release-questions" key={question}>
              <summary>
                <span className="landing-faq-question">
                  <span className="landing-faq-label">{question}</span>
                  <span className="landing-faq-indicator" aria-hidden="true" />
                </span>
              </summary>
              <div className="landing-faq-drawer">
                <div className="landing-faq-answer">
                  <p>{answer}</p>
                  {link && <Link href={link.href} prefetch={false}>{link.label}</Link>}
                </div>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
