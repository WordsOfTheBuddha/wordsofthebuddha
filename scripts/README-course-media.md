# Films, sound and large pictures of the by-heart course

They are kept in Cloudflare R2, in the same bucket as the audio, under `course/`. Git keeps only the list of them, in `src/data/learnPali/courseMedia.json`. So whoever works on the suttas doesn't have to download them.

This is for every film and sound of the course, and for pictures over 200 KB. Smaller pictures and posters stay in `public/images/learn-pali`. `yarn test:learn-pali` fails if a heavy file is added to git.

## Add or change a file

1. Put it in `course-media/`, which git ignores. For example, `course-media/home/film-wide.mp4`. For a new version, use the same name again.
2. Run `yarn course:media:push --dry-run` to see what would be uploaded, then `yarn course:media:push`. It needs the same `R2_…` values in `.env` as the audio.
3. Commit the changed `courseMedia.json`.

In code, use `courseMediaUrl("home/film-wide.mp4")` from `src/utils/learnPali/courseMedia.ts`.

The script gives each version a name of its own, such as `film-wide.d3d8c9b481f3.mp4`. It never replaces or deletes a file, so a page that is still open goes on working. After uploading, it checks each file at its public address, and changes the list only if all is well.

## Other commands

- `yarn course:media:check` checks every listed file at its public address.
- `yarn course:media:pull` downloads the listed files into `course-media/`, for someone who wants to edit them.

To load the files from somewhere else, set `PUBLIC_COURSE_MEDIA_BASE_URL`. Without it, the address in `courseMedia.json` is used.
