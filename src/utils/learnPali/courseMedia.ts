/** Films, sound and large pictures of the course. They are kept in Cloudflare R2: see scripts/README-course-media.md. */
import list from "../../data/learnPali/courseMedia.json";

export type CourseMedia = keyof typeof list.files;

/** Whether a file is in the list, which it is once it has been uploaded. */
export const isCourseMedia = (name: string): name is CourseMedia => name in list.files;

/** The public address of a file. PUBLIC_COURSE_MEDIA_BASE_URL can point to another copy of them. */
export function courseMediaUrl(name: CourseMedia): string {
	const base: string = import.meta.env?.PUBLIC_COURSE_MEDIA_BASE_URL || list.base;
	return `${base.replace(/\/+$/, "")}/${list.files[name].file}`;
}
