import { describe, expect, it } from "vitest";
import { mediaChanges, parseLessonMedia, parseYoutubeId, type LessonMedia } from "./lesson-media";

const ID = "dQw4w9WgXcQ";

describe("parseYoutubeId", () => {
  it("reads every usual YouTube link", () => {
    for (const link of [
      `https://www.youtube.com/watch?v=${ID}&t=10s`,
      `https://youtu.be/${ID}?si=abc`,
      `youtube.com/shorts/${ID}`,
      `https://m.youtube.com/live/${ID}`,
      ` https://www.youtube.com/embed/${ID} `,
    ]) {
      expect(parseYoutubeId(link), link).toBe(ID);
    }
  });

  it("refuses anything else", () => {
    for (const link of [
      "",
      ID,
      `https://youtube.com.evil.io/watch?v=${ID}`,
      `https://evil.io/youtu.be/${ID}`,
      `https://vimeo.com/${ID}`,
      "https://www.youtube.com/watch?v=short",
      "https://www.youtube.com/@cyberpolco",
      "javascript:alert(1)",
    ]) {
      expect(parseYoutubeId(link), link).toBeUndefined();
    }
  });
});

describe("parseLessonMedia", () => {
  const form = (items: Record<string, string>[]) => {
    const data = new FormData();
    data.set("p_mediaCount", String(items.length));
    items.forEach((item, k) => Object.entries(item).forEach(([key, v]) => data.set(`p_media_${k}_${key}`, v)));
    return data;
  };
  const ours = (url: string) => url === "ours";

  it("keeps the order, and only the id of a video", () => {
    const items = [
      { id: "1", kind: "audio", title: "Dialogue", url: "ours", fileName: "d.mp3" },
      { id: "2", kind: "video", title: "Intro", link: `https://youtu.be/${ID}` },
    ];
    expect(parseLessonMedia(form(items), "p", ours)).toEqual([
      items[0],
      { id: "2", kind: "video", title: "Intro", youtubeId: ID },
    ]);
    expect(parseLessonMedia(new FormData(), "p", ours)).toEqual([]);
  });

  it("refuses a missing title, another site's video and a file that isn't ours", () => {
    for (const item of [
      { kind: "video", link: `https://youtu.be/${ID}` },
      { kind: "video", title: "x", link: "https://vimeo.com/1" },
      { kind: "audio", title: "x", url: "https://evil.io/a.mp3" },
    ]) {
      expect(() => parseLessonMedia(form([item as Record<string, string>]), "p", ours)).toThrow();
    }
  });
});

describe("mediaChanges", () => {
  const video = (id: string, title = id): LessonMedia => ({ id, kind: "video", title, youtubeId: ID });
  const course = (media?: LessonMedia[]) => ({ modules: [{ lessons: [{ title: "L", media }] }] });

  it("lists what was added, changed and removed", () => {
    const changes = mediaChanges(course([video("a"), video("b"), video("c")]), course([video("a"), video("b", "new"), video("d")]));
    expect(changes.map((c) => [c.change, c.media.id])).toEqual([["changed", "b"], ["added", "d"], ["removed", "c"]]);
  });

  it("handles lessons saved before media existed", () => {
    expect(mediaChanges(course(), course())).toEqual([]);
    expect(mediaChanges(undefined, course([video("a")]))).toHaveLength(1);
  });
});
