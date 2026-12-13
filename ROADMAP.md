# 🗺️ Mona's Bookmark Manager App — Roadmap

A living plan for the features we will build and the bugs and risks we are tracking next.

| Area | Item | Type | Priority |
| --- | --- | --- | --- |
| Features | Search & filter bookmarks | 🚀 | High |
| Features | Edit a saved bookmark | 🚀 | Medium |
| Features | Tags or folders | 🚀 | Medium |
| Features | Import / export backup | 🚀 | High |
| Bugs & risks | Duplicate-slug regression coverage | 🐞 | Medium |
| Bugs & risks | Empty-URL validation regression coverage | 🐞 | Medium |
| Bugs & risks | localStorage bookmark-loss recovery | 🐞 | High |

## 🚀 Planned features

- 🔖 Search & filter bookmarks — search titles and tags quickly and return clear no-results feedback — priority: high
- ✏️ Edit a saved bookmark — update title or URL in place with validation and immediate feedback — priority: medium
- 🗂️ Tags or folders — organize bookmarks into reusable categories for faster browsing — priority: medium
- 🔁 Import / export backup — export a portable backup and import it without losing existing bookmarks — priority: high

## 🐞 Known bugs & risks

- 🧩 Duplicate-slug regression coverage — verify re-adding a bookmark cannot create conflicting slugs — priority: medium
- 🚫 Empty-URL validation regression coverage — verify whitespace or missing URLs remain blocked across all entry paths — priority: medium
- 💾 localStorage bookmark-loss recovery — add backup guidance and recovery options when browser storage is unavailable or cleared — priority: high
