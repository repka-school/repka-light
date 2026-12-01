import { fromBackup, toBackup } from "./backup";
import { empty, type Saved } from "./storage";

export async function readProgressFile() {
  const response = await fetch(__PROGRESS_URL__, { cache: "no-store" });
  const revision = response.headers.get("etag");
  if (!response.ok || !revision) throw new Error("Progress file is unavailable");
  if (response.status === 204) return { text: null, revision, saved: empty() };
  const text = await response.text();
  const backup = fromBackup(text);
  if (!backup.ok) throw new Error(`Invalid progress file: ${backup.error}`);
  return { text, revision, saved: backup.saved };
}

/** Null means another writer changed the file since it was read. */
export async function writeProgressFile(saved: Saved, revision: string) {
  const text = `${JSON.stringify(toBackup(saved))}\n`;
  const response = await fetch(__PROGRESS_URL__, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "If-Match": revision },
    body: text,
  });
  if (response.status === 412) return null;
  if (response.status !== 204) throw new Error("Progress file could not be saved");
  return text;
}
