import { createContext, Fragment, useContext } from "react";

// The pronunciation dictionary covers all English words in a bilingual lesson.
export const EnglishLesson = createContext(false);

// Keep whole expressions together in the markup. Ordinary spaces still wrap on a phone.
const expression = /([A-Za-z]+(?:[’'-][A-Za-z]+)*(?:[ \u00a0]+[A-Za-z]+(?:[’'-][A-Za-z]+)*)*[.!?,:;]?)/g;

export function LessonText({ children }: { children: string }) {
  const bilingual = useContext(EnglishLesson);
  if (!bilingual) return children;
  return children.split(expression).map((part, i) => i % 2
    ? <span key={i} lang="en" className="lesson-english">{part}</span>
    : <Fragment key={i}>{part}</Fragment>);
}

// Rich bodies already contain sanitized markup, images, emphasis and sometimes
// word-replay buttons. Change only their text nodes and respect explicit languages.
export function markEnglishHtml(html: string) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) {
    if (node.parentElement?.closest("[lang], math, code, button, svg")) continue;
    const parts = node.data.split(expression);
    if (parts.length === 1) continue;
    const parent = node.parentElement;
    if (parent?.tagName === "P" && parent.childNodes.length === 1 && parts.length === 3 && !parts[0] && !parts[2]) {
      parent.classList.add("english-example-line");
    }
    const fragment = document.createDocumentFragment();
    parts.forEach((text, i) => {
      if (i % 2 === 0) {
        fragment.append(text);
        return;
      }
      const span = document.createElement("span");
      span.lang = "en";
      span.className = "lesson-english";
      span.textContent = text;
      fragment.append(span);
    });
    node.replaceWith(fragment);
  }
  return template.innerHTML;
}
