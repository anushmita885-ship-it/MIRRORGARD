"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, RotateCcw } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import type { AssistantMessage } from "@/lib/api/types";
import { useAssistantHistory } from "@/lib/queries";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "Someone is threatening to share my photos unless I pay",
  "I found a fake explicit image of me",
  "There's a fake profile using my pictures",
  "How do I report this to the police?",
  "Help me secure my accounts",
];

/** Minimal formatter: paragraphs, bullet and numbered lists, **bold**. */
function Rich({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
    );
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      <Tag key={blocks.length} className={cn("space-y-1.5 pl-5", list.ordered ? "list-decimal" : "list-disc")}>
        {list.items.map((it, i) => (
          <li key={i}>{inline(it)}</li>
        ))}
      </Tag>,
    );
    list = null;
  };
  for (const line of text.split("\n")) {
    const bullet = line.match(/^- (.*)/);
    const numbered = line.match(/^\d+\. (.*)/);
    if (bullet || numbered) {
      const ordered = !!numbered;
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
    } else {
      flush();
      if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
    }
  }
  flush();
  return <div className="space-y-3">{blocks}</div>;
}

function Bubble({ m }: { m: AssistantMessage }) {
  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-primary-foreground">{m.content}</div>
      </div>
    );
  }
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border bg-background">
        <LogoMark className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1 space-y-3 text-sm leading-relaxed">
        <Rich text={m.content} />
        {!!m.actions?.length && (
          <div className="flex flex-wrap gap-2 pt-1">
            {m.actions.map((a) => (
              <Button key={a.href + a.label} asChild variant="outline" size="sm">
                <Link href={a.href}>{a.label}</Link>
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  const qc = useQueryClient();
  const { data: history } = useAssistantHistory();
  const [text, setText] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const send = useMutation({
    mutationFn: (t: string) => api.assistant.send(t),
    onMutate: (t) => setPending(t),
    onSettled: async () => {
      await qc.invalidateQueries({ queryKey: ["assistant"] });
      setPending(null);
    },
  });
  const clear = useMutation({
    mutationFn: api.assistant.clear,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["assistant"] }),
  });

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history, pending]);

  function submit(t = text) {
    const value = t.trim();
    if (!value || send.isPending) return;
    setText("");
    send.mutate(value);
  }

  const empty = !history?.length && !pending;

  return (
    <div className="mx-auto flex min-h-[calc(100svh-10rem)] max-w-3xl flex-col">
      <div className="flex items-start justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Response assistant</h1>
          <p className="mt-1 text-sm text-muted-foreground">Calm, step-by-step guidance. It never contacts anyone or shares anything for you.</p>
        </div>
        {!empty && (
          <Button variant="ghost" size="sm" onClick={() => clear.mutate()}>
            <RotateCcw /> Clear
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-6 py-4">
        {empty ? (
          <div className="flex flex-col items-center pt-10 text-center">
            <span className="flex size-12 items-center justify-center rounded-full border">
              <LogoMark className="size-5" />
            </span>
            <h2 className="font-display mt-5 text-3xl">What&apos;s happening?</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Tell me in your own words, or start with one of these. Whatever happened, it isn&apos;t your fault.
            </p>
            <div className="mt-8 flex max-w-xl flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => submit(s)} className="rounded-full border px-3.5 py-1.5 text-[13px] transition-colors hover:bg-muted/50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {history?.map((m) => (
              <Bubble key={m.id} m={m} />
            ))}
            {pending && <Bubble m={{ id: "pending", role: "user", content: pending, at: "" }} />}
            {send.isPending && (
              <div className="flex gap-3">
                <span className="flex size-7 items-center justify-center rounded-full border">
                  <LogoMark className="size-3.5" />
                </span>
                <span className="flex items-center gap-1 pt-2" aria-label="Assistant is typing">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${i * 120}ms` }} />
                  ))}
                </span>
              </div>
            )}
          </>
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-0 bg-background pt-2 pb-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="relative rounded-2xl border bg-card shadow-[0_4px_24px_-12px_rgba(0,0,0,0.15)] focus-within:ring-3 focus-within:ring-ring/30"
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            rows={2}
            placeholder="Describe what happened…"
            className="resize-none border-0 bg-transparent px-4 py-3 pr-14 shadow-none focus-visible:ring-0 dark:bg-transparent"
            aria-label="Message"
          />
          <Button type="submit" size="icon" className="absolute right-2.5 bottom-2.5 rounded-full" disabled={!text.trim() || send.isPending} aria-label="Send">
            <ArrowUp />
          </Button>
        </form>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          General guidance, not legal advice. In danger? Call <span className="font-mono">112</span>.
          {api.mode === "mock" && " Demo mode uses scripted responses."}
        </p>
      </div>
    </div>
  );
}
