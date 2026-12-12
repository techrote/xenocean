# Published-repository B5 recovery verification

The private specialist base is not assumed to be reachable from a published cumulative snapshot. `B5-history.bundle` carries both recovery references and the intervening specialist history, with **exactly one prerequisite**, the published checkpoint `42d527308b75b0656b9be05e5794548eb1e729c7`.

- `refs/recovery/living-003-b5-base` → `a03ab1770f3208a6606dcc4829966a462821f6fe`.
- `refs/recovery/living-003-b5-source` → `0f24bcce4dd0813cc7136c508fc7fc3cc225be00`.
- Uncompressed source format-patch SHA-256: `7fdcd316a644e596ccc2f7f82f8f78cddaa14b7785e91727eae1477f24ea3941`.
- Scene composite patch SHA-256: `6b3ed374d1947cd310bb4989f3d20fe3607a965aabe26302f52f864b02d151f5`.

An independent fresh authenticated single-branch clone of the published retained branch was created at head `811caa30039aa99999077c0e06f457609e539f52`. Before importing the bundle, `git cat-file` confirmed that the private base commit was absent. The bundle's prerequisite verified successfully. Both references were fetched, the recovered base was checked out, the ordinary source format-patch was applied with `git am`, and the exact scene patch was applied with `git apply`.

The restored source tree is exactly `560692d60a1b7ff4989575baa4623bb24ba87216`. Rebuilding the restored composite produces standalone SHA-256 **`416b3ec239cfca2b833b69b0faa4fa0d4432e02e35f098bb3dd203b0e67b5e57`**, matching the original evaluated file byte for byte. No browser was required for this recovery verification.

For recovery, first fetch the two references from the bundle into an isolated clone that contains the published prerequisite. Then follow `B5-RECOVERY.md`. A losslessly gzipped source patch is equivalent after decompression; verify the uncompressed hash above before applying it. The bundle and patch preserve an **unselected experimental candidate**, not an authorization to replace B4, merge or deploy.
