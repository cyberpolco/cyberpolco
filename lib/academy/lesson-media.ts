// Videos and audios in a lesson or a test. No server code here: the course editor uses it too.

/** Videos are YouTube links (only the id is kept); audios are files in our private store. */
export type LessonMedia =
  | { id: string; kind: "video"; title: string; youtubeId: string }
  | { id: string; kind: "audio"; title: string; url: string; fileName: string };

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "www.youtube-nocookie.com",
]);
const YOUTUBE_ID = /^[\w-]{11}$/;

/** The video's id from any usual YouTube link, listed or unlisted. Undefined for anything else. */
export function parseYoutubeId(link: string): string | undefined {
  const trimmed = link.trim();
  const address = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!URL.canParse(address)) return undefined;
  const { hostname, pathname, searchParams } = new URL(address);

  let id: string | null | undefined;
  if (hostname === "youtu.be") id = pathname.split("/")[1];
  else if (YOUTUBE_HOSTS.has(hostname)) {
    id =
      pathname === "/watch"
        ? searchParams.get("v")
        : /^\/(?:shorts|embed|live)\/([^/]+)/.exec(pathname)?.[1];
  }
  return id && YOUTUBE_ID.test(id) ? id : undefined;
}

export const youtubeLink = (id: string) => `https://youtu.be/${id}`;

/** rel=0 keeps the suggestions at the end to the same channel. */
export const youtubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}?rel=0`;

/** Reads what LessonMediaEditor submits. isOurAudio: is this address a lesson audio in our own store? */
export function parseLessonMedia(
  formData: FormData,
  prefix: string,
  isOurAudio: (url: string) => boolean
): LessonMedia[] {
  const count = Number(formData.get(`${prefix}_mediaCount`) || 0);
  const media: LessonMedia[] = [];
  for (let k = 0; k < count; k++) {
    const field = (name: string) => String(formData.get(`${prefix}_media_${k}_${name}`) || "").trim();
    const id = field("id") || crypto.randomUUID();
    const title = field("title");
    if (!title) throw new Error("Every video and audio needs a title.");

    if (field("kind") === "video") {
      const youtubeId = parseYoutubeId(field("link"));
      if (!youtubeId) throw new Error(`"${title}" needs a YouTube link.`);
      media.push({ id, kind: "video", title, youtubeId });
    } else {
      const url = field("url");
      if (!isOurAudio(url)) throw new Error(`"${title}" needs an audio file.`);
      media.push({ id, kind: "audio", title, url, fileName: field("fileName") });
    }
  }
  return media;
}

/** Is this stored file the lesson's document or one of its audios? */
export function lessonUsesFile(lesson: { materialUrl: string | null; media?: LessonMedia[] }, url: string): boolean {
  return lesson.materialUrl === url || (lesson.media ?? []).some((m) => m.kind === "audio" && m.url === url);
}

type WithMedia = { media?: LessonMedia[] };
type TestWithMedia = WithMedia & { title: string; questions?: WithMedia[] };

/** Everything played in a test: its own, then each question's. */
function testMedia(test: TestWithMedia): { title: string; media: LessonMedia }[] {
  return [
    ...(test.media ?? []).map((media) => ({ title: test.title, media })),
    ...(test.questions ?? []).flatMap((q, i) =>
      (q.media ?? []).map((media) => ({ title: `${test.title}, question ${i + 1}`, media }))
    ),
  ];
}

export function testUsesFile(test: TestWithMedia, url: string): boolean {
  return testMedia(test).some(({ media }) => media.kind === "audio" && media.url === url);
}

type CourseWithMedia = {
  modules: { lessons: (WithMedia & { title: string })[]; test?: TestWithMedia | null }[];
  finalExam?: TestWithMedia | null;
};
export type MediaChange = { change: "added" | "changed" | "removed"; title: string; media: LessonMedia };

/** What a proposed course edit does to its videos and audios, for the approval page. */
export function mediaChanges(before: CourseWithMedia | undefined, after: CourseWithMedia): MediaChange[] {
  const all = (course: CourseWithMedia | undefined) => [
    ...(course?.modules ?? []).flatMap((m) => [
      ...m.lessons.flatMap((l) => (l.media ?? []).map((media) => ({ title: l.title, media }))),
      ...(m.test ? testMedia(m.test) : []),
    ]),
    ...(course?.finalExam ? testMedia(course.finalExam) : []),
  ];
  const content = (m: LessonMedia) => [m.kind, m.title, m.kind === "video" ? m.youtubeId : m.url].join("\n");
  const old = new Map(all(before).map((x) => [x.media.id, x]));
  const kept = new Set<string>();
  const changes: MediaChange[] = [];

  for (const item of all(after)) {
    kept.add(item.media.id);
    const previous = old.get(item.media.id);
    if (!previous) changes.push({ change: "added", ...item });
    else if (content(previous.media) !== content(item.media)) changes.push({ change: "changed", ...item });
  }
  for (const [id, item] of old) if (!kept.has(id)) changes.push({ change: "removed", ...item });
  return changes;
}
