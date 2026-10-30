# 3D ink-and-fur experiment (parked 2026-10-30)

An attempt to make the procedural 3D fallback dog match the illustrated 2D dogs:
a brown ink outline (back-face hull), hard-edged coat patches (each vertex snapped
to the nearest coat colour), and a ruffled silhouette from the unused `furLen`
values. Code is on branch `experiment/3d-ink-fur`, in `src/components/DogAvatar3D.tsx`.

Not shipped. The owner judged it too 3D: the 2D illustrated style is cuter, rarer,
and already liked, while 3D renders now read as generic AI output. Kept in case a
3D path is wanted later.

- `before-toon.png`: the shipped toon dog this started from
- `try1-too-much.png`: first pass, tufts far too long
- `try2-ink-outline.png`: tuned outline, crisp patches, shorter tufts
- `try3-standing.png`: same, standing
