import { describe, expect, it } from "vitest";
import { mediaChanges, parseLessonMedia, parseYoutubeId, testUsesFile, type LessonMedia } from "./lesson-media";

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
  const form = (items: object[]) => {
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
      expect(() => parseLessonMedia(form([item]), "p", ours)).toThrow();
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

  it("covers module tests, their questions and the final exam", () => {
    const after = {
      modules: [{ lessons: [], test: { title: "Test 1", media: [video("a")], questions: [{}, { media: [video("b")] }] } }],
      finalExam: { title: "Exam", questions: [{ media: [video("c")] }] },
    };
    expect(mediaChanges(undefined, after).map((c) => [c.title, c.media.id])).toEqual([
      ["Test 1", "a"],
      ["Test 1, question 2", "b"],
      ["Exam, question 1", "c"],
    ]);
  });
});

it("finds an audio on the test or on one of its questions", () => {
  const audio = (url: string): LessonMedia => ({ id: url, kind: "audio", title: "A", url, fileName: "a.mp3" });
  const test = { title: "T", media: [audio("one")], questions: [{}, { media: [audio("two")] }] };
  expect(["one", "two", "three"].map((url) => testUsesFile(test, url))).toEqual([true, true, false]);
});
