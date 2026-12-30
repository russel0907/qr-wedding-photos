Drop your MP3 files in this folder.

The floating player reads its track list from `playlist` in `lib/config.ts`:

    export const playlist = [
      { title: "Track 1", src: "/music/track-1.mp3" },
      { title: "Track 2", src: "/music/track-2.mp3" },
    ];

Put the files here with matching names, then edit that list to your own titles
and filenames. Nothing else needs to change.
