// Only keep the message during a user-requested handoff to the project editor.
const key = "briefready:new-request";
export function carryMessage(message: string) {
  sessionStorage.setItem(key, JSON.stringify({ message, until: Date.now() + 15 * 60 * 1000 }));
}
export function takeMessage() {
  try {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (!value) return "";
    const data = JSON.parse(value);
    return data.until > Date.now() && typeof data.message === "string" ? (data.message as string) : "";
  } catch {
    return "";
  }
}
