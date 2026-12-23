export const services = ["github", "trello"] as const;
export type Service = (typeof services)[number];
export const serviceName = { github: "GitHub", trello: "Trello" };
export type AccountLink = { available: boolean; username?: string };
export type Connections = Record<Service, AccountLink>;
export type ExportRecord = {
  key: string;
  row: string;
  service: Service;
  destination: string;
  createdAt: string;
  url?: string;
};
export type Destination = { id: string; name: string };

export function repository(input: string) {
  const path = input
    .trim()
    .replace(/^https:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/i, "");
  if (!/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(path) || /^\.+$/.test(path.split("/")[1]))
    return "";
  return path.toLowerCase();
}
export function taskContent(text: string) {
  const title = Array.from(text.replace(/\s+/g, " ").trim()).slice(0, 180).join("");
  return { title, body: title === text ? "" : text };
}
export function draftUrl(service: Service, target: string, text: string, origin: string) {
  const { title, body } = taskContent(text);
  if (service === "trello") {
    // Trello's share dialog accepts a name and a required link, never a private project URL.
    return "https://trello.com/add-card?" + new URLSearchParams({ url: origin, name: text });
  }
  const repo = repository(target);
  return repo
    ? "https://github.com/" + repo + "/issues/new?" + new URLSearchParams({ title, body })
    : "";
}
