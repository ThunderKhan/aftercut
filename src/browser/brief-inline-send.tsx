"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { byokTopicLength } from "@/services/generation/byok-quick";

import styles from "./brief-inline-send.module.css";

type BriefInlineSendProps = {
  topic: string;
  onTopicChange: (value: string) => void;
  disabled: boolean;
  providerName: string;
  modelId: string;
  releaseOptions: ReactNode;
  referenceControls: ReactNode;
  credentialControls: ReactNode;
};

export function BriefInlineSend({
  topic, onTopicChange, disabled, providerName, modelId, releaseOptions, referenceControls, credentialControls,
}: BriefInlineSendProps) {
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const field = input.current;
    if (!field || CSS.supports("field-sizing", "content")) return;
    function fit() {
      if (!field) return;
      field.style.height = "auto";
      const borders = field.offsetHeight - field.clientHeight;
      field.style.height = field.scrollHeight + borders + "px";
    }
    fit();
    const container = field.parentElement;
    if (!container) return;
    let width = container.clientWidth;
    const observer = new ResizeObserver(() => {
      if (container.clientWidth === width) return;
      width = container.clientWidth;
      fit();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [topic]);

  return (
    <section id="studio-inline-send" className={styles.panel} aria-labelledby="studio-inline-send-title">
      <div className={styles.header}>
        <h2 id="studio-inline-send-title">Ready to send</h2>
        <dl className={styles.destination}>
          <div><dt>Provider</dt><dd>{providerName}</dd></div>
          <div><dt>Model</dt><dd><code>{modelId}</code></dd></div>
        </dl>
      </div>
      <div className={styles.topic}>
        <label htmlFor="studio-inline-topic">Public topic</label>
        <textarea ref={input} id="studio-inline-topic" rows={2} maxLength={byokTopicLength} required
          value={topic} disabled={disabled} autoComplete="off" dir="auto"
          aria-describedby="studio-inline-topic-help"
          onChange={event => onTopicChange(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault();
          }} />
        <p id="studio-inline-topic-help">One line, up to {byokTopicLength} characters. Only this topic, format, and language are sent. Your full brief and files stay on this device.</p>
      </div>
      {releaseOptions}
      {referenceControls}
      {credentialControls}
      <p className={styles.approval} id="studio-inline-send-approval">
        By sending, I confirm I’ve checked the provider’s pricing, free allowance and data terms. Aftercut can’t verify my billing plan. Failed attempts count too.
      </p>
    </section>
  );
}
