export function download(name: string, text: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function calendar(title: string, day: string) {
  const summary = title.replace(/[\r\n]/g, " ").replace(/[\\;,]/g, "\\$&");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BriefReady//Proposals//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@briefready",
    "DTSTAMP:" + stamp,
    "DTSTART;VALUE=DATE:" + day.replaceAll("-", ""),
    "SUMMARY:Proposal expires · " + summary,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  const utf8 = new TextEncoder();
  const folded = lines.map((line) => {
    let out = "",
      len = 0;
    for (const char of line) {
      const n = utf8.encode(char).length;
      if (len + n > 75) {
        out += "\r\n ";
        len = 1;
      }
      out += char;
      len += n;
    }
    return out;
  });
  download(title + " - proposal.ics", folded.join("\r\n"), "text/calendar");
}
