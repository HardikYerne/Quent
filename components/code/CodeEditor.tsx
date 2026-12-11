"use client";

import { cpp } from "@codemirror/lang-cpp";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { json } from "@codemirror/lang-json";
import { python } from "@codemirror/lang-python";
import { sql } from "@codemirror/lang-sql";
import { EditorState, type Extension } from "@codemirror/state";
import { oneDark } from "@codemirror/theme-one-dark";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useRef } from "react";
import { yCollab } from "y-codemirror.next";
import type { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";

export function languageFor(name: string): Extension {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  switch (ext) {
    case "js":
    case "mjs":
    case "cjs":
      return javascript();
    case "jsx":
      return javascript({ jsx: true });
    case "ts":
      return javascript({ typescript: true });
    case "tsx":
      return javascript({ typescript: true, jsx: true });
    case "html":
    case "htm":
      return html();
    case "css":
      return css();
    case "py":
      return python();
    case "java":
      return java();
    case "c":
    case "h":
    case "cpp":
    case "cc":
    case "hpp":
      return cpp();
    case "json":
      return json();
    case "sql":
      return sql();
    default:
      return [];
  }
}

const base = EditorView.theme({
  "&": { height: "100%", fontSize: "13.5px" },
  ".cm-scroller": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", lineHeight: "1.6" },
  ".cm-ySelectionInfo": { fontFamily: "inherit", fontSize: "11px", padding: "1px 4px", borderRadius: "4px", opacity: "1", top: "-1.3em" },
});

/** CodeMirror bound to one shared file: everyone's edits and cursors appear live. */
export function CodeEditor({ text, awareness, name, dark }: { text: Y.Text; awareness: Awareness; name: string; dark: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const undoManager = new Y.UndoManager(text);
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: text.toString(),
        extensions: [basicSetup, base, languageFor(name), EditorView.lineWrapping, ...(dark ? [oneDark] : []), yCollab(text, awareness, { undoManager })],
      }),
    });
    return () => {
      view.destroy();
      undoManager.destroy();
    };
  }, [text, awareness, name, dark]);
  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}

