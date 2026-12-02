import type { Pronunciation } from "@/content/types";
import { t } from "@/strings";

export function RecordingCredits({ recordings }: { recordings: Pronunciation[] }) {
  const groups = new Map<string, Pronunciation[]>();
  for (const item of recordings) {
    const key = JSON.stringify([item.attribution, item.speaker, item.license, item.licenseUrl, item.changes]);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return <details className="course-source recording-credits" id="audio-credits">
    <summary>{t.audioCredits}</summary>
    {Array.from(groups, ([key, words]) => {
      const [credit] = words;
      return <section key={key}>
        <h3>{credit.attribution}</h3>
        <p><a href={credit.licenseUrl}>{credit.license}</a> {credit.changes}</p>
        <p>{words.map((item, index) => <span key={item.src}>
          {index > 0 && ", "}<a href={item.source} lang="en">{item.word}</a>
        </span>)}</p>
      </section>;
    })}
  </details>;
}
